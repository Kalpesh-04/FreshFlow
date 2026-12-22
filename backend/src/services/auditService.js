const db = require('../config/db');

async function logAudit({ userId = null, action, entityType, entityId = null, details = null, ipAddress = null }) {
  try {
    const payload = details ? JSON.stringify(details) : null;
    await db.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, action, entityType, entityId, payload, ipAddress]
    );
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[Audit Log Error]', err.message);
    }
  }
}

module.exports = { logAudit };
