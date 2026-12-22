const express = require('express');
const { body } = require('express-validator');
const warehouseController = require('../controllers/warehouseController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/', warehouseController.listWarehouses);
router.get('/:id', warehouseController.getWarehouseById);

router.post(
  '/',
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Warehouse name is required'),
    body('code').trim().notEmpty().withMessage('Warehouse code is required'),
    body('location').trim().notEmpty().withMessage('Location is required'),
    body('city').trim().notEmpty().withMessage('City is required'),
    body('capacity_kg').isFloat({ gt: 0 }).withMessage('Capacity must be greater than 0'),
    body('target_temp_c').isNumeric().withMessage('Target temperature is required'),
  ],
  handleValidation,
  warehouseController.createWarehouse
);

router.put('/:id', authorize('admin', 'warehouse_manager'), warehouseController.updateWarehouse);

module.exports = router;
