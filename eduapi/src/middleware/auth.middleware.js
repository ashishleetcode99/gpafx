import crypto from 'crypto';
import { db } from '../data/dbStore.js';

const AUTH_SECRET =
  process.env.JWT_SECRET ||
  process.env.AUTH_SECRET ||
  crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const revokedTokens = new Map(); // tokenHash -> expMs
const authAttempts = new Map(); // key -> { count, resetAt }

function cleanupMaps() {
  const now = Date.now();
  for (const [k, exp] of revokedTokens.entries()) {
    if (exp <= now) revokedTokens.delete(k);
  }
  for (const [k, v] of authAttempts.entries()) {
    if (v.resetAt <= now) authAttempts.delete(k);
  }
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input) {
  const pad = 4 - (input.length % 4);
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/') + (pad < 4 ? '='.repeat(pad) : '');
  return Buffer.from(normalized, 'base64').toString('utf8');
}

export function signToken(user) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Date.now();
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      role: user.role,
      jti: crypto.randomBytes(8).toString('hex'),
      iat: now,
      exp: now + TOKEN_TTL_MS,
    })
  );
  const sig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${header}.${payload}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(base64UrlDecode(payload));
    if (!decoded.sub || !decoded.exp || decoded.exp <= Date.now()) {
      return null;
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    if (revokedTokens.has(tokenHash)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function revokeToken(token) {
  if (!token) return;
  cleanupMaps();
  const decoded = verifyToken(token);
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  revokedTokens.set(tokenHash, decoded?.exp || Date.now() + TOKEN_TTL_MS);
}

export function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(/(?:^|;\s*)gpa_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

/** The account behind a token, or null once a password reset has signed that session out. */
function sessionUser(decoded) {
  const user = db.getUserById(decoded.sub);
  return user && decoded.iat >= (user.sessionsValidFrom || 0) ? user : null;
}

export function requireAuth(req, res, next) {
  const token = extractToken(req);
  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please sign in again.',
    });
  }

  const user = sessionUser(decoded);
  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'Session ended. Please sign in again.',
    });
  }

  if (user.banned) {
    return res.status(403).json({
      success: false,
      message: `Account suspended.${user.banReason ? ` Reason: ${user.banReason}` : ''}`,
      banned: true,
    });
  }

  req.authUser = sanitizeUser(user);
  req.authToken = token;
  next();
}

export function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  const decoded = verifyToken(token);
  if (decoded) {
    const user = sessionUser(decoded);
    if (user && !user.banned) {
      req.authUser = sanitizeUser(user);
    }
  }
  next();
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }
    next();
  };
}

export function rateLimitAuth(req, res, next) {
  cleanupMaps();
  const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown';
  const email = String(req.body?.email || req.body?.contact || '').toLowerCase();
  const key = `${ip}:${email}`;
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 15;

  const entry = authAttempts.get(key);
  if (entry && entry.resetAt > now && entry.count >= maxAttempts) {
    return res.status(429).json({
      success: false,
      message: 'Too many authentication attempts. Please try again in 15 minutes.',
    });
  }

  if (!entry || entry.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + windowMs });
  } else {
    entry.count += 1;
  }
  next();
}

export function createRateLimiter({ windowMs = 60000, max = 60, keyPrefix = 'rl', message = 'Too many requests. Please slow down.' } = {}) {
  const buckets = new Map();
  return (req, res, next) => {
    const now = Date.now();
    for (const [k, v] of buckets.entries()) {
      if (v.resetAt <= now) buckets.delete(k);
    }
    const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown';
    const userId = req.authUser?.id || req.authUser?.email || 'anon';
    const key = `${keyPrefix}:${userId}:${ip}`;
    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 1, resetAt: now + windowMs };
      buckets.set(key, entry);
    } else {
      entry.count += 1;
    }

    const remaining = Math.max(0, max - entry.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({
        success: false,
        message,
        retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000),
      });
    }
    next();
  };
}

export const rateLimitTestRead = createRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  keyPrefix: 'cbt_read',
  message: 'Rate limit exceeded for exam read requests. Please wait a moment.',
});

export const rateLimitTestSync = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  keyPrefix: 'cbt_sync',
  message: 'Sync rate limit exceeded (max 60 saves/minute). Your local state is preserved and will retry shortly.',
});

export const rateLimitTestSubmit = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 10,
  keyPrefix: 'cbt_submit',
  message: 'Submission rate limit exceeded. Please wait before retrying.',
});

export function recordAuditLog({ action, actorId, actorRole, targetId, details, status = 'success' }) {
  if (!db.data) return;
  if (!Array.isArray(db.data.auditLogs)) {
    db.data.auditLogs = [];
  }
  db.data.auditLogs.unshift({
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    action,
    actorId: actorId || 'system',
    actorRole: actorRole || 'system',
    targetId: targetId || null,
    details: details || '',
    status,
    timestamp: new Date().toISOString(),
  });
  if (db.data.auditLogs.length > 500) {
    db.data.auditLogs = db.data.auditLogs.slice(0, 500);
  }
  db.save();
}
