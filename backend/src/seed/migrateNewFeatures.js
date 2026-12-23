/**
 * Idempotent migration for FreshFlow's 3 modern cold-chain features:
 *  1. produce_scans: Persists Real AI Produce Scanner analyses & batch links
 *  2. push_subscriptions: Stores Web Push API subscriptions per user/device
 *
 * Usage: node src/seed/migrateNewFeatures.js
 */
const mysql = require('mysql2/promise');
const env = require('../config/env');

async function migrateNewFeatures() {
  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
    allowPublicKeyRetrieval: true,
  });

  await conn.query(`
    CREATE TABLE IF NOT EXISTS produce_scans (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      batch_id INT UNSIGNED DEFAULT NULL,
      batch_code VARCHAR(40) DEFAULT NULL,
      scanned_by INT UNSIGNED DEFAULT NULL,
      produce_name VARCHAR(120) NOT NULL,
      produce_category VARCHAR(60) DEFAULT NULL,
      image_url VARCHAR(255) DEFAULT NULL,
      freshness_score DECIMAL(5,2) NOT NULL,
      defect_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
      browning_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
      fresh_color_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
      surface_uniformity DECIMAL(5,2) NOT NULL DEFAULT 0.00,
      estimated_shelf_life_days SMALLINT UNSIGNED NOT NULL DEFAULT 1,
      grade VARCHAR(40) NOT NULL,
      defect_classification VARCHAR(200) DEFAULT NULL,
      confidence_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
      recommended_action ENUM('normal_sale', 'temperature_correction', 'discount_sale', 'ngo_donation', 'disposal') NOT NULL DEFAULT 'normal_sale',
      suggested_discount_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
      recommendations_json JSON DEFAULT NULL,
      metrics_json JSON DEFAULT NULL,
      ai_engine VARCHAR(60) NOT NULL DEFAULT 'freshflow_cv_v2',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_scans_batch (batch_id),
      KEY idx_scans_batch_code (batch_code),
      KEY idx_scans_user (scanned_by),
      KEY idx_scans_created (created_at),
      CONSTRAINT fk_scans_batch FOREIGN KEY (batch_id) REFERENCES product_batches(id) ON DELETE SET NULL,
      CONSTRAINT fk_scans_user FOREIGN KEY (scanned_by) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      user_id INT UNSIGNED NOT NULL,
      role VARCHAR(32) NOT NULL,
      endpoint VARCHAR(700) NOT NULL,
      p256dh VARCHAR(255) NOT NULL,
      auth VARCHAR(255) NOT NULL,
      user_agent VARCHAR(255) DEFAULT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_push_endpoint (endpoint(500)),
      KEY idx_push_user (user_id),
      KEY idx_push_role (role),
      CONSTRAINT fk_push_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  console.log('✅ produce_scans and push_subscriptions tables are ready.');
  await conn.end();
}

if (require.main === module) {
  migrateNewFeatures().catch((err) => {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  });
}

module.exports = { migrateNewFeatures };
