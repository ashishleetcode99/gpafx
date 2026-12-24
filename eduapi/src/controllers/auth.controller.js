import crypto from 'crypto';
import { db } from '../data/dbStore.js';
import { isMailConfigured, sendCode } from '../config/mailer.js';
import { CODE_MINUTES, RESEND_SECONDS, createCode, dropCode, releaseSend, reserveSend, useCode } from '../data/otpStore.js';
import { isBlockedLogin, isRetiredPassword } from '../config/defaultPasswords.js';
import {
  hashPassword,
  verifyPassword,
  signToken,
  revokeToken,
  sanitizeUser,
  recordAuditLog,
} from '../middleware/auth.middleware.js';

const WRONG_CODE = 'This code is wrong or has expired. Check the latest email, or ask for a new code.';

const cleanEmail = (value) => String(value).trim().toLowerCase();
const isEmail = (value) => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

function passwordProblem(password) {
  if (String(password).length < 8) return 'Password must be at least 8 characters long.';
  if (isRetiredPassword(password)) return 'This password is publicly known. Please choose a different one.';
  return null;
}

const sentMessage = (text) => isMailConfigured()
  ? text
  : 'Email is not set up on this server yet, so no email was sent. The code is shown in the API server window.';

function tooSoon(res, seconds) {
  const wait = seconds > 120 ? `${Math.ceil(seconds / 60)} minutes` : `${seconds} seconds`;
  return res.status(429).json({
    success: false,
    message: `Please wait ${wait} before asking for another code.`,
    retryAfterSeconds: seconds,
  });
}

/** Creates a code under `key` and emails it. On failure answers the request and returns false. */
async function deliverCode(res, { key, email, purpose, payload }) {
  const code = createCode(key, payload);
  try {
    await sendCode({ to: email, code, purpose, minutes: CODE_MINUTES });
    return true;
  } catch (err) {
    console.error(`❌ Could not send the ${purpose} code:`, err.message);
    dropCode(key);
    releaseSend(purpose, email);
    res.status(502).json({ success: false, message: 'We could not send the email just now. Please try again in a few minutes.' });
    return false;
  }
}

function setSessionCookie(res, token) {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('gpa_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export const login = (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const user = db.getUserByEmail(String(email).trim());
    if (!user || !user.passwordHash || isBlockedLogin(password) || !verifyPassword(password, user.passwordHash)) {
      recordAuditLog({
        action: 'AUTH_LOGIN_FAILED',
        actorId: String(email).toLowerCase(),
        actorRole: 'anonymous',
        details: 'Invalid email or password',
        status: 'failed',
      });
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (user.banned) {
      recordAuditLog({
        action: 'AUTH_LOGIN_BLOCKED',
        actorId: user.id,
        actorRole: user.role,
        details: `Suspended account attempted login: ${user.banReason || 'N/A'}`,
        status: 'blocked',
      });
      return res.status(403).json({
        success: false,
        message: `Account suspended. Reason: ${user.banReason || 'Administrative decision'}`,
        banned: true,
      });
    }

    const token = signToken(user);
    setSessionCookie(res, token);
    recordAuditLog({
      action: 'AUTH_LOGIN_SUCCESS',
      actorId: user.id,
      actorRole: user.role,
      details: `User ${user.email} signed in`,
    });

    return res.json({
      success: true,
      message: 'Login successful',
      data: sanitizeUser(user),
      token,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/** Step 1 of signup: keeps the details aside and emails a code. No account exists yet. */
export const register = async (req, res) => {
  try {
    const { name, email, password, phone } = req.body || {};
    if (!name || !String(name).trim() || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.',
      });
    }
    const problem = passwordProblem(password);
    if (problem) return res.status(400).json({ success: false, message: problem });

    const normalizedEmail = cleanEmail(email);
    if (!isEmail(normalizedEmail)) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    }
    if (db.getUserByEmail(normalizedEmail)) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists. Please sign in.',
      });
    }

    const wait = reserveSend('signup', normalizedEmail);
    if (wait) return tooSoon(res, wait);

    // The code belongs to this signup only, so nobody else's password can end up on the account
    const signupId = crypto.randomUUID();
    const sent = await deliverCode(res, {
      key: `signup:${signupId}`,
      email: normalizedEmail,
      purpose: 'signup',
      payload: {
        name: String(name).trim(),
        email: normalizedEmail,
        phone: phone ? String(phone).trim() : '',
        passwordHash: hashPassword(password),
      },
    });
    if (!sent) return undefined;

    return res.status(202).json({
      success: true,
      message: sentMessage(`We sent a 6-digit code to ${normalizedEmail}. Check the spam folder too.`),
      data: { signupId, resendSeconds: RESEND_SECONDS },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/** Step 2 of signup: the correct code creates the account and signs the student in. */
export const verifyRegistration = (req, res) => {
  try {
    const { signupId, otp } = req.body || {};
    if (!signupId || !otp) {
      return res.status(400).json({ success: false, message: 'Enter the code from your email.' });
    }
    const verified = useCode(`signup:${signupId}`, otp);
    if (!verified) return res.status(400).json({ success: false, message: WRONG_CODE });

    const details = verified.payload;
    if (db.getUserByEmail(details.email)) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists. Please sign in.',
      });
    }

    // Public self-registration always assigns least-privilege role: student
    const newUser = db.addUser({
      ...details,
      id: `usr_${crypto.randomUUID()}`,
      role: 'student',
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(details.name)}`,
      joinedAt: new Date().toISOString(),
      emailVerifiedAt: new Date().toISOString(),
      banned: false,
    });

    const token = signToken(newUser);
    setSessionCookie(res, token);
    recordAuditLog({
      action: 'AUTH_REGISTER',
      actorId: newUser.id,
      actorRole: 'student',
      details: `New student registered with a verified email: ${newUser.email}`,
    });

    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: sanitizeUser(newUser),
      token,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const logout = (req, res) => {
  // thisTabOnly: another tab of the same browser is still using this login
  if (req.authToken && req.query.thisTabOnly !== '1') {
    revokeToken(req.authToken);
  }
  res.clearCookie('gpa_token', { path: '/' });
  if (req.authUser) {
    recordAuditLog({
      action: 'AUTH_LOGOUT',
      actorId: req.authUser.id,
      actorRole: req.authUser.role,
      details: `User ${req.authUser.email} signed out`,
    });
  }
  return res.json({ success: true, message: 'Signed out successfully.' });
};

export const changePassword = (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.',
      });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters long.',
      });
    }
    if (isRetiredPassword(newPassword)) {
      return res.status(400).json({ success: false, message: 'This password is publicly known. Please choose a different one.' });
    }

    const user = db.getUserById(req.authUser.id);
    if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    // Signs out every other device; this one carries on with a new token
    db.updateUser(user.id, { passwordHash: hashPassword(newPassword), mustChangePassword: false, sessionsValidFrom: Date.now() });
    const token = signToken(user);
    setSessionCookie(res, token);
    recordAuditLog({
      action: 'AUTH_PASSWORD_CHANGED',
      actorId: user.id,
      actorRole: user.role,
      details: 'Password updated by user',
    });

    return res.json({ success: true, message: 'Password updated successfully.', token });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/** Emails a code for signing in or for resetting a password. */
export const sendOtp = async (req, res) => {
  try {
    const { contact, purpose = 'login' } = req.body || {};
    if (!['login', 'reset'].includes(purpose)) {
      return res.status(400).json({ success: false, message: 'Unknown code type.' });
    }
    const email = cleanEmail(contact || '');
    if (!isEmail(email)) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    }

    const wait = reserveSend(purpose, email);
    if (wait) return tooSoon(res, wait);

    // The answer is the same with or without an account, so it does not reveal who has one.
    // Admin accounts never get codes: whoever reads that mailbox could take over the site.
    const user = db.getUserByEmail(email);
    if (user && user.role !== 'admin') {
      if (!(await deliverCode(res, { key: `${purpose}:${email}`, email, purpose }))) return undefined;
    }

    return res.json({
      success: true,
      message: sentMessage(`If ${email} has an account, a 6-digit code is on its way. Check the spam folder too.`),
      data: { resendSeconds: RESEND_SECONDS },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const verifyOtp = (req, res) => {
  try {
    const { contact, otp } = req.body || {};
    if (!contact || !otp) {
      return res.status(400).json({ success: false, message: 'Contact and OTP are required.' });
    }

    const email = cleanEmail(contact);
    const user = useCode(`login:${email}`, otp) && db.getUserByEmail(email);
    if (!user || user.role === 'admin') {
      return res.status(400).json({ success: false, message: WRONG_CODE });
    }
    if (user.banned) {
      return res.status(403).json({
        success: false,
        message: `Account suspended.${user.banReason ? ` Reason: ${user.banReason}` : ''}`,
      });
    }

    const token = signToken(user);
    setSessionCookie(res, token);
    recordAuditLog({
      action: 'AUTH_LOGIN_SUCCESS',
      actorId: user.id,
      actorRole: user.role,
      details: `User ${user.email} signed in with an email code`,
    });
    return res.json({
      success: true,
      message: 'OTP verified successfully',
      data: sanitizeUser(user),
      token,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const resetPassword = (req, res) => {
  try {
    const { email, otp, newPassword } = req.body || {};
    if (!email || !otp || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Email, verification code, and new password are required.',
      });
    }
    const problem = passwordProblem(newPassword);
    if (problem) return res.status(400).json({ success: false, message: problem });

    const key = cleanEmail(email);
    const user = useCode(`reset:${key}`, otp) && db.getUserByEmail(key);
    if (!user || user.role === 'admin') {
      return res.status(400).json({ success: false, message: WRONG_CODE });
    }

    db.updateUser(user.id, {
      passwordHash: hashPassword(newPassword),
      mustChangePassword: false,
      sessionsValidFrom: Date.now(), // signs out every device that was using the old password
    });
    recordAuditLog({
      action: 'AUTH_PASSWORD_RESET',
      actorId: user.id,
      actorRole: user.role,
      details: `Password reset completed for ${user.email}`,
    });

    return res.json({ success: true, message: 'Password changed. Please sign in with your new password.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getMe = (req, res) => {
  return res.json({ success: true, data: req.authUser });
};

export const getAllUsers = (_req, res) => {
  const safeUsers = db.getUsers().map(sanitizeUser);
  return res.json({ success: true, data: safeUsers });
};

export const createStaffUser = (req, res) => {
  try {
    const { name, email, password, role = 'teacher', phone = '' } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
    }
    if (!['student', 'teacher', 'admin'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role specified.' });
    }
    const problem = passwordProblem(password);
    if (problem) return res.status(400).json({ success: false, message: problem });
    const normalizedEmail = cleanEmail(email);
    if (!isEmail(normalizedEmail)) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    }
    if (db.getUserByEmail(normalizedEmail)) {
      return res.status(409).json({ success: false, message: 'Email already registered.' });
    }

    const created = db.addUser({
      id: `usr_${Date.now()}`,
      name: String(name).trim(),
      email: normalizedEmail,
      role,
      phone: String(phone).trim(),
      passwordHash: hashPassword(password),
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`,
      joinedAt: new Date().toISOString(),
      banned: false,
      // The admin knows this password, so the dashboard asks the owner to set their own
      mustChangePassword: role !== 'admin', // admins have no profile page to change it on
    });

    recordAuditLog({
      action: 'ADMIN_USER_CREATED',
      actorId: req.authUser.id,
      actorRole: req.authUser.role,
      targetId: created.id,
      details: `Created ${role} account for ${normalizedEmail}`,
    });

    return res.status(201).json({ success: true, data: sanitizeUser(created) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const banUser = (req, res) => {
  try {
    const { id } = req.params;
    const { banned = true, reason = 'Administrative decision' } = req.body || {};
    const target = db.getUserById(id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Prevent locking out the last active admin
    if (banned && target.role === 'admin') {
      const activeAdmins = db.getUsers().filter((u) => u.role === 'admin' && !u.banned);
      if (activeAdmins.length <= 1) {
        return res.status(400).json({
          success: false,
          message: 'Cannot suspend the last active administrator account.',
        });
      }
    }

    const updated = db.updateUser(id, {
      banned: Boolean(banned),
      banReason: banned ? String(reason) : undefined,
    });

    recordAuditLog({
      action: banned ? 'ADMIN_USER_BANNED' : 'ADMIN_USER_UNBANNED',
      actorId: req.authUser.id,
      actorRole: req.authUser.role,
      targetId: id,
      details: banned ? `Suspended ${target.email}: ${reason}` : `Restored ${target.email}`,
    });

    return res.json({
      success: true,
      message: banned ? 'User suspended' : 'User restored',
      data: sanitizeUser(updated),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateUserRole = (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body || {};
    if (!['student', 'teacher', 'admin'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role.' });
    }
    const target = db.getUserById(id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    if (target.role === 'admin' && role !== 'admin') {
      const activeAdmins = db.getUsers().filter((u) => u.role === 'admin' && !u.banned);
      if (activeAdmins.length <= 1) {
        return res.status(400).json({
          success: false,
          message: 'Cannot demote the last active administrator.',
        });
      }
    }
    const updated = db.updateUser(id, { role });
    recordAuditLog({
      action: 'ADMIN_ROLE_CHANGED',
      actorId: req.authUser.id,
      actorRole: req.authUser.role,
      targetId: id,
      details: `Changed role of ${target.email} from ${target.role} to ${role}`,
    });
    return res.json({ success: true, data: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateProfile = (req, res) => {
  try {
    const { id } = req.params;
    if (req.authUser.id !== id && req.authUser.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only update your own profile.',
      });
    }

    // Whitelist editable fields — never allow role, banned, or passwordHash override here
    const allowed = [
      'name',
      'phone',
      'city',
      'state',
      'bio',
      'profileImage',
      'avatar',
      'avatarTone',
      'qualification',
      'designation',
      'subject',
      'department',
      'experienceYears',
      'specialization',
      'batches',
      'officeHours',
      'facultyCode',
      'linkedin',
      'youtubeChannel',
      'achievements',
      'targetExam',
      'batch',
      'rollNumber',
      'studyGoalHours',
      'parentName',
      'parentPhone',
    ];
    const safePatch = {};
    for (const key of allowed) {
      if (req.body && req.body[key] !== undefined) {
        if (key === 'name' && !String(req.body[key]).trim()) {
          return res.status(400).json({ success: false, message: 'Full name cannot be empty.' });
        }
        safePatch[key] = typeof req.body[key] === 'string' && key !== 'profileImage' && key !== 'avatar'
          ? req.body[key].trim()
          : req.body[key];
      }
    }

    const updated = db.updateUser(id, safePatch);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    return res.json({ success: true, message: 'Profile updated', data: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getAuditLogs = (_req, res) => {
  const logs = Array.isArray(db.data?.auditLogs) ? db.data.auditLogs : [];
  return res.json({ success: true, data: logs });
};
