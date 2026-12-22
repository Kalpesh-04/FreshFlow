const mysql = require('mysql2/promise');
const env = require('../config/env');

async function migrateContactTable() {
  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
  });

  await conn.query(`
    CREATE TABLE IF NOT EXISTS contact_messages (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(160) NOT NULL,
      subject VARCHAR(180) NOT NULL,
      message TEXT NOT NULL,
      status ENUM('new', 'read', 'replied') NOT NULL DEFAULT 'new',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_contact_status (status),
      KEY idx_contact_created (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  const [rows] = await conn.query('SELECT COUNT(*) AS cnt FROM contact_messages');
  if (rows[0].cnt === 0) {
    await conn.query(`
      INSERT INTO contact_messages (name, email, subject, message, status) VALUES
      ('Kavya Nair', 'kavya.nair@freshmart.in', 'Retailer Onboarding Request', 'Hi FreshFlow team, our supermarket chain in Mysuru would like to integrate near-expiry discount listings with your platform.', 'new'),
      ('Sandeep Kulkarni', 'sandeep@annadanamngo.org', 'NGO Redistribution Partnership', 'We operate 4 community kitchens in Bengaluru and would love to partner with FreshFlow for daily surplus produce pickups.', 'read')
    `);
  }
  console.log('contact_messages table ensured and seeded.');
  await conn.end();
}

migrateContactTable().catch((err) => {
  console.error(err);
  process.exit(1);
});
