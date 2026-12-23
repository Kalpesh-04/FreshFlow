/**
 * Web Push Notification Service (VAPID)
 *
 * Uses `web-push` to send real browser/mobile push alerts when:
 *  - A temperature limit is breached
 *  - A batch approaches expiry or turns high-risk
 *  - Admin approval / donation updates happen
 *
 * If VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are not configured in env,
 * keys are generated once and cached in `backend/.vapid.json` (gitignored)
 * so local development works seamlessly out of the box.
 */
const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const db = require('../config/db');

let webpush = null;
try {
  webpush = require('web-push');
} catch {
  webpush = null;
}

const VAPID_CACHE_FILE = path.resolve(__dirname, '../../.vapid.json');
let vapidKeys = null;
let configured = false;

function initVapid() {
  if (!webpush) return false;
  if (configured) return true;

  try {
    if (env.vapid.publicKey && env.vapid.privateKey) {
      vapidKeys = {
        publicKey: env.vapid.publicKey,
        privateKey: env.vapid.privateKey,
      };
    } else if (fs.existsSync(VAPID_CACHE_FILE)) {
      const cached = JSON.parse(fs.readFileSync(VAPID_CACHE_FILE, 'utf8'));
      if (cached.publicKey && cached.privateKey) {
        vapidKeys = cached;
      }
    } else {
      vapidKeys = webpush.generateVAPIDKeys();
      fs.writeFileSync(VAPID_CACHE_FILE, JSON.stringify(vapidKeys, null, 2), 'utf8');
      if (env.nodeEnv !== 'test') {
        console.log('🔔 Generated local dev VAPID keys in backend/.vapid.json for Web Push.');
      }
    }

    webpush.setVapidDetails(env.vapid.subject, vapidKeys.publicKey, vapidKeys.privateKey);
    configured = true;
    return true;
  } catch (err) {
    if (env.nodeEnv !== 'test') {
      console.warn('⚠️  Web Push initialization skipped:', err.message);
    }
    return false;
  }
}

function getPublicVapidKey() {
  const ready = initVapid();
  return {
    supported: ready,
    publicKey: ready ? vapidKeys.publicKey : null,
  };
}

async function saveSubscription({ userId, role, subscription, userAgent = '' }) {
  if (!subscription || !subscription.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
    throw new Error('Invalid push subscription payload');
  }

  await db.query(
    `INSERT INTO push_subscriptions (user_id, role, endpoint, p256dh, auth, user_agent)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       user_id = VALUES(user_id),
       role = VALUES(role),
       p256dh = VALUES(p256dh),
       auth = VALUES(auth),
       user_agent = VALUES(user_agent),
       updated_at = CURRENT_TIMESTAMP`,
    [
      userId,
      role,
      subscription.endpoint,
      subscription.keys.p256dh,
      subscription.keys.auth,
      String(userAgent || '').slice(0, 255),
    ]
  );
  return true;
}

async function removeSubscription({ userId, endpoint }) {
  await db.query(
    'DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?',
    [userId, endpoint]
  );
  return true;
}

async function deliverToRows(rows, payload) {
  if (!initVapid() || !rows.length) return { sent: 0, removed: 0 };

  const body = JSON.stringify({
    title: payload.title || 'FreshFlow Alert',
    body: payload.message || payload.body || '',
    severity: payload.severity || 'info',
    type: payload.type || 'system',
    url: payload.url || '/notifications',
    tag: payload.tag || `freshflow-${payload.type || 'alert'}`,
    timestamp: Date.now(),
  });

  let sent = 0;
  let removed = 0;

  await Promise.allSettled(
    rows.map(async (row) => {
      const sub = {
        endpoint: row.endpoint,
        keys: { p256dh: row.p256dh, auth: row.auth },
      };
      try {
        await webpush.sendNotification(sub, body, { TTL: 3600 });
        sent++;
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) {
          await db.query('DELETE FROM push_subscriptions WHERE id = ?', [row.id]).catch(() => {});
          removed++;
        }
      }
    })
  );

  return { sent, removed };
}

async function sendPushToTarget({ userId = null, targetRole = 'all', payload }) {
  if (!initVapid()) return { sent: 0, removed: 0 };

  try {
    let rows = [];
    if (userId) {
      rows = await db.query(
        'SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?',
        [userId]
      );
    } else if (targetRole === 'all') {
      rows = await db.query('SELECT id, endpoint, p256dh, auth FROM push_subscriptions');
    } else {
      rows = await db.query(
        "SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE role = ? OR role = 'admin'",
        [targetRole]
      );
    }
    return await deliverToRows(rows, payload);
  } catch {
    // Table may not be migrated yet in legacy environments — stay non-blocking
    return { sent: 0, removed: 0 };
  }
}

async function sendTestPush(userId) {
  const rows = await db.query(
    'SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?',
    [userId]
  );
  if (!rows.length) {
    return { sent: 0, removed: 0, noSubscriptions: true };
  }
  return deliverToRows(rows, {
    title: 'FreshFlow Push Active',
    message: 'Real-time cold-chain alerts are connected to this device.',
    severity: 'success',
    type: 'system',
    url: '/notifications',
    tag: 'freshflow-test',
  });
}

module.exports = {
  getPublicVapidKey,
  saveSubscription,
  removeSubscription,
  sendPushToTarget,
  sendTestPush,
};
