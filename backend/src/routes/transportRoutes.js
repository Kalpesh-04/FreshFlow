const express = require('express');
const { body } = require('express-validator');
const transportController = require('../controllers/transportController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();
const STATUSES = ['assigned', 'picked_up', 'in_transit', 'delayed', 'delivered', 'cancelled'];

router.use(authenticate);

router.get('/', authorize('transporter', 'warehouse_manager', 'supplier', 'admin'), transportController.listTransportOrders);

router.post(
  '/',
  authorize('admin', 'warehouse_manager', 'supplier'),
  [
    body('batch_id').isInt({ gt: 0 }).withMessage('Valid batch_id is required'),
    body('origin').trim().notEmpty().withMessage('Origin is required'),
    body('destination').trim().notEmpty().withMessage('Destination is required'),
    body('scheduled_pickup').isISO8601().withMessage('Valid scheduled pickup date/time required'),
    body('scheduled_delivery').isISO8601().withMessage('Valid scheduled delivery date/time required'),
  ],
  handleValidation,
  transportController.createTransportOrder
);

router.patch(
  '/:id/status',
  authorize('transporter', 'admin', 'warehouse_manager'),
  [body('status').optional().isIn(STATUSES).withMessage('Invalid transport status')],
  handleValidation,
  transportController.updateTransportStatus
);

router.post(
  '/:id/simulate-temp',
  authorize('transporter', 'admin', 'warehouse_manager'),
  transportController.simulateTransitTemperature
);

module.exports = router;
