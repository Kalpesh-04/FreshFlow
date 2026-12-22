const mysql = require('mysql2/promise');
const env = require('../config/env');

async function addColIfMissing(conn, dbName, table, column, definition) {
  const [rows] = await conn.execute(
    `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [dbName, table, column]
  );
  if (rows[0].cnt === 0) {
    await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    console.log(`Added ${table}.${column}`);
  }
}

function fmtDate(offsetDays = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

async function migrateFssai() {
  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
  });

  // 1. Products FSSAI fields
  await addColIfMissing(conn, env.db.database, 'products', 'is_frozen', 'TINYINT(1) NOT NULL DEFAULT 0');
  await addColIfMissing(conn, env.db.database, 'products', 'storage_instruction', 'TEXT DEFAULT NULL');
  await addColIfMissing(conn, env.db.database, 'products', 'transport_instruction', 'TEXT DEFAULT NULL');
  await addColIfMissing(conn, env.db.database, 'products', 'shelf_life_days', 'SMALLINT UNSIGNED DEFAULT NULL');
  await addColIfMissing(conn, env.db.database, 'products', 'fssai_category', "VARCHAR(80) NOT NULL DEFAULT 'Fresh Produce'");

  // 2. Product Batches FSSAI compliance fields
  await addColIfMissing(
    conn,
    env.db.database,
    'product_batches',
    'compliance_status',
    "ENUM('compliant','temperature_warning','hygiene_pending','non_compliant','expired','rejected','disposal_required') NOT NULL DEFAULT 'hygiene_pending'"
  );
  await addColIfMissing(
    conn,
    env.db.database,
    'product_batches',
    'hygiene_status',
    "ENUM('pending','passed','failed') NOT NULL DEFAULT 'pending'"
  );
  await addColIfMissing(conn, env.db.database, 'product_batches', 'last_compliance_check_at', 'DATETIME DEFAULT NULL');
  await addColIfMissing(conn, env.db.database, 'product_batches', 'rejected_reason', 'VARCHAR(255) DEFAULT NULL');
  await addColIfMissing(conn, env.db.database, 'product_batches', 'fefo_priority', 'INT UNSIGNED DEFAULT NULL');
  await addColIfMissing(conn, env.db.database, 'product_batches', 'thaw_detected', 'TINYINT(1) NOT NULL DEFAULT 0');

  // 3. Hygiene Checklists table
  await conn.query(`
    CREATE TABLE IF NOT EXISTS hygiene_checklists (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      warehouse_id INT UNSIGNED NOT NULL,
      submitted_by INT UNSIGNED NOT NULL,
      storage_area_clean TINYINT(1) NOT NULL DEFAULT 0,
      food_above_floor TINYINT(1) NOT NULL DEFAULT 0,
      separated_from_chemicals TINYINT(1) NOT NULL DEFAULT 0,
      raw_processed_separated TINYINT(1) NOT NULL DEFAULT 0,
      rejected_returned_separated TINYINT(1) NOT NULL DEFAULT 0,
      packaging_intact TINYINT(1) NOT NULL DEFAULT 0,
      pest_control_completed TINYINT(1) NOT NULL DEFAULT 0,
      cleaning_completed TINYINT(1) NOT NULL DEFAULT 0,
      staff_hygiene_completed TINYINT(1) NOT NULL DEFAULT 0,
      overall_status ENUM('passed', 'failed') NOT NULL DEFAULT 'failed',
      notes TEXT DEFAULT NULL,
      submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_hygiene_warehouse (warehouse_id),
      KEY idx_hygiene_status (overall_status),
      KEY idx_hygiene_submitted (submitted_at),
      CONSTRAINT fk_hygiene_warehouse FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE CASCADE,
      CONSTRAINT fk_hygiene_user FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // Backfill product instructions & shelf_life_days
  await conn.query(`
    UPDATE products
    SET shelf_life_days = COALESCE(shelf_life_days, optimal_shelf_life_days),
        storage_instruction = COALESCE(storage_instruction, CONCAT('Store chilled between ', min_temp_c, '°C and ', max_temp_c, '°C in clean ventilated crates above floor level.')),
        transport_instruction = COALESCE(transport_instruction, CONCAT('Maintain pre-cooled reefer between ', min_temp_c, '°C and ', max_temp_c, '°C throughout transit.'))
  `);

  // Seed 1 sample Frozen product & 1 sample Chilled Animal-Origin product if absent
  const [admin] = await conn.query("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
  const adminId = admin[0]?.id || null;
  const [wh1] = await conn.query("SELECT id, manager_id FROM warehouses ORDER BY id ASC LIMIT 1");
  const [sup1] = await conn.query("SELECT id FROM users WHERE role = 'supplier' ORDER BY id ASC LIMIT 1");

  const [fzCheck] = await conn.query("SELECT id FROM products WHERE name = 'Frozen Green Peas'");
  let frozenProdId = fzCheck[0]?.id;
  if (!frozenProdId) {
    const [ins] = await conn.execute(
      `INSERT INTO products (name, category, description, unit, min_temp_c, max_temp_c, is_frozen, storage_instruction, transport_instruction, shelf_life_days, fssai_category, optimal_shelf_life_days, base_price_per_unit, created_by)
       VALUES ('Frozen Green Peas', 'vegetable', 'IQF blast-frozen green peas', 'kg', -22, -18, 1, 'Keep strictly frozen at -18°C or below. Do not refreeze once thawed without authorized review.', 'Frozen reefer transport at -18°C or below.', 180, 'Frozen Foods (-18°C)', 180, 120, ?)`,
      [adminId]
    );
    frozenProdId = ins.insertId;
  }

  const [chCheck] = await conn.query("SELECT id FROM products WHERE name = 'Chilled Fresh Paneer'");
  if (!chCheck.length) {
    await conn.execute(
      `INSERT INTO products (name, category, description, unit, min_temp_c, max_temp_c, is_frozen, storage_instruction, transport_instruction, shelf_life_days, fssai_category, optimal_shelf_life_days, base_price_per_unit, created_by)
       VALUES ('Chilled Fresh Paneer', 'vegetable', 'Refrigerated dairy block (reference <= 4°C category)', 'kg', 1, 4, 0, 'Store refrigerated at maximum 4°C, separated from raw produce.', 'Chilled insulated transport strictly at or below 4°C.', 10, 'Refrigerated Dairy / Animal-Origin (≤4°C)', 10, 380, ?)`,
      [adminId]
    );
  }

  // Seed 1 compliant Frozen batch if absent
  const [fbCheck] = await conn.query("SELECT id FROM product_batches WHERE batch_code = 'FF-FZ-2001'");
  if (!fbCheck.length && frozenProdId && sup1[0]?.id && wh1[0]?.id) {
    await conn.execute(
      `INSERT INTO product_batches
         (batch_code, product_id, supplier_id, warehouse_id, quantity_kg, remaining_qty_kg, available_qty_kg,
          harvest_date, expiry_date, required_min_temp_c, required_max_temp_c, current_temp_c,
          storage_location, warehouse_status, batch_status, risk_score, risk_level, recommended_action,
          compliance_status, hygiene_status, last_compliance_check_at)
       VALUES ('FF-FZ-2001', ?, ?, ?, 400, 400, 400, ?, ?, -22, -18, -19.5, 'Freezer Bay F-01', 'accepted', 'in_storage', 12, 'safe', 'normal_sale', 'compliant', 'passed', NOW())`,
      [frozenProdId, sup1[0].id, wh1[0].id, fmtDate(-15), fmtDate(120)]
    );
  }

  // Seed 1 sample passed hygiene checklist for Warehouse 1
  if (wh1[0]?.id && wh1[0]?.manager_id) {
    const [hcCheck] = await conn.query('SELECT COUNT(*) AS cnt FROM hygiene_checklists');
    if (hcCheck[0].cnt === 0) {
      await conn.execute(
        `INSERT INTO hygiene_checklists
           (warehouse_id, submitted_by, storage_area_clean, food_above_floor, separated_from_chemicals,
            raw_processed_separated, rejected_returned_separated, packaging_intact, pest_control_completed,
            cleaning_completed, staff_hygiene_completed, overall_status, notes)
         VALUES (?, ?, 1, 1, 1, 1, 1, 1, 1, 1, 1, 'passed', 'All FSSAI daily cold-hub hygiene checks passed.')`,
        [wh1[0].id, wh1[0].manager_id]
      );
    }
  }

  // Backfill compliance_status & FEFO priority on existing batches
  await conn.query(`
    UPDATE product_batches
    SET compliance_status = CASE
      WHEN expiry_date <= CURDATE() THEN 'expired'
      WHEN recommended_action = 'disposal' OR batch_status = 'disposed' THEN 'disposal_required'
      WHEN warehouse_status = 'rejected' THEN 'rejected'
      WHEN current_temp_c IS NOT NULL AND (current_temp_c < required_min_temp_c OR current_temp_c > required_max_temp_c) THEN 'non_compliant'
      WHEN risk_level = 'near_expiry' THEN 'temperature_warning'
      WHEN hygiene_status = 'pending' THEN 'hygiene_pending'
      ELSE 'compliant'
    END,
    last_compliance_check_at = NOW()
    WHERE last_compliance_check_at IS NULL OR compliance_status = 'hygiene_pending'
  `);

  const [activeBatches] = await conn.query(
    `SELECT id FROM product_batches
     WHERE remaining_qty_kg > 0 AND batch_status NOT IN ('disposed', 'sold_out', 'donated') AND expiry_date > CURDATE()
     ORDER BY expiry_date ASC, id ASC`
  );
  for (let i = 0; i < activeBatches.length; i++) {
    await conn.execute('UPDATE product_batches SET fefo_priority = ? WHERE id = ?', [i + 1, activeBatches[i].id]);
  }

  console.log('✅ FSSAI compliance migration complete.');
  await conn.end();
}

migrateFssai().catch((err) => {
  console.error(err);
  process.exit(1);
});
