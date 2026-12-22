const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'sec_test_access_secret';
process.env.JWT_REFRESH_SECRET = 'sec_test_refresh_secret';

const db = require('../../src/config/db');
const app = require('../../src/app');

function createSecurityMockPool() {
  const users = [];
  const warehouses = [
    { id: 1, name: 'Hub 1', manager_id: 3 },
    { id: 2, name: 'Hub 2', manager_id: 9 },
  ];
  const batches = [
    { id: 1, batch_code: 'B1', supplier_id: 2, warehouse_id: 1, warehouse_status: 'accepted', remaining_qty_kg: 100 },
    { id: 2, batch_code: 'B2', supplier_id: 8, warehouse_id: 2, warehouse_status: 'accepted', remaining_qty_kg: 100 },
  ];
  const orders = [
    { id: 10, order_code: 'TRN-1', batch_id: 1, transporter_id: 5, status: 'assigned', delay_hours: 0 },
    { id: 11, order_code: 'TRN-2', batch_id: 2, transporter_id: 10, status: 'assigned', delay_hours: 0 },
  ];
  const ngos = [
    { id: 1, user_id: 4, organization_name: 'NGO 1' },
    { id: 2, user_id: 11, organization_name: 'NGO 2' },
  ];
  const donations = [
    { id: 20, request_code: 'DON-1', batch_id: 1, ngo_id: 1, ngo_user_id: 4, requested_qty_kg: 20, remaining_qty_kg: 100, status: 'pending' },
    { id: 21, request_code: 'DON-2', batch_id: 2, ngo_id: 2, ngo_user_id: 11, requested_qty_kg: 20, remaining_qty_kg: 100, status: 'pending' },
  ];
  const retailers = [
    { id: 1, user_id: 6 },
    { id: 2, user_id: 12 },
  ];
  const discounts = [
    { id: 30, retailer_id: 1, batch_id: 1, quantity_kg: 50, sold_quantity_kg: 0, discounted_price_per_kg: 40, status: 'active' },
    { id: 31, retailer_id: 2, batch_id: 2, quantity_kg: 50, sold_quantity_kg: 0, discounted_price_per_kg: 40, status: 'active' },
  ];

  async function execute(sql, params = []) {
    const s = sql.replace(/\s+/g, ' ').trim();
    if (/^SELECT 1 AS ok/i.test(s)) return [[{ ok: 1 }]];
    if (/^SELECT \* FROM users WHERE email = \?/i.test(s)) return [users.filter((u) => u.email === params[0])];
    if (/^SELECT id, full_name, email, role/i.test(s) && /WHERE id = \?/i.test(s)) {
      return [users.filter((u) => u.id === Number(params[0])).map(({ password_hash: _, ...rest }) => rest)];
    }
    if (/^UPDATE users SET last_login_at/i.test(s)) return [{ affectedRows: 1 }];
    if (/^INSERT INTO audit_logs/i.test(s)) return [{ insertId: 1 }];
    if (/^INSERT INTO notifications/i.test(s)) return [{ insertId: 1 }];

    // Batch detail IDOR
    if (/FROM product_batches b/i.test(s) && /WHERE b\.id = \?/i.test(s)) {
      return [batches.filter((b) => b.id === Number(params[0]))];
    }
    // Warehouse IDOR
    if (/FROM warehouses w/i.test(s) && /WHERE w\.id = \?/i.test(s)) {
      return [warehouses.filter((w) => w.id === Number(params[0]))];
    }
    if (/^SELECT id FROM warehouses WHERE id = \? AND manager_id = \?/i.test(s)) {
      return [warehouses.filter((w) => w.id === Number(params[0]) && w.manager_id === Number(params[1]))];
    }
    // Transport order IDOR
    if (/FROM transport_orders t/i.test(s) && /WHERE t\.id = \?/i.test(s)) {
      return [orders.filter((o) => o.id === Number(params[0]))];
    }
    // Donation IDOR
    if (/FROM donation_requests dr/i.test(s) && /WHERE dr\.id = \?/i.test(s)) {
      return [donations.filter((d) => d.id === Number(params[0]))];
    }
    // Retailer & Discount IDOR
    if (/^SELECT id FROM retailers WHERE user_id = \?/i.test(s)) {
      return [retailers.filter((r) => r.user_id === Number(params[0]))];
    }
    if (/^SELECT \* FROM discount_listings WHERE id = \?/i.test(s)) {
      return [discounts.filter((d) => d.id === Number(params[0]))];
    }
    if (/^SELECT id FROM ngos WHERE user_id = \?/i.test(s)) {
      return [ngos.filter((n) => n.user_id === Number(params[0]))];
    }
    return [[]];
  }

  return {
    users,
    execute,
    query: execute,
    async getConnection() {
      return {
        execute,
        query: execute,
        beginTransaction: async () => {},
        commit: async () => {},
        rollback: async () => {},
        release: () => {},
      };
    },
    seedUser: (u) => users.push(u),
  };
}

describe('FreshFlow Complete Security Audit Tests', () => {
  let pool;
  let tokens = {};

  before(async () => {
    pool = createSecurityMockPool();
    const hash = await bcrypt.hash('FreshFlow@123', 6);
    const seed = [
      { id: 1, full_name: 'Admin', email: 'a@ff.in', password_hash: hash, role: 'admin', is_active: 1 },
      { id: 2, full_name: 'Sup1', email: 's1@ff.in', password_hash: hash, role: 'supplier', is_active: 1 },
      { id: 8, full_name: 'Sup2', email: 's2@ff.in', password_hash: hash, role: 'supplier', is_active: 1 },
      { id: 3, full_name: 'Wh1', email: 'w1@ff.in', password_hash: hash, role: 'warehouse_manager', is_active: 1 },
      { id: 4, full_name: 'Ngo1', email: 'n1@ff.in', password_hash: hash, role: 'ngo', is_active: 1 },
      { id: 5, full_name: 'Tr1', email: 't1@ff.in', password_hash: hash, role: 'transporter', is_active: 1 },
      { id: 6, full_name: 'Ret1', email: 'r1@ff.in', password_hash: hash, role: 'retailer', is_active: 1 },
    ];
    seed.forEach((u) => pool.seedUser(u));
    db.setPool(pool);

    for (const u of seed) {
      const token = jwt.sign({ sub: u.id, role: u.role, typ: 'access' }, process.env.JWT_SECRET, { expiresIn: '1h' });
      tokens[u.email] = token;
    }
  });

  it('returns exact 401 JSON when calling private APIs without a token', async () => {
    const privateEndpoints = [
      '/api/products',
      '/api/warehouse/stock',
      '/api/temperature-logs',
      '/api/spoilage-predictions',
      '/api/reports/daily-stock',
      '/api/admin/users',
      '/api/donations',
    ];
    for (const ep of privateEndpoints) {
      const res = await request(app).get(ep);
      assert.equal(res.status, 401, `${ep} should require auth`);
      assert.equal(res.body.success, false);
      assert.equal(res.body.message, 'Authentication required');
    }
  });

  it('rejects invalid token and refresh token used as access token', async () => {
    const bad = await request(app).get('/api/products').set('Authorization', 'Bearer not.a.valid.jwt');
    assert.equal(bad.status, 401);
    assert.equal(bad.body.message, 'Authentication required');

    const refresh = jwt.sign({ sub: 1, typ: 'refresh' }, process.env.JWT_SECRET, { expiresIn: '7d' });
    const misused = await request(app).get('/api/products').set('Authorization', `Bearer ${refresh}`);
    assert.equal(misused.status, 401);
  });

  it('issues minimal JWT payload (no email/password) and supports refresh tokens', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: 'a@ff.in', password: 'FreshFlow@123' });
    assert.equal(login.status, 200);
    assert.equal(login.body.data.user.password_hash, undefined);
    assert.ok(login.body.data.token);
    assert.ok(login.body.data.refreshToken);

    const decoded = jwt.decode(login.body.data.token);
    assert.equal(decoded.sub, 1);
    assert.equal(decoded.email, undefined);
    assert.equal(decoded.password_hash, undefined);

    const refreshed = await request(app).post('/api/auth/refresh').send({ refreshToken: login.body.data.refreshToken });
    assert.equal(refreshed.status, 200);
    assert.ok(refreshed.body.data.token);
  });

  it('blocks Supplier from Admin and NGO from Warehouse Stock with exact 403 JSON', async () => {
    const supAdmin = await request(app).get('/api/admin/users').set('Authorization', `Bearer ${tokens['s1@ff.in']}`);
    assert.equal(supAdmin.status, 403);
    assert.equal(supAdmin.body.message, 'You are not authorized to access this resource');

    const ngoWh = await request(app).get('/api/warehouse/stock').set('Authorization', `Bearer ${tokens['n1@ff.in']}`);
    assert.equal(ngoWh.status, 403);
    assert.equal(ngoWh.body.message, 'You are not authorized to access this resource');
  });

  it('prevents IDOR when users tamper with another user resource ID', async () => {
    // Supplier 1 trying to read Supplier 2's batch
    assert.equal(
      (await request(app).get('/api/batches/2').set('Authorization', `Bearer ${tokens['s1@ff.in']}`)).status,
      403
    );
    // Warehouse Manager 1 trying to read Warehouse 2
    assert.equal(
      (await request(app).get('/api/warehouses/2').set('Authorization', `Bearer ${tokens['w1@ff.in']}`)).status,
      403
    );
    // Transporter 1 trying to update Transporter 2's order
    assert.equal(
      (await request(app).patch('/api/transport-orders/11/status').set('Authorization', `Bearer ${tokens['t1@ff.in']}`).send({ status: 'delivered' })).status,
      403
    );
    // NGO 1 trying to confirm NGO 2's donation request
    assert.equal(
      (await request(app).patch('/api/donations/21/status').set('Authorization', `Bearer ${tokens['n1@ff.in']}`).send({ status: 'distributed' })).status,
      403
    );
    // Retailer 1 trying to sell from Retailer 2's discount listing
    assert.equal(
      (await request(app).post('/api/discounts/31/sell').set('Authorization', `Bearer ${tokens['r1@ff.in']}`).send({ sold_qty: 5 })).status,
      403
    );
  });

  it('enforces login brute-force rate limiting (429)', async () => {
    let hit429 = false;
    for (let i = 0; i < 15; i++) {
      const res = await request(app).post('/api/auth/login').send({ email: 'a@ff.in', password: 'wrong' });
      if (res.status === 429) {
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true, 'expected login rate limiter to return HTTP 429');
  });
});
