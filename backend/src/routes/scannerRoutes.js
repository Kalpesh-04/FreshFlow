const express = require('express');
const rateLimit = require('express-rate-limit');
const scannerController = require('../controllers/scannerController');
const { authenticate } = require('../middleware/auth');
const { uploadProductImage } = require('../middleware/upload');

const router = express.Router();

const scanLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many scan requests. Please try again shortly.' },
});

// Public / optional-auth real image AI scan endpoint
router.post('/analyze', scanLimiter, uploadProductImage.single('image'), scannerController.analyzeProduce);

// Authenticated recent scan history
router.get('/scans', authenticate, scannerController.listRecentScans);

module.exports = router;
