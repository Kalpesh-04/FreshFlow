/**
 * Real MySQL 8.4 InnoDB Integration & Concurrency Tests
 * Runs against isolated `freshflow_test_db` loaded from `database/schema.sql`,
 * then drops `freshflow_test_db` cleanly in `after()`.
 */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'mysql_test_access_secret_2026';
process.env.JWT_REFRESH_SECRET = 'mysql_test_refresh_secret_2026';

const env = require('../../src/config/env');
const db = require('../../src/config/db');
const app = require('../../src/app');
const { calculateSpoilageRisk } = require('../../src/services/spoilageService');

const TEST_DB = 'freshflow_test_db';

function fmtDate(offsetDays = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

describe('Real MySQL Business Logic, Concurrency & Transaction Tests', () => {
  let rootConn;
  let testPool;
  let tokens = {};
  let ids = {};

  before(async () => {
    rootConn = await mysql.createConnection({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      multipleStatements: true,
    });

    const rawSchema = fs.readFileSync(path.resolve(__dirname, '../../../database/schema.sql'), 'utf8');
    const testSchema = rawSchema.replaceAll('freshflow_db', TEST_DB);
    await rootConn.query(testSchema);

    testPool = mysql.createPool({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      database: TEST_DB,
      waitForConnections: true,
      connectionLimit: 12,
      decimalNumbers: true,
      timezone: 'Z',
    });
    db.setPool(testPool);

    const hash = await bcrypt.hash('FreshFlow@123', 6);
    const seedUsers = [
      ['Admin', 'admin@test.in', hash, 'admin', 1],
      ['Supplier', 'sup@test.in', hash, 'supplier', 1],
      ['Warehouse', 'wh@test.in', hash, 'warehouse_manager', 1],
      ['Retailer', 'ret@test.in', hash, 'retailer', 1],
      ['NGO1', 'ngo1@test.in', hash, 'ngo', 1],
    ];
    for (const u of seedUsers) {
      const [r] = await testPool.execute(
        'INSERT INTO users (full_name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?)',
        u
      );
      ids[u[1]] = r.insertId;
    }

    const [ret] = await testPool.execute(
      "INSERT INTO retailers (user_id, store_name, location, city) VALUES (?, 'Test Mart', 'Vastrapur', 'Ahmedabad')",
      [ids['ret@test.in']]
    );
    ids.retailer = ret.insertId;

    const [ngo] = await testPool.execute(
      "INSERT INTO ngos (user_id, organization_name, location, city) VALUES (?, 'Test NGO', 'Navrangpura', 'Ahmedabad')",
      [ids['ngo1@test.in']]
    );
    ids.ngo = ngo.insertId;

    const [wh] = await testPool.execute(
      "INSERT INTO warehouses (name, code, location, city, manager_id, capacity_kg, target_temp_c, current_temp_c) VALUES ('Test Hub', 'WH-T1', 'SG Hwy', 'Ahmedabad', ?, 5000, 4, 4)",
      [ids['wh@test.in']]
    );
    ids.warehouse = wh.insertId;

    const [prod] = await testPool.execute(
      "INSERT INTO products (name, category, min_temp_c, max_temp_c, base_price_per_unit) VALUES ('Test Strawberries', 'berry', 0, 4, 200)"
    );
    ids.product = prod.insertId;

    // 1. Expired batch (5 days ago)
    const [bExp] = await testPool.execute(
      `INSERT INTO product_batches
         (batch_code, product_id, supplier_id, warehouse_id, quantity_kg, remaining_qty_kg, available_qty_kg,
          harvest_date, expiry_date, required_min_temp_c, required_max_temp_c,
          warehouse_status, batch_status, risk_score, risk_level, recommended_action)
       VALUES ('TEST-EXP-01', ?, ?, ?, 100, 100, 100, ?, ?, 0, 4, 'accepted', 'in_storage', 100, 'high_risk', 'disposal')`,
      [ids.product, ids['sup@test.in'], ids.warehouse, fmtDate(-10), fmtDate(-5)]
    );
    ids.expiredBatch = bExp.insertId;

    // 2. Fresh near-expiry batch (expires in 3 days) — 100 kg
    const [bFresh] = await testPool.execute(
      `INSERT INTO product_batches
         (batch_code, product_id, supplier_id, warehouse_id, quantity_kg, remaining_qty_kg, available_qty_kg,
          harvest_date, expiry_date, required_min_temp_c, required_max_temp_c,
          warehouse_status, batch_status, risk_score, risk_level, recommended_action)
       VALUES ('TEST-OK-01', ?, ?, ?, 100, 100, 100, ?, ?, 0, 4, 'accepted', 'in_storage', 78, 'near_expiry', 'discount_sale')`,
      [ids.product, ids['sup@test.in'], ids.warehouse, fmtDate(-5), fmtDate(3)]
    );
    ids.freshBatch = bFresh.insertId;

    // 3. Dedicated concurrency test batch — 100 kg (earliest expiry so FEFO lets it list first)
    const [bConc] = await testPool.execute(
      `INSERT INTO product_batches
         (batch_code, product_id, supplier_id, warehouse_id, quantity_kg, remaining_qty_kg, available_qty_kg,
          harvest_date, expiry_date, required_min_temp_c, required_max_temp_c,
          warehouse_status, batch_status, risk_score, risk_level, recommended_action)
       VALUES ('TEST-CONC-01', ?, ?, ?, 100, 100, 100, ?, ?, 0, 4, 'accepted', 'in_storage', 75, 'near_expiry', 'discount_sale')`,
      [ids.product, ids['sup@test.in'], ids.warehouse, fmtDate(-3), fmtDate(2)]
    );
    ids.concBatch = bConc.insertId;

    for (const email of ['admin@test.in', 'sup@test.in', 'wh@test.in', 'ret@test.in', 'ngo1@test.in']) {
      const res = await request(app).post('/api/auth/login').send({ email, password: 'FreshFlow@123' });
      assert.equal(res.status, 200, `login failed for ${email}`);
      tokens[email] = res.body.data.token;
    }
  });

  after(async () => {
    if (testPool) await testPool.end();
    if (rootConn) {
      await rootConn.query(`DROP DATABASE IF EXISTS \`${TEST_DB}\``);
      await rootConn.end();
    }
  });

  it('blocks expired & disposal-marked batch with exact message', async () => {
    const avail = await request(app)
      .get('/api/donations/available')
      .set('Authorization', `Bearer ${tokens['ngo1@test.in']}`);
    assert.equal(avail.status, 200);
    assert.equal(avail.body.data.some((b) => b.id === ids.expiredBatch), false);

    const badDon = await request(app)
      .post('/api/donations')
      .set('Authorization', `Bearer ${tokens['ngo1@test.in']}`)
      .send({ batch_id: ids.expiredBatch, requested_qty_kg: 10 });
    assert.equal(badDon.status, 400);
    assert.equal(badDon.body.message, 'Expired or disposal-marked food cannot be sold or donated');

    const badDisc = await request(app)
      .post('/api/discounts')
      .set('Authorization', `Bearer ${tokens['ret@test.in']}`)
      .send({ batch_id: ids.expiredBatch, quantity_kg: 10, discount_percent: 50 });
    assert.equal(badDisc.status, 400);
    assert.equal(badDisc.body.message, 'Expired or disposal-marked food cannot be sold or donated');
  });

  it('blocks NGO from setting approved, scheduled, or distributed; enforces strict flow', async () => {
    const createRes = await request(app)
      .post('/api/donations')
      .set('Authorization', `Bearer ${tokens['ngo1@test.in']}`)
      .send({ batch_id: ids.freshBatch, requested_qty_kg: 40 });
    assert.equal(createRes.status, 201);
    const reqId = createRes.body.data.id;

    // NGO cannot approve, schedule, or distribute
    for (const forbidden of ['approved', 'scheduled', 'distributed']) {
      const r = await request(app)
        .patch(`/api/donations/${reqId}/status`)
        .set('Authorization', `Bearer ${tokens['ngo1@test.in']}`)
        .send({ status: forbidden });
      assert.equal(r.status, 403, `NGO must not set ${forbidden}`);
    }

    // Cannot skip pending -> distributed
    const skipStep = await request(app)
      .patch(`/api/donations/${reqId}/status`)
      .set('Authorization', `Bearer ${tokens['wh@test.in']}`)
      .send({ status: 'distributed' });
    assert.equal(skipStep.status, 400);

    // Valid flow by Warehouse Manager: pending -> approved -> scheduled -> distributed
    assert.equal(
      (await request(app).patch(`/api/donations/${reqId}/status`).set('Authorization', `Bearer ${tokens['wh@test.in']}`).send({ status: 'approved', approved_qty_kg: 40 })).status,
      200
    );
    assert.equal(
      (await request(app).patch(`/api/donations/${reqId}/status`).set('Authorization', `Bearer ${tokens['wh@test.in']}`).send({ status: 'scheduled' })).status,
      200
    );
    assert.equal(
      (await request(app).patch(`/api/donations/${reqId}/status`).set('Authorization', `Bearer ${tokens['wh@test.in']}`).send({ status: 'distributed', beneficiaries_count: 90 })).status,
      200
    );

    // Verify stock & audit fields persisted atomically
    const [bRows] = await testPool.execute('SELECT remaining_qty_kg, donated_qty_kg, reserved_qty_kg, available_qty_kg FROM product_batches WHERE id = ?', [ids.freshBatch]);
    assert.equal(Number(bRows[0].remaining_qty_kg), 60);
    assert.equal(Number(bRows[0].donated_qty_kg), 40);
    assert.equal(Number(bRows[0].reserved_qty_kg), 0);
    assert.equal(Number(bRows[0].available_qty_kg), 60);

    const [drRows] = await testPool.execute('SELECT approved_by, scheduled_by, distributed_by, status_history FROM donation_requests WHERE id = ?', [reqId]);
    assert.equal(drRows[0].approved_by, ids['wh@test.in']);
    assert.equal(drRows[0].scheduled_by, ids['wh@test.in']);
    assert.equal(drRows[0].distributed_by, ids['wh@test.in']);
    assert.ok(drRows[0].status_history);
  });

  it('prevents concurrent double-reservation across parallel donation requests with SELECT FOR UPDATE', async () => {
    // Two simultaneous 80 kg requests against 100 kg stock -> EXACTLY ONE must succeed!
    const [r1, r2] = await Promise.all([
      request(app).post('/api/donations').set('Authorization', `Bearer ${tokens['ngo1@test.in']}`).send({ batch_id: ids.concBatch, requested_qty_kg: 80 }),
      request(app).post('/api/donations').set('Authorization', `Bearer ${tokens['ngo1@test.in']}`).send({ batch_id: ids.concBatch, requested_qty_kg: 80 }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [201, 400], `expected one 201 and one 400, got ${statuses}`);

    const failed = r1.status === 400 ? r1 : r2;
    assert.equal(failed.body.message, 'Requested quantity exceeds available stock');

    // Verify batch reservation equals 80 kg, available equals 20 kg
    const [bRows] = await testPool.execute('SELECT reserved_qty_kg, available_qty_kg FROM product_batches WHERE id = ?', [ids.concBatch]);
    assert.equal(Number(bRows[0].reserved_qty_kg), 80);
    assert.equal(Number(bRows[0].available_qty_kg), 20);
  });

  it('prevents concurrent overselling on a discount listing with row locking', async () => {
    // List the remaining 20 kg on concBatch
    const disc = await request(app)
      .post('/api/discounts')
      .set('Authorization', `Bearer ${tokens['ret@test.in']}`)
      .send({ batch_id: ids.concBatch, quantity_kg: 20, discount_percent: 30, valid_until: fmtDate(3) });
    assert.equal(disc.status, 201);

    // Fire two parallel 15 kg sales against 20 kg listing -> EXACTLY ONE must succeed!
    const [s1, s2] = await Promise.all([
      request(app).post(`/api/discounts/${disc.body.data.id}/sell`).set('Authorization', `Bearer ${tokens['ret@test.in']}`).send({ sold_qty: 15 }),
      request(app).post(`/api/discounts/${disc.body.data.id}/sell`).set('Authorization', `Bearer ${tokens['ret@test.in']}`).send({ sold_qty: 15 }),
    ]);

    const statuses = [s1.status, s2.status].sort();
    assert.deepEqual(statuses, [200, 400], `expected one 200 and one 400, got ${statuses}`);

    // Verify exact sold quantity = 15 kg (not 30 kg!)
    const [lRows] = await testPool.execute('SELECT sold_quantity_kg FROM discount_listings WHERE id = ?', [disc.body.data.id]);
    assert.equal(Number(lRows[0].sold_quantity_kg), 15);
  });

  it('requires admin approval for restricted roles (warehouse_manager, ngo) and returns exact inactive login message', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({
        full_name: 'Pending Staff',
        email: 'pendingngo@test.in',
        password: 'Password@123',
        role: 'ngo',
      });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.data.pending_approval, true);
    assert.equal(reg.body.data.token, undefined);

    const blockedLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'pendingngo@test.in', password: 'Password@123' });
    assert.equal(blockedLogin.status, 403);
    assert.equal(blockedLogin.body.message, 'Your account is waiting for administrator approval');

    // Admin activates account
    assert.equal(
      (await request(app).put(`/api/users/${reg.body.data.user.id}`).set('Authorization', `Bearer ${tokens['admin@test.in']}`).send({ is_active: 1 })).status,
      200
    );

    const okLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'pendingngo@test.in', password: 'Password@123' });
    assert.equal(okLogin.status, 200);
    assert.ok(okLogin.body.data.token);
  });

  it('scores expired and same-day expiry produce as 100 / high_risk / disposal', () => {
    for (const offset of [-5, 0]) {
      const pred = calculateSpoilageRisk({
        harvestDate: fmtDate(-10),
        expiryDate: fmtDate(offset),
        requiredMinTemp: 0,
        requiredMaxTemp: 4,
        currentTemp: 2,
        maxObservedTempDeviation: 0,
        violationCount: 0,
        transportDelayHours: 0,
      });
      assert.equal(pred.total_risk_score, 100);
      assert.equal(pred.risk_level, 'high_risk');
      assert.equal(pred.recommended_action, 'disposal');
    }
  });
});
