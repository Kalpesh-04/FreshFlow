const app = require('./app');
const env = require('./config/env');
const { checkDatabaseHealth } = require('./config/db');

async function startServer() {
  try {
    const ok = await checkDatabaseHealth();
    if (ok) {
      console.log(`✅ MySQL connected (${env.db.host}:${env.db.port}/${env.db.database})`);
    }
  } catch (err) {
    console.warn(`⚠️  MySQL connection check failed: ${err.message}`);
    console.warn('   Server will still start — please verify DB credentials in backend/.env and run schema.sql + seed.js');
  }

  app.listen(env.port, () => {
    console.log(`🚀 FreshFlow API running on http://localhost:${env.port}`);
    console.log(`   Health check: http://localhost:${env.port}/api/health`);
  });
}

startServer();
