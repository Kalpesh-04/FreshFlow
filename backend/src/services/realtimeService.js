/**
 * Real-Time WebSocket Server for FreshFlow
 *
 * - Attached to the existing Node HTTP server on path `/ws`
 * - Authenticated clients connect via `/ws?token=<JWT>` and receive role/user scoped events:
 *     `temperature:reading`, `temperature:alert`, `notification:new`, `batch:risk_updated`
 * - Public batch traceability pages connect via `/ws?track=<BATCH_CODE>` and receive ONLY
 *   non-sensitive temperature updates for that batch (no PII, no supplier/warehouse secrets).
 */
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const db = require('../config/db');

let WebSocketServer = null;
try {
  ({ WebSocketServer } = require('ws'));
} catch {
  WebSocketServer = null;
}

let wss = null;

function safeSend(ws, payload) {
  if (ws && ws.readyState === 1) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore broken socket
    }
  }
}

function initRealtimeServer(httpServer) {
  if (!WebSocketServer) {
    console.warn('⚠️  `ws` package not installed — WebSocket live alerts disabled.');
    return null;
  }

  wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', async (ws, req) => {
    const parsed = new URL(req.url || '/', 'http://localhost');
    const token = parsed.searchParams.get('token');
    const trackCode = parsed.searchParams.get('track')?.trim() || null;

    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    // Mode 1: Public read-only batch tracking socket
    if (trackCode && !token) {
      if (trackCode.length > 64) {
        ws.close(4002, 'Invalid batch code');
        return;
      }
      ws.clientType = 'public_track';
      ws.trackBatchCode = trackCode.toUpperCase();
      safeSend(ws, {
        type: 'connected',
        mode: 'public_track',
        batch_code: trackCode,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    // Mode 2: Authenticated dashboard socket
    if (!token) {
      ws.close(4001, 'Authentication token required');
      return;
    }

    try {
      const decoded = jwt.verify(token, env.jwt.secret);
      if (decoded.typ && decoded.typ !== 'access') {
        ws.close(4001, 'Invalid token type');
        return;
      }
      const userId = decoded.sub || decoded.id;
      const users = await db.query(
        'SELECT id, role, is_active FROM users WHERE id = ? LIMIT 1',
        [userId]
      );
      if (!users.length || !users[0].is_active) {
        ws.close(4001, 'User unauthorized');
        return;
      }

      ws.clientType = 'authenticated';
      ws.userId = Number(users[0].id);
      ws.userRole = users[0].role;

      safeSend(ws, {
        type: 'connected',
        mode: 'authenticated',
        role: ws.userRole,
        timestamp: new Date().toISOString(),
      });
    } catch {
      ws.close(4001, 'Invalid or expired token');
    }
  });

  // Periodic heartbeat keeps proxy/idle connections clean
  const heartbeat = setInterval(() => {
    if (!wss) return;
    wss.clients.forEach((ws) => {
      if (ws.isAlive === false) {
        ws.terminate();
        return;
      }
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on('close', () => clearInterval(heartbeat));
  console.log('⚡ FreshFlow WebSocket server listening on /ws');
  return wss;
}

function broadcastToAuthenticated(event, { roles = null, userId = null } = {}) {
  if (!wss) return;
  const message = { ...event, timestamp: event.timestamp || new Date().toISOString() };
  wss.clients.forEach((ws) => {
    if (ws.clientType !== 'authenticated' || ws.readyState !== 1) return;
    if (ws.userRole === 'admin') {
      safeSend(ws, message);
      return;
    }
    const matchesUser = userId !== null && Number(ws.userId) === Number(userId);
    const matchesRole = Array.isArray(roles)
      ? roles.includes('all') || roles.includes(ws.userRole)
      : true;
    if (userId !== null && roles !== null) {
      if (matchesUser || matchesRole) safeSend(ws, message);
    } else if (userId !== null) {
      if (matchesUser) safeSend(ws, message);
    } else if (matchesRole) {
      safeSend(ws, message);
    }
  });
}

function broadcastToPublicTrack(batchCode, payload) {
  if (!wss || !batchCode) return;
  const normalized = String(batchCode).trim().toUpperCase();
  const message = { ...payload, timestamp: payload.timestamp || new Date().toISOString() };
  wss.clients.forEach((ws) => {
    if (ws.clientType === 'public_track' && ws.trackBatchCode === normalized && ws.readyState === 1) {
      safeSend(ws, message);
    }
  });
}

function broadcastTemperatureReading(log) {
  if (!log) return;
  broadcastToAuthenticated(
    { type: 'temperature:reading', data: log },
    { roles: ['admin', 'warehouse_manager', 'transporter', 'supplier'] }
  );

  if (log.is_violation) {
    broadcastToAuthenticated(
      { type: 'temperature:alert', data: log },
      { roles: ['admin', 'warehouse_manager', 'transporter', 'supplier'] }
    );
  }

  if (log.batch_code) {
    broadcastToPublicTrack(log.batch_code, {
      type: 'track:temperature',
      data: {
        batch_code: log.batch_code,
        temperature_c: Number(log.temperature_c),
        safe_min_c: Number(log.safe_min_c),
        safe_max_c: Number(log.safe_max_c),
        is_violation: Boolean(log.is_violation),
        deviation_c: Number(log.deviation_c || 0),
        source: log.source || 'sensor',
        recorded_at: log.recorded_at || new Date().toISOString(),
      },
    });
  }
}

function broadcastNotification(notification) {
  if (!notification) return;
  const targetRole = notification.target_role || 'all';
  broadcastToAuthenticated(
    { type: 'notification:new', data: notification },
    {
      roles: targetRole === 'all' ? ['all'] : [targetRole],
      userId: notification.user_id || null,
    }
  );
}

function getConnectedCount() {
  return wss ? wss.clients.size : 0;
}

module.exports = {
  initRealtimeServer,
  broadcastToAuthenticated,
  broadcastToPublicTrack,
  broadcastTemperatureReading,
  broadcastNotification,
  getConnectedCount,
};
