const express = require('express');
const { body } = require('express-validator');
const vehicleController = require('../controllers/vehicleController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('transporter', 'warehouse_manager', 'supplier', 'admin'), vehicleController.listVehicles);

router.post(
  '/',
  authorize('transporter', 'admin'),
  [
    body('vehicle_number').trim().notEmpty().withMessage('Vehicle number is required'),
    body('driver_name').trim().notEmpty().withMessage('Driver name is required'),
    body('driver_phone').trim().notEmpty().withMessage('Driver phone is required'),
  ],
  handleValidation,
  vehicleController.createVehicle
);

router.put('/:id', authorize('transporter', 'admin'), vehicleController.updateVehicle);

module.exports = router;
