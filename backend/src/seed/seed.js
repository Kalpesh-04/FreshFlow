/**
 * FreshFlow Idempotent Seed Script
 * Populates demo accounts for all 6 roles, warehouses, products, 12 product batches,
 * temperature logs, vehicles, transport orders, spoilage predictions, discount listings,
 * donation requests, notifications, and audit logs.
 *
 * Usage: npm run seed
 * Default password for all demo accounts: FreshFlow@123
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const env = require('../config/env');
const { calculateSpoilageRisk, getTemperatureDeviation } = require('../services/spoilageService');

function fmtDate(offsetDays = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function fmtDateTime(offsetHours = 0) {
  const d = new Date(Date.now() + offsetHours * 3600 * 1000);
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

async function seed() {
  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
  });

  console.log('Connected to MySQL. Loading schema.sql...');
  const schemaPath = path.resolve(__dirname, '../../../database/schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await conn.query(schemaSql);
  await conn.query(`USE \`${env.db.database}\``);

  const hash = await bcrypt.hash('FreshFlow@123', 10);

  // 1. Users (1 admin, 2 suppliers, 2 warehouse managers, 2 transporters, 2 retailers, 2 NGOs)
  const users = [
    ['Aarav Sharma', 'admin@freshflow.in', hash, 'admin', '+91-9876543210', 'FreshFlow HQ', 'MG Road, Bengaluru'],
    ['Ramesh Patel', 'supplier1@freshflow.in', hash, 'supplier', '+91-9811100001', 'GreenValley Farms', 'Kolar Agro Belt, Karnataka'],
    ['Meera Nair', 'supplier2@freshflow.in', hash, 'supplier', '+91-9811100002', 'Sunrise Orchards', 'Nashik Valley, Maharashtra'],
    ['Vikram Reddy', 'warehouse1@freshflow.in', hash, 'warehouse_manager', '+91-9822200001', 'FreshFlow Cold Hub North', 'Yelahanka, Bengaluru'],
    ['Priya Menon', 'warehouse2@freshflow.in', hash, 'warehouse_manager', '+91-9822200002', 'FreshFlow Cold Hub South', 'Electronic City, Bengaluru'],
    ['Suresh Kumar', 'transporter1@freshflow.in', hash, 'transporter', '+91-9833300001', 'ArcticMove Logistics', 'Peenya Industrial Area, Bengaluru'],
    ['Karan Verma', 'transporter2@freshflow.in', hash, 'transporter', '+91-9833300002', 'ChillExpress Fleet', 'Hosur Road, Bengaluru'],
    ['Ananya Iyer', 'retailer1@freshflow.in', hash, 'retailer', '+91-9844400001', 'FreshBasket Supermart', 'Indiranagar, Bengaluru'],
    ['Rohit Joshi', 'retailer2@freshflow.in', hash, 'retailer', '+91-9844400002', 'UrbanGreens Mart', 'Koramangala, Bengaluru'],
    ['Sneha Deshmukh', 'ngo1@freshflow.in', hash, 'ngo', '+91-9855500001', 'HopeMeals Foundation', 'Jayanagar, Bengaluru'],
    ['Deepak Rao', 'ngo2@freshflow.in', hash, 'ngo', '+91-9855500002', 'ZeroHunger Trust', 'Whitefield, Bengaluru'],
  ];

  const userIds = {};
  for (const u of users) {
    const [res] = await conn.execute(
      `INSERT INTO users (full_name, email, password_hash, role, phone, organization_name, address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      u
    );
    userIds[u[1]] = res.insertId;
  }

  // 2. Retailers & NGOs
  const [ret1] = await conn.execute(
    `INSERT INTO retailers (user_id, store_name, license_number, location, city, contact_phone, storage_capacity_kg)
     VALUES (?, 'FreshBasket Supermart', 'RET-KA-1042', '100 Feet Road, Indiranagar', 'Bengaluru', '+91-9844400001', 2500)`,
    [userIds['retailer1@freshflow.in']]
  );
  const [ret2] = await conn.execute(
    `INSERT INTO retailers (user_id, store_name, license_number, location, city, contact_phone, storage_capacity_kg)
     VALUES (?, 'UrbanGreens Mart', 'RET-KA-2088', '80 Feet Road, Koramangala', 'Bengaluru', '+91-9844400002', 1800)`,
    [userIds['retailer2@freshflow.in']]
  );

  const [ngo1] = await conn.execute(
    `INSERT INTO ngos (user_id, organization_name, registration_number, location, city, contact_phone, daily_capacity_kg, verified)
     VALUES (?, 'HopeMeals Foundation', 'NGO-BLR-7721', '4th Block, Jayanagar', 'Bengaluru', '+91-9855500001', 800, 1)`,
    [userIds['ngo1@freshflow.in']]
  );
  const [ngo2] = await conn.execute(
    `INSERT INTO ngos (user_id, organization_name, registration_number, location, city, contact_phone, daily_capacity_kg, verified)
     VALUES (?, 'ZeroHunger Trust', 'NGO-BLR-9014', 'ITPL Main Road, Whitefield', 'Bengaluru', '+91-9855500002', 650, 1)`,
    [userIds['ngo2@freshflow.in']]
  );

  // 3. Warehouses
  const [wh1] = await conn.execute(
    `INSERT INTO warehouses (name, code, location, city, manager_id, capacity_kg, used_capacity_kg, target_temp_c, current_temp_c, humidity_percent, status)
     VALUES ('North Cold Hub', 'WH-BLR-N1', 'Yelahanka Logistics Park', 'Bengaluru', ?, 12000, 2350, 4.0, 4.4, 86.0, 'active')`,
    [userIds['warehouse1@freshflow.in']]
  );
  const [wh2] = await conn.execute(
    `INSERT INTO warehouses (name, code, location, city, manager_id, capacity_kg, used_capacity_kg, target_temp_c, current_temp_c, humidity_percent, status)
     VALUES ('South Cold Hub', 'WH-BLR-S2', 'Electronic City Phase 1', 'Bengaluru', ?, 10000, 1890, 3.0, 5.2, 82.5, 'active')`,
    [userIds['warehouse2@freshflow.in']]
  );

  // 4. Products catalog (10 items)
  const productData = [
    ['Fresh Strawberries', 'berry', 'Hand-picked Mahabaleshwar strawberries', 'kg', 0, 4, 6, 320],
    ['Baby Spinach', 'leafy_green', 'Triple-washed organic baby spinach', 'kg', 1, 5, 7, 110],
    ['Alphonso Mangoes', 'fruit', 'Ratnagiri Alphonso mangoes', 'kg', 10, 13, 14, 240],
    ['Vine Tomatoes', 'vegetable', 'Hydroponic red vine tomatoes', 'kg', 7, 12, 12, 55],
    ['Crisp Apples', 'fruit', 'Himachal Royal Delicious apples', 'kg', 0, 4, 30, 165],
    ['Fresh Broccoli', 'vegetable', 'Grade-A Ooty green broccoli florets', 'kg', 0, 4, 10, 140],
    ['Cavendish Bananas', 'fruit', 'Export-quality yellow bananas', 'kg', 12, 15, 9, 60],
    ['Sweet Carrots', 'root_vegetable', 'Farm-fresh Nilgiri carrots', 'kg', 1, 5, 21, 50],
    ['Red Grapes', 'fruit', 'Seedless Nashik crimson grapes', 'kg', 0, 3, 14, 180],
    ['Romaine Lettuce', 'leafy_green', 'Hydroponic crunchy romaine heads', 'kg', 1, 4, 8, 95],
  ];

  const prodIds = {};
  for (const p of productData) {
    const [res] = await conn.execute(
      `INSERT INTO products (name, category, description, unit, min_temp_c, max_temp_c, optimal_shelf_life_days, base_price_per_unit, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [...p, userIds['admin@freshflow.in']]
    );
    prodIds[p[0]] = res.insertId;
  }

  // 5. Vehicles
  const [veh1] = await conn.execute(
    `INSERT INTO vehicles (vehicle_number, vehicle_type, driver_name, driver_phone, transporter_id, capacity_kg, min_temp_c, max_temp_c, current_temp_c, status)
     VALUES ('KA-01-RF-4421', 'Refrigerated Truck', 'Manjunath S', '+91-9900112233', ?, 3500, 0, 8, 4.2, 'in_transit')`,
    [userIds['transporter1@freshflow.in']]
  );
  const [veh2] = await conn.execute(
    `INSERT INTO vehicles (vehicle_number, vehicle_type, driver_name, driver_phone, transporter_id, capacity_kg, min_temp_c, max_temp_c, current_temp_c, status)
     VALUES ('KA-05-CL-8810', 'Cold Reefer Van', 'Imran Khan', '+91-9900445566', ?, 1800, 0, 6, 9.5, 'in_transit')`,
    [userIds['transporter2@freshflow.in']]
  );
  const [veh3] = await conn.execute(
    `INSERT INTO vehicles (vehicle_number, vehicle_type, driver_name, driver_phone, transporter_id, capacity_kg, min_temp_c, max_temp_c, current_temp_c, status)
     VALUES ('KA-51-RF-1290', 'Refrigerated Truck', 'Rajesh Gowda', '+91-9900778899', ?, 4000, 2, 14, 10.4, 'available')`,
    [userIds['transporter1@freshflow.in']]
  );

  // 6. Product Batches (12 diverse batches spanning Safe, Monitor, Near Expiry, High Risk)
  const batchSpecs = [
    { code: 'FF-2026-1001', prod: 'Fresh Strawberries', sup: 'supplier1@freshflow.in', wh: wh1.insertId, qty: 220, rem: 180, harvest: -5, exp: 1, minT: 0, maxT: 4, curT: 9.2, loc: 'Bay A-01', whStatus: 'accepted', status: 'in_storage', delay: 4.5, maxDev: 5.2, viol: 3, donated: 40, wasted: 0, sold: 0 },
    { code: 'FF-2026-1002', prod: 'Baby Spinach', sup: 'supplier1@freshflow.in', wh: wh2.insertId, qty: 300, rem: 210, harvest: -6, exp: 1, minT: 1, maxT: 5, curT: 8.8, loc: 'Bay B-03', whStatus: 'accepted', status: 'in_storage', delay: 3.0, maxDev: 3.8, viol: 2, donated: 0, wasted: 30, sold: 60 },
    { code: 'FF-2026-1003', prod: 'Romaine Lettuce', sup: 'supplier2@freshflow.in', wh: wh1.insertId, qty: 180, rem: 140, harvest: -6, exp: 2, minT: 1, maxT: 4, curT: 6.5, loc: 'Bay A-04', whStatus: 'accepted', status: 'listed_discount', delay: 2.0, maxDev: 2.5, viol: 1, donated: 0, wasted: 0, sold: 40 },
    { code: 'FF-2026-1004', prod: 'Vine Tomatoes', sup: 'supplier1@freshflow.in', wh: wh2.insertId, qty: 500, rem: 350, harvest: -8, exp: 3, minT: 7, maxT: 12, curT: 13.8, loc: 'Bay C-02', whStatus: 'accepted', status: 'listed_discount', delay: 1.5, maxDev: 1.8, viol: 1, donated: 0, wasted: 0, sold: 150 },
    { code: 'FF-2026-1005', prod: 'Alphonso Mangoes', sup: 'supplier2@freshflow.in', wh: wh1.insertId, qty: 420, rem: 420, harvest: -7, exp: 6, minT: 10, maxT: 13, curT: 12.1, loc: 'Bay D-01', whStatus: 'accepted', status: 'in_storage', delay: 0.5, maxDev: 0.4, viol: 0, donated: 0, wasted: 0, sold: 0 },
    { code: 'FF-2026-1006', prod: 'Crisp Apples', sup: 'supplier2@freshflow.in', wh: wh1.insertId, qty: 800, rem: 760, harvest: -4, exp: 26, minT: 0, maxT: 4, curT: 2.2, loc: 'Bay A-09', whStatus: 'accepted', status: 'in_storage', delay: 0, maxDev: 0, viol: 0, donated: 0, wasted: 0, sold: 40 },
    { code: 'FF-2026-1007', prod: 'Fresh Broccoli', sup: 'supplier1@freshflow.in', wh: wh2.insertId, qty: 260, rem: 260, harvest: -3, exp: 7, minT: 0, maxT: 4, curT: 3.1, loc: 'Bay B-06', whStatus: 'accepted', status: 'in_storage', delay: 0, maxDev: 0, viol: 0, donated: 0, wasted: 0, sold: 0 },
    { code: 'FF-2026-1008', prod: 'Cavendish Bananas', sup: 'supplier2@freshflow.in', wh: wh2.insertId, qty: 600, rem: 500, harvest: -6, exp: 3, minT: 12, maxT: 15, curT: 14.5, loc: 'Bay C-05', whStatus: 'accepted', status: 'listed_discount', delay: 2.5, maxDev: 0, viol: 0, donated: 0, wasted: 0, sold: 100 },
    { code: 'FF-2026-1009', prod: 'Sweet Carrots', sup: 'supplier1@freshflow.in', wh: wh1.insertId, qty: 700, rem: 700, harvest: -2, exp: 19, minT: 1, maxT: 5, curT: 3.0, loc: 'Bay D-04', whStatus: 'accepted', status: 'in_storage', delay: 0, maxDev: 0, viol: 0, donated: 0, wasted: 0, sold: 0 },
    { code: 'FF-2026-1010', prod: 'Red Grapes', sup: 'supplier2@freshflow.in', wh: wh2.insertId, qty: 340, rem: 280, harvest: -9, exp: 2, minT: 0, maxT: 3, curT: 7.4, loc: 'Bay B-02', whStatus: 'accepted', status: 'in_storage', delay: 5.0, maxDev: 4.4, viol: 3, donated: 60, wasted: 0, sold: 0 },
    { code: 'FF-2026-1011', prod: 'Fresh Strawberries', sup: 'supplier2@freshflow.in', wh: null, qty: 150, rem: 150, harvest: -1, exp: 5, minT: 0, maxT: 4, curT: 3.5, loc: null, whStatus: 'pending', status: 'in_transit', delay: 0.5, maxDev: 0, viol: 0, donated: 0, wasted: 0, sold: 0 },
    { code: 'FF-2026-1012', prod: 'Fresh Broccoli', sup: 'supplier1@freshflow.in', wh: null, qty: 200, rem: 0, harvest: -10, exp: -1, minT: 0, maxT: 4, curT: 11.5, loc: 'Quarantine', whStatus: 'rejected', status: 'disposed', delay: 6.0, maxDev: 7.5, viol: 4, donated: 0, wasted: 200, sold: 0 },
  ];

  const batchIds = {};
  for (const b of batchSpecs) {
    const hDate = fmtDate(b.harvest);
    const eDate = fmtDate(b.exp);
    const pred = calculateSpoilageRisk({
      harvestDate: hDate,
      expiryDate: eDate,
      requiredMinTemp: b.minT,
      requiredMaxTemp: b.maxT,
      currentTemp: b.curT,
      maxObservedTempDeviation: b.maxDev,
      violationCount: b.viol,
      transportDelayHours: b.delay,
    });

    const [res] = await conn.execute(
      `INSERT INTO product_batches
         (batch_code, product_id, supplier_id, warehouse_id, quantity_kg, remaining_qty_kg,
          harvest_date, expiry_date, required_min_temp_c, required_max_temp_c, current_temp_c,
          storage_location, warehouse_status, batch_status, risk_score, risk_level, recommended_action,
          donated_qty_kg, wasted_qty_kg, sold_qty_kg, received_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        b.code,
        prodIds[b.prod],
        userIds[b.sup],
        b.wh,
        b.qty,
        b.rem,
        hDate,
        eDate,
        b.minT,
        b.maxT,
        b.curT,
        b.loc,
        b.whStatus,
        b.status,
        pred.total_risk_score,
        pred.risk_level,
        pred.recommended_action,
        b.donated,
        b.wasted,
        b.sold,
        b.whStatus === 'accepted' ? fmtDateTime(-24 * Math.abs(b.harvest) + 6) : null,
      ]
    );
    batchIds[b.code] = res.insertId;

    // Seed corresponding prediction history
    await conn.execute(
      `INSERT INTO spoilage_predictions
         (batch_id, expiry_risk_score, temperature_risk_score, delay_risk_score, storage_duration_risk_score,
          total_risk_score, risk_level, recommended_action, days_to_expiry, storage_days,
          max_temp_deviation_c, transport_delay_hours, prediction_engine, explanation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        res.insertId,
        pred.expiry_risk_score,
        pred.temperature_risk_score,
        pred.delay_risk_score,
        pred.storage_duration_risk_score,
        pred.total_risk_score,
        pred.risk_level,
        pred.recommended_action,
        pred.days_to_expiry,
        pred.storage_days,
        pred.max_temp_deviation_c,
        pred.transport_delay_hours,
        pred.prediction_engine,
        pred.explanation,
      ]
    );

    // Seed 3 temperature logs per batch
    const temps = [b.minT + 1, (b.minT + b.maxT) / 2, b.curT];
    const offsets = [-36, -18, -2];
    for (let i = 0; i < temps.length; i++) {
      const { isViolation, deviation } = getTemperatureDeviation(temps[i], b.minT, b.maxT);
      await conn.execute(
        `INSERT INTO temperature_logs
           (batch_id, warehouse_id, source, temperature_c, humidity_percent, safe_min_c, safe_max_c, is_violation, deviation_c, recorded_by, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          res.insertId,
          b.wh,
          i === 2 ? 'warehouse_sensor' : 'simulator',
          temps[i],
          80 + Math.round(Math.random() * 12),
          b.minT,
          b.maxT,
          isViolation ? 1 : 0,
          deviation,
          userIds['warehouse1@freshflow.in'],
          fmtDateTime(offsets[i]),
        ]
      );
    }
  }

  // 7. Transport Orders
  const orders = [
    ['TRN-10001', 'FF-2026-1001', veh2.insertId, 'transporter2@freshflow.in', 'Kolar Agro Belt', 'North Cold Hub', -30, -24, 4.5, 'Highway traffic & reefer door seal fault', 9.2, 'delivered'],
    ['TRN-10002', 'FF-2026-1010', veh2.insertId, 'transporter2@freshflow.in', 'Nashik Valley', 'South Cold Hub', -42, -30, 5.0, 'Cooling unit maintenance halt', 7.4, 'delivered'],
    ['TRN-10003', 'FF-2026-1011', veh1.insertId, 'transporter1@freshflow.in', 'Nashik Valley', 'North Cold Hub', -8, 6, 0.5, 'Minor toll delay', 3.5, 'in_transit'],
    ['TRN-10004', 'FF-2026-1005', veh3.insertId, 'transporter1@freshflow.in', 'Ratnagiri Depot', 'North Cold Hub', -50, -38, 0.5, null, 12.1, 'delivered'],
    ['TRN-10005', 'FF-2026-1008', veh1.insertId, 'transporter1@freshflow.in', 'Mysuru Farm Hub', 'South Cold Hub', -12, -2, 2.5, 'Road diversion near Ramanagara', 14.5, 'delayed'],
  ];
  for (const o of orders) {
    await conn.execute(
      `INSERT INTO transport_orders
         (order_code, batch_id, vehicle_id, transporter_id, origin, destination, scheduled_pickup, scheduled_delivery, delay_hours, delay_reason, current_temp_c, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [o[0], batchIds[o[1]], o[2], userIds[o[3]], o[4], o[5], fmtDateTime(o[6]), fmtDateTime(o[7]), o[8], o[9], o[10], o[11]]
    );
  }

  // 8. Discount Listings
  const discounts = [
    ['FF-2026-1003', ret1.insertId, 'Fresh Romaine Lettuce — Clearance 35% Off', 100, 40, 95, 35, 61.75, 2470, 2, 'active'],
    ['FF-2026-1004', ret1.insertId, 'Hydroponic Vine Tomatoes — Flash Sale 25% Off', 250, 150, 55, 25, 41.25, 6187.5, 3, 'active'],
    ['FF-2026-1008', ret2.insertId, 'Cavendish Bananas — Weekend Saver 30% Off', 200, 100, 60, 30, 42.0, 4200, 3, 'active'],
  ];
  for (const d of discounts) {
    await conn.execute(
      `INSERT INTO discount_listings
         (batch_id, retailer_id, title, quantity_kg, sold_quantity_kg, original_price_per_kg, discount_percent, discounted_price_per_kg, revenue, valid_until, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [batchIds[d[0]], d[1], d[2], d[3], d[4], d[5], d[6], d[7], d[8], fmtDate(d[9]), d[10]]
    );
  }

  // 9. Donation Requests
  const donations = [
    ['DON-50001', 'FF-2026-1001', ngo1.insertId, 80, 80, fmtDateTime(4), 'North Cold Hub, Yelahanka', null, null, 'scheduled', 'Morning community kitchen pickup'],
    ['DON-50002', 'FF-2026-1010', ngo2.insertId, 60, 60, fmtDateTime(-10), 'South Cold Hub, Electronic City', fmtDateTime(-6), 180, 'distributed', 'Distributed to 3 shelters in Whitefield'],
    ['DON-50003', 'FF-2026-1002', ngo1.insertId, 100, null, fmtDateTime(8), 'South Cold Hub, Electronic City', null, null, 'pending', 'Ready to send insulated van'],
  ];
  for (const dr of donations) {
    await conn.execute(
      `INSERT INTO donation_requests
         (request_code, batch_id, ngo_id, requested_qty_kg, approved_qty_kg, pickup_date, pickup_location, distributed_at, beneficiaries_count, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [dr[0], batchIds[dr[1]], dr[2], dr[3], dr[4], dr[5], dr[6], dr[7], dr[8], dr[9], dr[10]]
    );
  }

  // 10. Notifications
  const notifications = [
    ['all', 'high_risk', 'danger', 'High Spoilage Risk: Fresh Strawberries (FF-2026-1001)', 'Risk score exceeded 81%. Prioritize NGO donation or temperature correction.'],
    ['warehouse_manager', 'temperature_alert', 'danger', 'Temperature Violation: Red Grapes (FF-2026-1010)', 'Recorded 7.4°C (safe range: 0°C – 3°C). Deviation of 4.4°C detected.'],
    ['retailer', 'near_expiry', 'warning', 'Near Expiry Alert: Romaine Lettuce (FF-2026-1003)', 'Expires in 2 days. Recommended action: Discount sale.'],
    ['warehouse_manager', 'delivery_delay', 'warning', 'Delivery Delay: TRN-10005 (2.5h)', 'Cavendish Bananas delayed due to road diversion near Ramanagara.'],
    ['admin', 'donation_request', 'info', 'NGO Donation Request: DON-50003', 'HopeMeals Foundation requested 100 kg of Baby Spinach (FF-2026-1002).'],
    ['admin', 'donation_completed', 'success', 'Food Successfully Donated: DON-50002', '60 kg of Red Grapes distributed by ZeroHunger Trust to 180 beneficiaries.'],
  ];
  for (const n of notifications) {
    await conn.execute(
      `INSERT INTO notifications (target_role, type, severity, title, message) VALUES (?, ?, ?, ?, ?)`,
      n
    );
  }

  // 11. Audit Logs (including sample discount sales history)
  const audits = [
    [userIds['admin@freshflow.in'], 'SYSTEM_SEEDED', 'system', null, { batches: 12, users: 11 }],
    [userIds['supplier1@freshflow.in'], 'BATCH_CREATED', 'product_batch', batchIds['FF-2026-1001'], { batch_code: 'FF-2026-1001', quantity_kg: 220 }],
    [userIds['retailer1@freshflow.in'], 'SALE_RECORDED', 'discount_listing', 1, { listing_title: 'Fresh Romaine Lettuce — Clearance 35% Off', buyer_name: 'Cafe Terra', quantity_kg: 40, unit_price: 61.75, total_amount: 2470 }],
    [userIds['retailer1@freshflow.in'], 'SALE_RECORDED', 'discount_listing', 2, { listing_title: 'Hydroponic Vine Tomatoes — Flash Sale 25% Off', buyer_name: 'Metro Fresh Kitchen', quantity_kg: 150, unit_price: 41.25, total_amount: 6187.5 }],
    [userIds['retailer2@freshflow.in'], 'SALE_RECORDED', 'discount_listing', 3, { listing_title: 'Cavendish Bananas — Weekend Saver 30% Off', buyer_name: 'Local Walk-in Customers', quantity_kg: 100, unit_price: 42.0, total_amount: 4200 }],
    [userIds['ngo2@freshflow.in'], 'DONATION_DISTRIBUTED', 'donation_request', 2, { request_code: 'DON-50002', qty_kg: 60, beneficiaries: 180 }],
  ];
  for (const a of audits) {
    await conn.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?)`,
      [a[0], a[1], a[2], a[3], JSON.stringify(a[4])]
    );
  }

  // 12. Sample Contact Messages for Admin Dashboard
  await conn.execute(
    `INSERT INTO contact_messages (name, email, subject, message, status) VALUES
     ('Kavya Nair', 'kavya.nair@freshmart.in', 'Retailer Onboarding Request', 'Hi FreshFlow team, our supermarket chain in Mysuru would like to integrate near-expiry discount listings with your platform.', 'new'),
     ('Sandeep Kulkarni', 'sandeep@annadanamngo.org', 'NGO Redistribution Partnership', 'We operate 4 community kitchens in Bengaluru and would love to partner with FreshFlow for daily surplus produce pickups.', 'read')`
  );

  console.log('✅ FreshFlow database seeded successfully!');
  console.log('   Demo login password for all accounts: FreshFlow@123');
  console.log('   Admin: admin@freshflow.in | Supplier: supplier1@freshflow.in | Warehouse: warehouse1@freshflow.in');
  console.log('   Transporter: transporter1@freshflow.in | Retailer: retailer1@freshflow.in | NGO: ngo1@freshflow.in');

  await conn.end();
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});
