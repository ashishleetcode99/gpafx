import { db } from '../data/dbStore.js';
import {
  hashPassword,
  verifyPassword,
  signToken,
  revokeToken,
  sanitizeUser,
  recordAuditLog,
} from '../middleware/auth.middleware.js';

// In-memory OTP store: { [contact]: { code, expiresAt, purpose } }
const otpStore = new Map();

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
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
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

export const register = (req, res) => {
  try {
    const { name, email, password, phone } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.',
      });
    }
    if (String(password).length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = db.getUserByEmail(normalizedEmail);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists. Please sign in.',
      });
    }

    // Public self-registration always assigns least-privilege role: student
    const newUser = db.addUser({
      id: `usr_${Date.now()}`,
      name: String(name).trim(),
      email: normalizedEmail,
      role: 'student',
      phone: phone ? String(phone).trim() : '',
      passwordHash: hashPassword(password),
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name || normalizedEmail)}`,
      joinedAt: new Date().toISOString(),
      banned: false,
    });

    const token = signToken(newUser);
    setSessionCookie(res, token);
    recordAuditLog({
      action: 'AUTH_REGISTER',
      actorId: newUser.id,
      actorRole: 'student',
      details: `New student registered: ${normalizedEmail}`,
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
  if (req.authToken) {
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

    const user = db.getUserById(req.authUser.id);
    if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    db.updateUser(user.id, { passwordHash: hashPassword(newPassword) });
    recordAuditLog({
      action: 'AUTH_PASSWORD_CHANGED',
      actorId: user.id,
      actorRole: user.role,
      details: 'Password updated by user',
    });

    return res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const sendOtp = (req, res) => {
  try {
    const { contact } = req.body || {};
    if (!contact) {
      return res.status(400).json({ success: false, message: 'Email or phone number is required.' });
    }

    const key = String(contact).trim().toLowerCase();
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore.set(key, {
      code,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    // Never expose OTP in production responses
    const isDev = process.env.NODE_ENV !== 'production';
    return res.json({
      success: true,
      message: 'If an eligible contact was provided, a verification code has been dispatched.',
      ...(isDev ? { devNotice: 'Check server logs for verification code in local development.' } : {}),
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

    const key = String(contact).trim().toLowerCase();
    const stored = otpStore.get(key);
    const isValid = stored && stored.code === String(otp).trim() && stored.expiresAt > Date.now();

    if (!isValid) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP.' });
    }

    otpStore.delete(key);
    const user = db.getUserByEmail(key);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No account found for this contact. Please register first.',
      });
    }
    if (user.banned) {
      return res.status(403).json({
        success: false,
        message: `Account suspended.${user.banReason ? ` Reason: ${user.banReason}` : ''}`,
      });
    }

    const token = signToken(user);
    setSessionCookie(res, token);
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
    if (String(newPassword).length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long.',
      });
    }

    const key = String(email).trim().toLowerCase();
    const stored = otpStore.get(key);
    if (!stored || stored.code !== String(otp).trim() || stored.expiresAt <= Date.now()) {
      return res.status(400).json({ success: false, message: 'Invalid or expired verification code.' });
    }

    const user = db.getUserByEmail(key);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }

    otpStore.delete(key);
    db.updateUser(user.id, { passwordHash: hashPassword(newPassword) });
    recordAuditLog({
      action: 'AUTH_PASSWORD_RESET',
      actorId: user.id,
      actorRole: user.role,
      details: `Password reset completed for ${user.email}`,
    });

    return res.json({ success: true, message: 'Password reset successful. Please sign in.' });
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
    if (String(password).length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters long.' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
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
