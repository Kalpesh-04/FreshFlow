const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_freshflow';

const db = require('../../src/config/db');
const app = require('../../src/app');

/**
 * Lightweight mock pool for deterministic integration tests
 * that do not require a live MySQL instance to be running in CI.
 */
function createMockPool() {
  const users = [];
  const products = [{ id: 1, name: 'Fresh Strawberries', category: 'berry', min_temp_c: 0, max_temp_c: 4, base_price_per_unit: 300 }];
  const warehouses = [{ id: 1, name: 'North Cold Hub', code: 'WH-N1', location: 'Yelahanka', city: 'Bengaluru', target_temp_c: 4, current_temp_c: 4 }];
  const batches = [
    {
      id: 1,
      batch_code: 'FF-TEST-001',
      product_id: 1,
      supplier_id: 2,
      warehouse_id: 1,
      quantity_kg: 200,
      remaining_qty_kg: 180,
      harvest_date: '2026-12-16',
      expiry_date: '2026-12-30',
      required_min_temp_c: 0,
      required_max_temp_c: 4,
      current_temp_c: 8.5,
      warehouse_status: 'accepted',
      batch_status: 'in_storage',
      risk_score: 86,
      risk_level: 'high_risk',
      recommended_action: 'ngo_donation',
      donated_qty_kg: 0,
      wasted_qty_kg: 0,
      sold_qty_kg: 0,
    },
  ];
  const ngos = [{ id: 1, user_id: 4, organization_name: 'HopeMeals Foundation', city: 'Bengaluru' }];
  const tempLogs = [];
  const donations = [];
  const notifications = [];
  const auditLogs = [];
  let seq = 10;

  async function execute(sql, params = []) {
    const s = sql.replace(/\s+/g, ' ').trim();

    if (/^SELECT 1 AS ok/i.test(s)) return [[{ ok: 1 }]];

    // Auth / users lookups
    if (/^SELECT \* FROM users WHERE email = \?/i.test(s)) {
      return [users.filter((u) => u.email === params[0])];
    }
    if (/^SELECT id, full_name, email, role/i.test(s) && /WHERE id = \?/i.test(s)) {
      return [users.filter((u) => u.id === Number(params[0]))];
    }
    if (/^SELECT id, full_name, email, role/i.test(s) && /FROM users/i.test(s)) {
      return [users.map(({ password_hash: _, ...rest }) => rest)];
    }
    if (/^SELECT id FROM users WHERE email = \?/i.test(s)) {
      return [users.filter((u) => u.email === params[0]).map((u) => ({ id: u.id }))];
    }
    if (/^UPDATE users SET last_login_at/i.test(s)) return [{ affectedRows: 1 }];

    // Audit & notifications inserts
    if (/^INSERT INTO audit_logs/i.test(s)) {
      auditLogs.push({ id: ++seq, params });
      return [{ insertId: seq }];
    }
    if (/^INSERT INTO notifications/i.test(s)) {
      notifications.push({ id: ++seq, target_role: params[1], type: params[2], severity: params[3], title: params[4], message: params[5], is_read: 0 });
      return [{ insertId: seq }];
    }
    if (/^SELECT \* FROM notifications/i.test(s)) return [notifications];

    // Products
    if (/^SELECT id, name(, is_frozen)? FROM products WHERE id = \?/i.test(s)) {
      return [products.filter((p) => p.id === Number(params[0]))];
    }

    // Batches
    if (/^INSERT INTO product_batches/i.test(s)) {
      const id = ++seq;
      batches.push({
        id,
        batch_code: params[0],
        product_id: params[1],
        supplier_id: params[2],
        warehouse_id: params[3],
        quantity_kg: params[4],
        remaining_qty_kg: params[5],
        harvest_date: params[6],
        expiry_date: params[7],
        required_min_temp_c: params[8],
        required_max_temp_c: params[9],
        current_temp_c: params[10],
        risk_score: 0,
        risk_level: 'safe',
        recommended_action: 'normal_sale',
        batch_status: 'harvested',
      });
      return [{ insertId: id }];
    }
    if (/FROM product_batches b/i.test(s) && /WHERE b\.id = \?/i.test(s)) {
      const b = batches.find((x) => x.id === Number(params[0]));
      return [b ? [{ ...b, product_name: 'Fresh Strawberries', warehouse_location: 'Yelahanka' }] : []];
    }
    if (/^SELECT b\.\*, p\.name AS product_name, p\.category AS product_category/i.test(s)) {
      const b = batches.find((x) => x.id === Number(params[0]));
      return [b ? [{ ...b, product_name: 'Fresh Strawberries', product_category: 'berry' }] : []];
    }
    if (/^SELECT COALESCE\(MAX\(ABS\(deviation_c\)\)/i.test(s)) {
      const matching = tempLogs.filter((l) => l.batch_id === Number(params[0]));
      const maxDev = matching.reduce((m, l) => Math.max(m, Math.abs(l.deviation_c)), 0);
      const vCount = matching.filter((l) => l.is_violation).length;
      return [[{ max_deviation: maxDev, violation_count: vCount }]];
    }
    if (/^SELECT COALESCE\(MAX\(delay_hours\)/i.test(s)) return [[{ max_delay: 0 }]];
    if (/^INSERT INTO spoilage_predictions/i.test(s)) return [{ insertId: ++seq }];
    if (/^UPDATE product_batches SET risk_score = \?/i.test(s)) {
      const b = batches.find((x) => x.id === Number(params[3]));
      if (b) {
        b.risk_score = params[0];
        b.risk_level = params[1];
        b.recommended_action = params[2];
      }
      return [{ affectedRows: 1 }];
    }
    if (/^UPDATE product_batches SET current_temp_c = \?/i.test(s)) {
      const b = batches.find((x) => x.id === Number(params[1]));
      if (b) b.current_temp_c = params[0];
      return [{ affectedRows: 1 }];
    }
    if (/^UPDATE warehouses SET current_temp_c = \?/i.test(s)) return [{ affectedRows: 1 }];

    // Temperature logs
    if (/^INSERT INTO temperature_logs/i.test(s)) {
      const id = ++seq;
      const row = {
        id,
        batch_id: params[0],
        warehouse_id: params[1],
        source: params[2],
        temperature_c: params[3],
        humidity_percent: params[4],
        safe_min_c: params[5],
        safe_max_c: params[6],
        is_violation: params[7],
        deviation_c: params[8],
      };
      tempLogs.push(row);
      return [{ insertId: id }];
    }
    if (/^SELECT \* FROM temperature_logs WHERE id = \?/i.test(s)) {
      return [tempLogs.filter((l) => l.id === Number(params[0]))];
    }

    // NGOs & Donations
    if (/^SELECT id, organization_name FROM ngos WHERE user_id = \?/i.test(s)) {
      return [ngos.filter((n) => n.user_id === Number(params[0]))];
    }
    if (/^INSERT INTO donation_requests/i.test(s)) {
      const id = ++seq;
      const row = { id, request_code: params[0], batch_id: params[1], ngo_id: params[2], requested_qty_kg: params[3], status: 'pending' };
      donations.push(row);
      return [{ insertId: id }];
    }
    if (/^SELECT \* FROM donation_requests WHERE id = \?/i.test(s)) {
      return [donations.filter((d) => d.id === Number(params[0]))];
    }

    if (/SELECT COALESCE\(SUM/i.test(s)) {
      return [[{ qty: 0 }]];
    }
    // Reports
    if (/FROM product_batches b/i.test(s) && /ORDER BY/i.test(s)) {
      return [
        batches.map((b) => ({
          batch_code: b.batch_code,
          product_name: 'Fresh Strawberries',
          category: 'berry',
          warehouse_name: 'North Cold Hub',
          quantity_kg: b.quantity_kg,
          remaining_qty_kg: b.remaining_qty_kg,
          current_temp_c: b.current_temp_c,
          risk_score: b.risk_score,
          risk_level: b.risk_level,
          batch_status: b.batch_status,
          expiry_date: b.expiry_date,
        })),
      ];
    }

    return [[]];
  }

  return {
    users,
    tempLogs,
    notifications,
    donations,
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
    seedUser(u) {
      users.push(u);
    },
  };
}

describe('FreshFlow REST API Integration Tests', () => {
  const jwt = require('jsonwebtoken');
  let pool;
  let adminToken;
  let supplierToken;
  let warehouseToken;
  let transporterToken;
  let retailerToken;
  let ngoToken;

  before(async () => {
    pool = createMockPool();
    const hash = await bcrypt.hash('FreshFlow@123', 6);
    pool.seedUser({ id: 1, full_name: 'Admin User', email: 'admin@freshflow.in', password_hash: hash, role: 'admin', is_active: 1 });
    pool.seedUser({ id: 2, full_name: 'Supplier One', email: 'supplier1@freshflow.in', password_hash: hash, role: 'supplier', is_active: 1 });
    pool.seedUser({ id: 3, full_name: 'Warehouse Mgr', email: 'warehouse1@freshflow.in', password_hash: hash, role: 'warehouse_manager', is_active: 1 });
    pool.seedUser({ id: 4, full_name: 'NGO Rep', email: 'ngo1@freshflow.in', password_hash: hash, role: 'ngo', is_active: 1 });
    pool.seedUser({ id: 5, full_name: 'Transporter One', email: 'transporter1@freshflow.in', password_hash: hash, role: 'transporter', is_active: 1 });
    pool.seedUser({ id: 6, full_name: 'Retailer One', email: 'retailer1@freshflow.in', password_hash: hash, role: 'retailer', is_active: 1 });
    db.setPool(pool);

    const loginAs = async (email) => {
      const res = await request(app).post('/api/auth/login').send({ email, password: 'FreshFlow@123' });
      assert.equal(res.status, 200);
      return res.body.data.token;
    };

    adminToken = await loginAs('admin@freshflow.in');
    supplierToken = await loginAs('supplier1@freshflow.in');
    warehouseToken = await loginAs('warehouse1@freshflow.in');
    transporterToken = await loginAs('transporter1@freshflow.in');
    retailerToken = await loginAs('retailer1@freshflow.in');
    ngoToken = await loginAs('ngo1@freshflow.in');
  });

  it('rejects invalid login credentials with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'admin@freshflow.in', password: 'wrongpassword' });
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it('rejects unauthenticated requests to protected routes with 401', async () => {
    const res = await request(app).get('/api/users');
    assert.equal(res.status, 401);
  });

  it('enforces role-based access control (RBAC) on admin user listing', async () => {
    const denied = await request(app).get('/api/users').set('Authorization', `Bearer ${supplierToken}`);
    assert.equal(denied.status, 403);

    const allowed = await request(app).get('/api/users').set('Authorization', `Bearer ${adminToken}`);
    assert.equal(allowed.status, 200);
    assert.ok(Array.isArray(allowed.body.data));
  });

  it('validates product batch creation (expiry before harvest & non-positive qty)', async () => {
    const badDate = await request(app)
      .post('/api/batches')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({
        product_id: 1,
        quantity_kg: 100,
        harvest_date: '2026-12-20',
        expiry_date: '2026-12-10',
        required_min_temp_c: 0,
        required_max_temp_c: 4,
      });
    assert.equal(badDate.status, 400);

    const badQty = await request(app)
      .post('/api/batches')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({
        product_id: 1,
        quantity_kg: -5,
        harvest_date: '2026-12-10',
        expiry_date: '2026-12-20',
        required_min_temp_c: 0,
        required_max_temp_c: 4,
      });
    assert.equal(badQty.status, 400);

    const valid = await request(app)
      .post('/api/batches')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({
        product_id: 1,
        quantity_kg: 120,
        harvest_date: '2026-12-18',
        expiry_date: '2026-12-28',
        required_min_temp_c: 0,
        required_max_temp_c: 4,
      });
    assert.equal(valid.status, 201);
    assert.equal(valid.body.success, true);
  });

  it('logs out-of-range temperature and triggers a temperature_alert notification', async () => {
    const beforeAlerts = pool.notifications.filter((n) => n.type === 'temperature_alert').length;
    const res = await request(app)
      .post('/api/temperature-logs')
      .set('Authorization', `Bearer ${warehouseToken}`)
      .send({ batch_id: 1, temperature_c: 10.5, humidity_percent: 82 });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.is_violation, true);
    assert.equal(res.body.data.deviation_c, 6.5);
    const afterAlerts = pool.notifications.filter((n) => n.type === 'temperature_alert').length;
    assert.ok(afterAlerts > beforeAlerts, 'expected temperature alert notification to be created');
  });

  it('allows NGO to request donation and rejects exceeding available stock', async () => {
    const overQty = await request(app)
      .post('/api/donations')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ batch_id: 1, requested_qty_kg: 9999 });
    assert.equal(overQty.status, 400);

    const ok = await request(app)
      .post('/api/donations')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ batch_id: 1, requested_qty_kg: 50, notes: 'Morning pickup' });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.data.status, 'pending');
  });

  it('generates JSON and CSV reports and rejects unknown report types', async () => {
    const jsonRes = await request(app)
      .get('/api/reports/daily-stock')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(jsonRes.status, 200);
    assert.equal(jsonRes.body.data.title, 'Daily Stock Report');
    assert.ok(Array.isArray(jsonRes.body.data.rows));

    const csvRes = await request(app)
      .get('/api/reports/daily-stock?format=csv')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers['content-type'], /text\/csv/);
    assert.ok(csvRes.text.includes('batch_code'));

    const invalidRes = await request(app)
      .get('/api/reports/unknown-report')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(invalidRes.status, 400);
  });

  it('rejects expired JWT tokens with 401 and TOKEN_EXPIRED code', async () => {
    const expiredToken = jwt.sign(
      { id: 1, email: 'admin@freshflow.in', role: 'admin' },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const res = await request(app)
      .get('/api/dashboard/admin')
      .set('Authorization', `Bearer ${expiredToken}`);
    assert.equal(res.status, 401);
    assert.equal(res.body.code, 'TOKEN_EXPIRED');
    assert.equal(res.body.message, 'Your session has expired. Please login again.');
  });

  it('enforces strict role isolation on all 6 role dashboards', async () => {
    const roleDashboards = [
      { path: '/api/dashboard/admin', token: adminToken, role: 'admin' },
      { path: '/api/dashboard/supplier', token: supplierToken, role: 'supplier' },
      { path: '/api/dashboard/warehouse', token: warehouseToken, role: 'warehouse_manager' },
      { path: '/api/dashboard/transporter', token: transporterToken, role: 'transporter' },
      { path: '/api/dashboard/retailer', token: retailerToken, role: 'retailer' },
      { path: '/api/dashboard/ngo', token: ngoToken, role: 'ngo' },
    ];

    for (const target of roleDashboards) {
      // Unauthenticated must be 401
      const unauth = await request(app).get(target.path);
      assert.equal(unauth.status, 401, `${target.path} should reject unauthenticated`);

      // Own role must be 200
      const own = await request(app).get(target.path).set('Authorization', `Bearer ${target.token}`);
      assert.equal(own.status, 200, `${target.path} should allow ${target.role}`);

      // Every other role must be 403
      for (const other of roleDashboards) {
        if (other.role === target.role) continue;
        const denied = await request(app).get(target.path).set('Authorization', `Bearer ${other.token}`);
        assert.equal(denied.status, 403, `${target.path} must deny ${other.role}`);
      }
    }
  });

  it('blocks unauthorized roles from private module APIs', async () => {
    assert.equal((await request(app).get('/api/contact').set('Authorization', `Bearer ${ngoToken}`)).status, 403);
    assert.equal((await request(app).get('/api/discounts/sales').set('Authorization', `Bearer ${supplierToken}`)).status, 403);
    assert.equal((await request(app).get('/api/donations').set('Authorization', `Bearer ${retailerToken}`)).status, 403);
    assert.equal((await request(app).get('/api/temperature-logs').set('Authorization', `Bearer ${ngoToken}`)).status, 403);
    assert.equal((await request(app).get('/api/reports/daily-stock').set('Authorization', `Bearer ${transporterToken}`)).status, 403);
  });
});
