const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { logAudit } = require('../services/auditService');

const listUsers = asyncHandler(async (req, res) => {
  const { role, search, is_active } = req.query;
  const conditions = [];
  const params = [];

  if (role) {
    conditions.push('role = ?');
    params.push(role);
  }
  if (is_active !== undefined && is_active !== '') {
    conditions.push('is_active = ?');
    params.push(Number(is_active) ? 1 : 0);
  }
  if (search) {
    conditions.push('(full_name LIKE ? OR email LIKE ? OR organization_name LIKE ?)');
    const q = `%${search}%`;
    params.push(q, q, q);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const users = await db.query(
    `SELECT id, full_name, email, role, phone, organization_name, address, is_active, last_login_at, created_at
     FROM users ${where} ORDER BY created_at DESC`,
    params
  );

  res.json({ success: true, data: users });
});

const getUserById = asyncHandler(async (req, res) => {
  const rows = await db.query(
    `SELECT id, full_name, email, role, phone, organization_name, address, is_active, last_login_at, created_at
     FROM users WHERE id = ?`,
    [req.params.id]
  );
  if (!rows.length) throw new AppError('User not found', 404);
  res.json({ success: true, data: rows[0] });
});

const createUser = asyncHandler(async (req, res) => {
  const { full_name, email, password, role, phone, organization_name, address, city } = req.body;
  const normalizedEmail = String(email).trim().toLowerCase();

  const existing = await db.query('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
  if (existing.length) throw new AppError('Email already exists', 409);

  const hash = await bcrypt.hash(password, 10);
  const result = await db.query(
    `INSERT INTO users (full_name, email, password_hash, role, phone, organization_name, address)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [full_name.trim(), normalizedEmail, hash, role, phone || null, organization_name || null, address || null]
  );

  const newId = result.insertId;
  if (role === 'retailer') {
    await db.query(
      'INSERT INTO retailers (user_id, store_name, location, city, contact_phone) VALUES (?, ?, ?, ?, ?)',
      [newId, organization_name || `${full_name} Store`, address || 'Not specified', city || 'Bengaluru', phone || null]
    );
  } else if (role === 'ngo') {
    await db.query(
      'INSERT INTO ngos (user_id, organization_name, location, city, contact_phone) VALUES (?, ?, ?, ?, ?)',
      [newId, organization_name || `${full_name} NGO`, address || 'Not specified', city || 'Bengaluru', phone || null]
    );
  }

  await logAudit({
    userId: req.user.id,
    action: 'USER_CREATED',
    entityType: 'user',
    entityId: newId,
    details: { email: normalizedEmail, role },
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    message: 'User created successfully',
    data: { id: newId, full_name: full_name.trim(), email: normalizedEmail, role, phone: phone || null, organization_name: organization_name || null, is_active: 1 },
  });
});

const updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { full_name, role, phone, organization_name, address, is_active } = req.body;

  const existing = await db.query('SELECT id, role FROM users WHERE id = ?', [id]);
  if (!existing.length) throw new AppError('User not found', 404);

  if (Number(id) === req.user.id && is_active === 0) {
    throw new AppError('You cannot deactivate your own admin account', 400);
  }

  await db.query(
    `UPDATE users
     SET full_name = COALESCE(?, full_name),
         role = COALESCE(?, role),
         phone = COALESCE(?, phone),
         organization_name = COALESCE(?, organization_name),
         address = COALESCE(?, address),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`,
    [
      full_name ?? null,
      role ?? null,
      phone ?? null,
      organization_name ?? null,
      address ?? null,
      is_active !== undefined ? (Number(is_active) ? 1 : 0) : null,
      id,
    ]
  );

  await logAudit({
    userId: req.user.id,
    action: 'USER_UPDATED',
    entityType: 'user',
    entityId: Number(id),
    details: req.body,
    ipAddress: req.ip,
  });

  const updated = await db.query(
    'SELECT id, full_name, email, role, phone, organization_name, address, is_active, created_at FROM users WHERE id = ?',
    [id]
  );
  res.json({ success: true, message: 'User updated successfully', data: updated[0] });
});

const deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (Number(id) === req.user.id) {
    throw new AppError('You cannot delete your own account', 400);
  }
  const existing = await db.query('SELECT id, full_name, email, role FROM users WHERE id = ?', [id]);
  if (!existing.length) throw new AppError('User not found', 404);

  try {
    await db.query('DELETE FROM users WHERE id = ?', [id]);
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.errno === 1451) {
      throw new AppError(
        'Cannot delete this user because they have linked batches, checklists, or records. Please deactivate the account instead.',
        409
      );
    }
    throw err;
  }

  await logAudit({
    userId: req.user.id,
    action: 'USER_DELETED',
    entityType: 'user',
    entityId: Number(id),
    details: { email: existing[0].email, role: existing[0].role, full_name: existing[0].full_name },
    ipAddress: req.ip,
  });

  res.json({ success: true, message: 'User deleted successfully' });
});

const getAuditLogs = asyncHandler(async (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const logs = await db.query(
    `SELECT a.*, u.full_name AS user_name, u.role AS user_role
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.user_id
     ORDER BY a.created_at DESC
     LIMIT ?`,
    [limit]
  );
  res.json({ success: true, data: logs });
});

const listTransporters = asyncHandler(async (_req, res) => {
  const rows = await db.query(
    "SELECT id, full_name, email, phone, organization_name FROM users WHERE role = 'transporter' AND is_active = 1 ORDER BY full_name"
  );
  res.json({ success: true, data: rows });
});

module.exports = { listUsers, getUserById, createUser, updateUser, deleteUser, getAuditLogs, listTransporters };
