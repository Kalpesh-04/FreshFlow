const db = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');

const listNotifications = asyncHandler(async (req, res) => {
  const { type, unread_only, limit } = req.query;
  const conditions = [];
  const params = [];

  if (req.user.role !== 'admin') {
    conditions.push('(user_id = ? OR target_role = ? OR target_role = ?)');
    params.push(req.user.id, req.user.role, 'all');
  }
  if (type) {
    conditions.push('type = ?');
    params.push(type);
  }
  if (unread_only === 'true' || unread_only === '1') {
    conditions.push('is_read = 0');
  }

  const maxRows = Math.min(200, Math.max(1, Number(limit) || 60));
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await db.query(
    `SELECT * FROM notifications ${where} ORDER BY created_at DESC LIMIT ?`,
    [...params, maxRows]
  );

  const unreadCount = rows.filter((r) => !r.is_read).length;
  res.json({ success: true, data: { items: rows, unread_count: unreadCount } });
});

const markAsRead = asyncHandler(async (req, res) => {
  const existing = await db.query('SELECT id, user_id, target_role FROM notifications WHERE id = ?', [req.params.id]);
  if (!existing.length) throw new AppError('Notification not found', 404);
  const n = existing[0];
  if (
    req.user.role !== 'admin' &&
    Number(n.user_id) !== Number(req.user.id) &&
    n.target_role !== req.user.role &&
    n.target_role !== 'all'
  ) {
    throw new AppError('You are not authorized to access this resource', 403);
  }
  await db.query('UPDATE notifications SET is_read = 1 WHERE id = ?', [req.params.id]);
  res.json({ success: true, message: 'Notification marked as read' });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  if (req.user.role === 'admin') {
    await db.query('UPDATE notifications SET is_read = 1 WHERE is_read = 0');
  } else {
    await db.query(
      "UPDATE notifications SET is_read = 1 WHERE is_read = 0 AND (user_id = ? OR target_role = ? OR target_role = 'all')",
      [req.user.id, req.user.role]
    );
  }
  res.json({ success: true, message: 'All notifications marked as read' });
});

module.exports = { listNotifications, markAsRead, markAllAsRead };
