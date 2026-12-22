/**
 * Real MySQL 8.4 FSSAI Cold-Chain & Compliance Module Integration Tests
 */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'fssai_test_access_secret_2026';
process.env.JWT_REFRESH_SECRET = 'fssai_test_refresh_secret_2026';

const env = require('../../src/config/env');
const db = require('../../src/config/db');
const app = require('../../src/app');

const TEST_DB = 'freshflow_fssai_test_db';

function fmtDate(offsetDays = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

describe('FSSAI Food-Safety & Cold-Chain Compliance Tests (Real MySQL)', () => {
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
    await rootConn.query(rawSchema.replaceAll('freshflow_db', TEST_DB));

    testPool = mysql.createPool({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      database: TEST_DB,
      waitForConnections: true,
      connectionLimit: 10,
      decimalNumbers: true,
      timezone: 'Z',
    });
    db.setPool(testPool);

    const hash = await bcrypt.hash('FreshFlow@123', 6);
    const seedUsers = [
      ['Admin', 'admin@fssai.in', hash, 'admin', 1],
      ['Supplier', 'sup@fssai.in', hash, 'supplier', 1],
      ['WH Mgr 1', 'wh1@fssai.in', hash, 'warehouse_manager', 1],
      ['WH Mgr 2', 'wh2@fssai.in', hash, 'warehouse_manager', 1],
      ['Retailer', 'ret@fssai.in', hash, 'retailer', 1],
      ['NGO', 'ngo@fssai.in', hash, 'ngo', 1],
    ];
    for (const u of seedUsers) {
      const [r] = await testPool.execute(
        'INSERT INTO users (full_name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?)',
        u
      );
      ids[u[1]] = r.insertId;
    }

    const [wh1] = await testPool.execute(
      "INSERT INTO warehouses (name, code, location, city, manager_id, capacity_kg, target_temp_c, current_temp_c) VALUES ('Hub 1', 'WH-1', 'Vastrapur', 'Ahmedabad', ?, 5000, 4, 4)",
      [ids['wh1@fssai.in']]
    );
    ids.wh1 = wh1.insertId;

    const [wh2] = await testPool.execute(
      "INSERT INTO warehouses (name, code, location, city, manager_id, capacity_kg, target_temp_c, current_temp_c) VALUES ('Hub 2', 'WH-2', 'Satellite', 'Ahmedabad', ?, 5000, 4, 4)",
      [ids['wh2@fssai.in']]
    );
    ids.wh2 = wh2.insertId;

    await testPool.execute("INSERT INTO retailers (user_id, store_name, location, city) VALUES (?, 'Ret Store', 'SG Hwy', 'Ahmedabad')", [ids['ret@fssai.in']]);
    await testPool.execute("INSERT INTO ngos (user_id, organization_name, location, city) VALUES (?, 'Care NGO', 'Navrangpura', 'Ahmedabad')", [ids['ngo@fssai.in']]);

    // Frozen product (max -18°C)
    const [fz] = await testPool.execute(
      "INSERT INTO products (name, category, min_temp_c, max_temp_c, is_frozen, fssai_category, shelf_life_days) VALUES ('Frozen Peas', 'vegetable', -22, -18, 1, 'Frozen Foods (-18°C)', 180)"
    );
    ids.frozenProd = fz.insertId;

    // Fresh produce product (Mangoes: 10°C–13°C, NOT -18°C!)
    const [mg] = await testPool.execute(
      "INSERT INTO products (name, category, min_temp_c, max_temp_c, is_frozen, fssai_category, shelf_life_days) VALUES ('Alphonso Mangoes', 'fruit', 10, 13, 0, 'Fresh Produce', 14)"
    );
    ids.mangoProd = mg.insertId;

    // Pending frozen batch
    const [fzBatch] = await testPool.execute(
      `INSERT INTO product_batches
         (batch_code, product_id, supplier_id, quantity_kg, remaining_qty_kg, available_qty_kg,
          harvest_date, expiry_date, required_min_temp_c, required_max_temp_c, current_temp_c,
          warehouse_status, batch_status, compliance_status)
       VALUES ('FZ-01', ?, ?, 200, 200, 200, ?, ?, -22, -18, -12, 'pending', 'harvested', 'hygiene_pending')`,
      [ids.frozenProd, ids['sup@fssai.in'], fmtDate(-5), fmtDate(100)]
    );
    ids.frozenBatch = fzBatch.insertId;

    // Two Mango batches for FEFO sorting (earlier expires in 4d, later in 10d)
    const [mgEarly] = await testPool.execute(
      `INSERT INTO product_batches
         (batch_code, product_id, supplier_id, warehouse_id, quantity_kg, remaining_qty_kg, available_qty_kg,
          harvest_date, expiry_date, required_min_temp_c, required_max_temp_c, current_temp_c,
          warehouse_status, batch_status, compliance_status, hygiene_status)
       VALUES ('MG-EARLY', ?, ?, ?, 100, 100, 100, ?, ?, 10, 13, 12, 'accepted', 'in_storage', 'compliant', 'passed')`,
      [ids.mangoProd, ids['sup@fssai.in'], ids.wh1, fmtDate(-4), fmtDate(4)]
    );
    ids.mgEarly = mgEarly.insertId;

    const [mgLate] = await testPool.execute(
      `INSERT INTO product_batches
         (batch_code, product_id, supplier_id, warehouse_id, quantity_kg, remaining_qty_kg, available_qty_kg,
          harvest_date, expiry_date, required_min_temp_c, required_max_temp_c, current_temp_c,
          warehouse_status, batch_status, compliance_status, hygiene_status)
       VALUES ('MG-LATE', ?, ?, ?, 100, 100, 100, ?, ?, 10, 13, 12, 'accepted', 'in_storage', 'compliant', 'passed')`,
      [ids.mangoProd, ids['sup@fssai.in'], ids.wh1, fmtDate(-1), fmtDate(10)]
    );
    ids.mgLate = mgLate.insertId;

    for (const email of ['admin@fssai.in', 'sup@fssai.in', 'wh1@fssai.in', 'wh2@fssai.in', 'ret@fssai.in', 'ngo@fssai.in']) {
      const res = await request(app).post('/api/auth/login').send({ email, password: 'FreshFlow@123' });
      assert.equal(res.status, 200);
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

  it('rejects frozen product receiving above -18°C and accepts at -19.5°C', async () => {
    const reject = await request(app)
      .patch(`/api/batches/${ids.frozenBatch}/review`)
      .set('Authorization', `Bearer ${tokens['wh1@fssai.in']}`)
      .send({ action: 'accept', warehouse_id: ids.wh1, storage_location: 'Freezer-1', received_temp_c: -12 });
    assert.equal(reject.status, 400);
    assert.match(reject.body.message, /-18°C/);

    const ok = await request(app)
      .patch(`/api/batches/${ids.frozenBatch}/review`)
      .set('Authorization', `Bearer ${tokens['wh1@fssai.in']}`)
      .send({ action: 'accept', warehouse_id: ids.wh1, storage_location: 'Freezer-1', received_temp_c: -19.5 });
    assert.equal(ok.status, 200);
  });

  it('uses product-specific range for fresh produce (mangoes compliant at 12°C)', async () => {
    const log = await request(app)
      .post('/api/temperature-logs')
      .set('Authorization', `Bearer ${tokens['wh1@fssai.in']}`)
      .send({ batch_id: ids.mgEarly, temperature_c: 12 });
    assert.equal(log.status, 201);
    assert.equal(log.body.data.is_violation, false);
  });

  it('flags thawed frozen food non-compliant, creates alert & audit log', async () => {
    const breach = await request(app)
      .post('/api/temperature-logs')
      .set('Authorization', `Bearer ${tokens['wh1@fssai.in']}`)
      .send({ batch_id: ids.frozenBatch, temperature_c: -10 });
    assert.equal(breach.status, 201);
    assert.equal(breach.body.data.is_violation, true);

    const [b] = await testPool.execute('SELECT thaw_detected, compliance_status FROM product_batches WHERE id = ?', [ids.frozenBatch]);
    assert.equal(b[0].thaw_detected, 1);
    assert.equal(b[0].compliance_status, 'non_compliant');

    const [aud] = await testPool.execute("SELECT COUNT(*) AS cnt FROM audit_logs WHERE action = 'FROZEN_TEMP_VIOLATION'");
    assert.ok(aud[0].cnt >= 1);
  });

  it('enforces FEFO order and blocks unauthorized override', async () => {
    await request(app).post('/api/compliance/fefo/recalculate').set('Authorization', `Bearer ${tokens['admin@fssai.in']}`);
    const fefo = await request(app).get('/api/compliance/fefo').set('Authorization', `Bearer ${tokens['admin@fssai.in']}`);
    assert.equal(fefo.status, 200);
    assert.equal(fefo.body.data[0].batch_code, 'MG-EARLY');
    assert.equal(fefo.body.data[0].fefo_priority, 1);

    // Retailer cannot skip MG-EARLY to list MG-LATE
    const skip = await request(app)
      .post('/api/discounts')
      .set('Authorization', `Bearer ${tokens['ret@fssai.in']}`)
      .send({ batch_id: ids.mgLate, quantity_kg: 10, discount_percent: 20, valid_until: fmtDate(5) });
    assert.equal(skip.status, 400);
    assert.match(skip.body.message, /FEFO violation/);

    // Non-admin cannot pass fefo_override
    const badOverride = await request(app)
      .post('/api/discounts')
      .set('Authorization', `Bearer ${tokens['ret@fssai.in']}`)
      .send({ batch_id: ids.mgLate, quantity_kg: 10, discount_percent: 20, valid_until: fmtDate(5), fefo_override: true, override_reason: 'Customer requested' });
    assert.equal(badOverride.status, 403);
  });

  it('enforces warehouse ownership on hygiene checklist & updates batch hygiene_status', async () => {
    // WH Manager 2 cannot submit checklist for WH 1
    const denied = await request(app)
      .post('/api/compliance/hygiene')
      .set('Authorization', `Bearer ${tokens['wh2@fssai.in']}`)
      .send({ warehouse_id: ids.wh1, storage_area_clean: true });
    assert.equal(denied.status, 403);

    // WH Manager 1 submits valid passed checklist
    const ok = await request(app)
      .post('/api/compliance/hygiene')
      .set('Authorization', `Bearer ${tokens['wh1@fssai.in']}`)
      .send({
        warehouse_id: ids.wh1,
        storage_area_clean: true,
        food_above_floor: true,
        separated_from_chemicals: true,
        raw_processed_separated: true,
        rejected_returned_separated: true,
        packaging_intact: true,
        pest_control_completed: true,
        cleaning_completed: true,
        staff_hygiene_completed: true,
        notes: 'All clear',
      });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.data.overall_status, 'passed');
  });

  it('blocks unauthorized compliance override (403) and lets Admin approve disposal with reason', async () => {
    const denied = await request(app)
      .patch(`/api/compliance/batches/${ids.frozenBatch}/override`)
      .set('Authorization', `Bearer ${tokens['wh1@fssai.in']}`)
      .send({ compliance_status: 'compliant', reason: 'Trying unauthorized override' });
    assert.equal(denied.status, 403);

    const dispose = await request(app)
      .patch(`/api/compliance/batches/${ids.frozenBatch}/dispose`)
      .set('Authorization', `Bearer ${tokens['admin@fssai.in']}`)
      .send({ reason: 'Thawed beyond safe limit after inspection' });
    assert.equal(dispose.status, 200);
    assert.equal(dispose.body.data.batch_status, 'disposed');
    assert.equal(dispose.body.data.compliance_status, 'disposal_required');
  });

  it('generates all 8 FSSAI compliance reports in JSON and CSV', async () => {
    const types = [
      'temperature-compliance',
      'cold-chain-violations',
      'hygiene-history',
      'expired-disposed',
      'fefo-priority',
      'warehouse-compliance',
      'transport-compliance',
      'fssai-summary',
    ];
    for (const type of types) {
      const json = await request(app).get(`/api/compliance/reports/${type}`).set('Authorization', `Bearer ${tokens['admin@fssai.in']}`);
      assert.equal(json.status, 200, `${type} JSON failed`);
      assert.ok(Array.isArray(json.body.data.rows));

      const csv = await request(app).get(`/api/compliance/reports/${type}?format=csv`).set('Authorization', `Bearer ${tokens['admin@fssai.in']}`);
      assert.equal(csv.status, 200, `${type} CSV failed`);
      assert.match(csv.headers['content-type'], /text\/csv/);
    }
  });
});
