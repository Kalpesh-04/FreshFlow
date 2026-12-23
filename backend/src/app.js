const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const env = require('./config/env');
const { checkDatabaseHealth } = require('./config/db');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { authenticateToken, requireRole, requirePermission } = require('./middleware/auth');
const batchController = require('./controllers/batchController');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const productRoutes = require('./routes/productRoutes');
const batchRoutes = require('./routes/batchRoutes');
const warehouseRoutes = require('./routes/warehouseRoutes');
const temperatureRoutes = require('./routes/temperatureRoutes');
const vehicleRoutes = require('./routes/vehicleRoutes');
const transportRoutes = require('./routes/transportRoutes');
const spoilageRoutes = require('./routes/spoilageRoutes');
const discountRoutes = require('./routes/discountRoutes');
const donationRoutes = require('./routes/donationRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const reportRoutes = require('./routes/reportRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const contactRoutes = require('./routes/contactRoutes');
const complianceRoutes = require('./routes/complianceRoutes');
const scannerRoutes = require('./routes/scannerRoutes');

const app = express();
app.set('trust proxy', 1);

// Strict security headers
app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// Strict CORS: allow only configured frontend origins
const allowedOrigins = env.clientUrl.split(',').map((s) => s.trim()).filter(Boolean);
app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / server-to-server / curl without Origin header
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

// Strict login brute-force rate limiter
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.nodeEnv === 'test' ? 10 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Please try again later.' },
});

// General rate limiter for sensitive API endpoints
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.nodeEnv === 'test' ? 1000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please slow down and try again.' },
});

// Public contact form rate limiter (prevents spam)
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many contact submissions. Please try again later.' },
});

// Static product image uploads
app.use('/uploads', express.static(env.uploadDir));

// Public health check (no sensitive config or DB details exposed)
app.get('/api/health', async (_req, res) => {
  try {
    const dbOk = await checkDatabaseHealth();
    res.json({
      success: true,
      service: 'FreshFlow API',
      status: 'healthy',
      database: dbOk ? 'connected' : 'disconnected',
    });
  } catch {
    res.status(503).json({
      success: false,
      service: 'FreshFlow API',
      status: 'degraded',
      database: 'unreachable',
    });
  }
});

// Public QR passport with limited, non-sensitive traceability details.
app.get('/api/public/track/:batchCode', batchController.getPublicBatchByCode);

// Real AI Produce Scanner (public/optional-auth upload + authenticated history)
app.use('/api/scanner', scannerRoutes);

// Public & Auth routes
app.use('/api/auth/login', loginLimiter);
app.use('/api/auth/register', loginLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/contact', contactLimiter, contactRoutes);

// Protected API routes (every private module requires valid JWT + role/permission checks)
app.use('/api', apiLimiter);
app.use('/api/users', userRoutes);
app.use('/api/admin/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/batches', batchRoutes);
app.use('/api/warehouses', warehouseRoutes);
app.get(
  '/api/warehouse/stock',
  authenticateToken,
  requireRole('warehouse_manager', 'admin'),
  requirePermission('batches:read'),
  batchController.listBatches
);
app.use('/api/temperature-logs', temperatureRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/transport-orders', transportRoutes);
app.use('/api/spoilage', spoilageRoutes);
app.use('/api/spoilage-predictions', spoilageRoutes);
app.use('/api/discounts', discountRoutes);
app.use('/api/donations', donationRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/compliance', complianceRoutes);

// 404 & central error handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
