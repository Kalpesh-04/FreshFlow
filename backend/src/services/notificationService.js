const db = require('../config/db');
const { broadcastNotification } = require('./realtimeService');
const { sendPushToTarget } = require('./pushService');

function resolveUrlForNotification(type, relatedEntityType, relatedEntityId) {
  if (type === 'temperature_alert') return '/temperature';
  if (type === 'near_expiry' || type === 'high_risk') return '/spoilage-risk';
  if (type === 'delivery_delay') return '/transport';
  if (type === 'donation_request' || type === 'donation_completed') return '/donations';
  if (relatedEntityType === 'product_batch' && relatedEntityId) return '/products';
  return '/notifications';
}

async function createNotification({
  userId = null,
  targetRole = 'all',
  type = 'system',
  severity = 'info',
  title,
  message,
  relatedEntityType = null,
  relatedEntityId = null,
}) {
  try {
    const result = await db.query(
      `INSERT INTO notifications
         (user_id, target_role, type, severity, title, message, related_entity_type, related_entity_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, targetRole, type, severity, title, message, relatedEntityType, relatedEntityId]
    );
    const id = result.insertId;

    const payload = {
      id,
      user_id: userId,
      target_role: targetRole,
      type,
      severity,
      title,
      message,
      related_entity_type: relatedEntityType,
      related_entity_id: relatedEntityId,
      is_read: 0,
      created_at: new Date().toISOString(),
    };

    // Real-time WebSocket delivery
    broadcastNotification(payload);

    // Web Push delivery (non-blocking)
    sendPushToTarget({
      userId,
      targetRole,
      payload: {
        title,
        message,
        severity,
        type,
        url: resolveUrlForNotification(type, relatedEntityType, relatedEntityId),
      },
    }).catch(() => {});

    return id;
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[Notification Error]', err.message);
    }
    return null;
  }
}

module.exports = { createNotification };
