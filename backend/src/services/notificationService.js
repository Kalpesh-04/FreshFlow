const db = require('../config/db');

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
    return result.insertId;
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[Notification Error]', err.message);
    }
    return null;
  }
}

module.exports = { createNotification };
