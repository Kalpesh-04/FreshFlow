const mysql = require('mysql2/promise');
const env = require('./env');

let pool = null;

function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      database: env.db.database,
      waitForConnections: true,
      connectionLimit: 12,
      queueLimit: 0,
      decimalNumbers: true,
      timezone: 'Z',
      // Railway's public MySQL endpoint uses caching_sha2_password.
      // Allow mysql2 to retrieve the RSA public key during authentication.
      allowPublicKeyRetrieval: true,
    });
  }
  return pool;
}

// Allows integration tests to inject a custom pool/adapter without mutating production config.
function setPool(customPool) {
  pool = customPool;
}

async function query(sql, params = []) {
  const [rows] = await getPool().execute(sql, params);
  return rows;
}

async function getConnection() {
  return getPool().getConnection();
}

async function checkDatabaseHealth() {
  const [rows] = await getPool().query('SELECT 1 AS ok');
  return rows && rows[0] && rows[0].ok === 1;
}

module.exports = { getPool, setPool, query, getConnection, checkDatabaseHealth };
