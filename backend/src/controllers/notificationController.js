const db = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const {
  getPublicVapidKey,
  saveSubscription,
  removeSubscription,
  sendTestPush,
} = require('../services/pushService');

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

const getVapidPublicKey = asyncHandler(async (_req, res) => {
  const info = getPublicVapidKey();
  res.json({ success: true, data: info });
});

const subscribePush = asyncHandler(async (req, res) => {
  const { subscription } = req.body || {};
  if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    throw new AppError('Valid Web Push subscription object is required', 400);
  }
  try {
    await saveSubscription({
      userId: req.user.id,
      role: req.user.role,
      subscription,
      userAgent: req.headers['user-agent'] || '',
    });
  } catch (err) {
    throw new AppError(`Could not save push subscription: ${err.message}`, 500);
  }
  res.status(201).json({ success: true, message: 'Push notifications enabled for this device' });
});

const unsubscribePush = asyncHandler(async (req, res) => {
  const { endpoint } = req.body || {};
  if (!endpoint) throw new AppError('Subscription endpoint is required', 400);
  await removeSubscription({ userId: req.user.id, endpoint });
  res.json({ success: true, message: 'Push notifications disabled for this device' });
});

const triggerTestPush = asyncHandler(async (req, res) => {
  const result = await sendTestPush(req.user.id);
  if (result.noSubscriptions) {
    throw new AppError('No active push subscription found. Enable push notifications first.', 400);
  }
  res.json({
    success: true,
    message: result.sent > 0 ? 'Test push notification sent!' : 'Push endpoint could not be reached.',
    data: result,
  });
});

module.exports = {
  listNotifications,
  markAsRead,
  markAllAsRead,
  getVapidPublicKey,
  subscribePush,
  unsubscribePush,
  triggerTestPush,
};
