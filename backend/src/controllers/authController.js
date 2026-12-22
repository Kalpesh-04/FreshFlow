const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const env = require('../config/env');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');

const STAFF_ROLES_REQUIRING_APPROVAL = new Set(['warehouse_manager', 'transporter', 'ngo']);

function signAccessToken(user) {
  // Minimal JWT payload: no email, phone, password, or PII
  return jwt.sign(
    { sub: user.id, role: user.role, typ: 'access' },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { sub: user.id, typ: 'refresh' },
    env.jwt.refreshSecret,
    { expiresIn: env.jwt.refreshExpiresIn }
  );
}

const register = asyncHandler(async (req, res) => {
  const { full_name, email, password, role, phone, organization_name, address, city } = req.body;
  const normalizedEmail = String(email).trim().toLowerCase();

  // Prevent self-registration as admin unless no admin exists yet
  let assignedRole = role || 'supplier';
  if (assignedRole === 'admin') {
    const existingAdmins = await db.query("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
    if (existingAdmins.length > 0) {
      throw new AppError('Admin accounts can only be created by an existing administrator', 403);
    }
  }

  const existing = await db.query('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
  if (existing.length > 0) {
    throw new AppError('An account with this email already exists', 409);
  }

  const requiresApproval = STAFF_ROLES_REQUIRING_APPROVAL.has(assignedRole);
  const initialActive = requiresApproval ? 0 : 1;

  const passwordHash = await bcrypt.hash(password, 10);
  const result = await db.query(
    `INSERT INTO users (full_name, email, password_hash, role, phone, organization_name, address, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [full_name.trim(), normalizedEmail, passwordHash, assignedRole, phone || null, organization_name || null, address || null, initialActive]
  );

  const userId = result.insertId;

  // Automatically create corresponding retailer / NGO profile row
  if (assignedRole === 'retailer') {
    await db.query(
      `INSERT INTO retailers (user_id, store_name, location, city, contact_phone)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, organization_name || `${full_name.trim()} Store`, address || 'Not specified', city || 'Bengaluru', phone || null]
    );
  } else if (assignedRole === 'ngo') {
    await db.query(
      `INSERT INTO ngos (user_id, organization_name, location, city, contact_phone)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, organization_name || `${full_name.trim()} Foundation`, address || 'Not specified', city || 'Bengaluru', phone || null]
    );
  }

  await logAudit({
    userId,
    action: 'USER_REGISTERED',
    entityType: 'user',
    entityId: userId,
    details: { email: normalizedEmail, role: assignedRole },
    ipAddress: req.ip,
  });

  const user = {
    id: userId,
    full_name: full_name.trim(),
    email: normalizedEmail,
    role: assignedRole,
    phone: phone || null,
    organization_name: organization_name || null,
    address: address || null,
    is_active: initialActive,
  };

  // Staff accounts (warehouse_manager, transporter) stay inactive until Admin approves
  if (requiresApproval) {
    await createNotification({
      targetRole: 'admin',
      type: 'system',
      severity: 'warning',
      title: `Staff Approval Required: ${user.full_name}`,
      message: `New ${assignedRole.replace(/_/g, ' ')} account (${normalizedEmail}) is pending activation in User Management.`,
      relatedEntityType: 'user',
      relatedEntityId: userId,
    });

    return res.status(201).json({
      success: true,
      message: 'Registration submitted. Your staff account requires administrator approval before you can login.',
      data: { user, pending_approval: true },
    });
  }

  const token = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  res.status(201).json({
    success: true,
    message: 'Registration successful',
    data: { token, refreshToken, user, pending_approval: false },
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = String(email).trim().toLowerCase();

  const users = await db.query('SELECT * FROM users WHERE email = ?', [normalizedEmail]);
  if (!users || users.length === 0) {
    throw new AppError('Invalid email or password', 401);
  }

  const user = users[0];
  if (!user.is_active) {
    throw new AppError('Your account is waiting for administrator approval', 403);
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw new AppError('Invalid email or password', 401);
  }

  await db.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);

  await logAudit({
    userId: user.id,
    action: 'USER_LOGIN',
    entityType: 'user',
    entityId: user.id,
    details: { role: user.role },
    ipAddress: req.ip,
  });

  const safeUser = {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    organization_name: user.organization_name,
    address: user.address,
    is_active: user.is_active,
  };

  const token = signAccessToken(safeUser);
  const refreshToken = signRefreshToken(safeUser);
  res.json({
    success: true,
    message: 'Login successful',
    data: { token, refreshToken, user: safeUser },
  });
});

const logout = asyncHandler(async (req, res) => {
  if (req.user) {
    await logAudit({
      userId: req.user.id,
      action: 'USER_LOGOUT',
      entityType: 'user',
      entityId: req.user.id,
      ipAddress: req.ip,
    });
  }
  res.json({ success: true, message: 'Logged out successfully' });
});

const getMe = asyncHandler(async (req, res) => {
  const user = req.user;
  let profile = null;
  if (user.role === 'retailer') {
    const rows = await db.query('SELECT * FROM retailers WHERE user_id = ?', [user.id]);
    profile = rows[0] || null;
  } else if (user.role === 'ngo') {
    const rows = await db.query('SELECT * FROM ngos WHERE user_id = ?', [user.id]);
    profile = rows[0] || null;
  }
  res.json({ success: true, data: { user, profile } });
});

const updateProfile = asyncHandler(async (req, res) => {
  const { full_name, phone, organization_name, address } = req.body;
  await db.query(
    `UPDATE users
     SET full_name = COALESCE(?, full_name),
         phone = COALESCE(?, phone),
         organization_name = COALESCE(?, organization_name),
         address = COALESCE(?, address)
     WHERE id = ?`,
    [full_name ?? null, phone ?? null, organization_name ?? null, address ?? null, req.user.id]
  );

  const updated = await db.query(
    'SELECT id, full_name, email, role, phone, organization_name, address, is_active FROM users WHERE id = ?',
    [req.user.id]
  );

  await logAudit({
    userId: req.user.id,
    action: 'PROFILE_UPDATED',
    entityType: 'user',
    entityId: req.user.id,
    ipAddress: req.ip,
  });

  res.json({ success: true, message: 'Profile updated successfully', data: updated[0] });
});

const changePassword = asyncHandler(async (req, res) => {
  const { current_password, new_password } = req.body;
  const rows = await db.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!rows.length) throw new AppError('User not found', 404);

  const match = await bcrypt.compare(current_password, rows[0].password_hash);
  if (!match) throw new AppError('Current password is incorrect', 400);

  const newHash = await bcrypt.hash(new_password, 10);
  await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);

  await logAudit({
    userId: req.user.id,
    action: 'PASSWORD_CHANGED',
    entityType: 'user',
    entityId: req.user.id,
    ipAddress: req.ip,
  });

  res.json({ success: true, message: 'Password updated successfully' });
});

const refreshAccessToken = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    throw new AppError('Authentication required', 401);
  }
  let decoded;
  try {
    decoded = jwt.verify(refreshToken, env.jwt.refreshSecret);
  } catch {
    const err = new AppError('Your session has expired. Please login again.', 401);
    err.code = 'TOKEN_EXPIRED';
    throw err;
  }
  if (decoded.typ !== 'refresh' || !decoded.sub) {
    throw new AppError('Authentication required', 401);
  }
  const users = await db.query(
    'SELECT id, full_name, email, role, phone, organization_name, address, is_active FROM users WHERE id = ?',
    [decoded.sub]
  );
  if (!users.length || !users[0].is_active) {
    throw new AppError('Authentication required', 401);
  }
  const token = signAccessToken(users[0]);
  res.json({ success: true, data: { token, user: users[0] } });
});

module.exports = { register, login, logout, getMe, updateProfile, changePassword, refreshAccessToken };
