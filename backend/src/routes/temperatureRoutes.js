const express = require('express');
const { body } = require('express-validator');
const tempController = require('../controllers/temperatureController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('warehouse_manager', 'transporter', 'admin', 'supplier'), tempController.listTemperatureLogs);

router.post(
  '/',
  authorize('warehouse_manager', 'transporter', 'admin'),
  [body('temperature_c').isNumeric().withMessage('Temperature reading must be numeric')],
  handleValidation,
  tempController.recordTemperature
);

router.post(
  '/simulate',
  authorize('warehouse_manager', 'transporter', 'admin'),
  tempController.simulateTemperatures
);

module.exports = router;
