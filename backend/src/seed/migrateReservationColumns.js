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

async function addIdxIfMissing(conn, dbName, table, indexName, column) {
  const [rows] = await conn.execute(
    `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [dbName, table, indexName]
  );
  if (rows[0].cnt === 0) {
    await conn.query(`ALTER TABLE \`${table}\` ADD KEY \`${indexName}\` (\`${column}\`)`);
    console.log(`Added index ${indexName} on ${table}.${column}`);
  }
}

async function migrate() {
  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
  });

  // product_batches columns & indexes
  await addColIfMissing(conn, env.db.database, 'product_batches', 'reserved_qty_kg', 'DECIMAL(10,2) NOT NULL DEFAULT 0.00');
  await addColIfMissing(conn, env.db.database, 'product_batches', 'available_qty_kg', 'DECIMAL(10,2) NOT NULL DEFAULT 0.00');
  await addColIfMissing(conn, env.db.database, 'product_batches', 'approved_donation_qty_kg', 'DECIMAL(10,2) NOT NULL DEFAULT 0.00');
  await addColIfMissing(conn, env.db.database, 'product_batches', 'updated_by', 'INT UNSIGNED DEFAULT NULL');
  await addIdxIfMissing(conn, env.db.database, 'product_batches', 'idx_batches_remaining', 'remaining_qty_kg');
  await addIdxIfMissing(conn, env.db.database, 'product_batches', 'idx_batches_reserved', 'reserved_qty_kg');

  // donation_requests columns
  await addColIfMissing(conn, env.db.database, 'donation_requests', 'approved_by', 'INT UNSIGNED DEFAULT NULL');
  await addColIfMissing(conn, env.db.database, 'donation_requests', 'approved_at', 'DATETIME DEFAULT NULL');
  await addColIfMissing(conn, env.db.database, 'donation_requests', 'scheduled_by', 'INT UNSIGNED DEFAULT NULL');
  await addColIfMissing(conn, env.db.database, 'donation_requests', 'distributed_by', 'INT UNSIGNED DEFAULT NULL');
  await addColIfMissing(conn, env.db.database, 'donation_requests', 'cancelled_by', 'INT UNSIGNED DEFAULT NULL');
  await addColIfMissing(conn, env.db.database, 'donation_requests', 'status_history', 'JSON DEFAULT NULL');

  // discount_listings columns
  await addColIfMissing(conn, env.db.database, 'discount_listings', 'reserved_qty_kg', 'DECIMAL(10,2) NOT NULL DEFAULT 0.00');
  await addColIfMissing(conn, env.db.database, 'discount_listings', 'created_by', 'INT UNSIGNED DEFAULT NULL');
  await addColIfMissing(conn, env.db.database, 'discount_listings', 'sold_out_at', 'DATETIME DEFAULT NULL');

  // Backfill available_qty_kg & reserved_qty_kg cleanly for existing batches
  await conn.query(`
    UPDATE product_batches b
    SET reserved_qty_kg = (
      SELECT COALESCE(SUM(GREATEST(0, dl.quantity_kg - dl.sold_quantity_kg)), 0)
      FROM discount_listings dl WHERE dl.batch_id = b.id AND dl.status = 'active'
    ) + (
      SELECT COALESCE(SUM(COALESCE(dr.approved_qty_kg, dr.requested_qty_kg)), 0)
      FROM donation_requests dr WHERE dr.batch_id = b.id AND dr.status IN ('pending', 'approved', 'scheduled')
    )
  `);
  await conn.query(`UPDATE product_batches SET available_qty_kg = GREATEST(0, remaining_qty_kg - reserved_qty_kg)`);

  // Ensure any already-expired batches in live demo DB reflect risk=100, high_risk, disposal
  await conn.query(`
    UPDATE product_batches
    SET risk_score = 100, risk_level = 'high_risk', recommended_action = 'disposal'
    WHERE expiry_date <= CURDATE() AND batch_status NOT IN ('sold_out', 'donated')
  `);

  console.log('Live MySQL migration & backfill complete.');
  await conn.end();
}

migrate().catch((err) => {
  console.error(err);
  process.exit(1);
});
