const express = require('express');
const { body } = require('express-validator');
const batchController = require('../controllers/batchController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');
const { uploadProductImage } = require('../middleware/upload');

const router = express.Router();

router.use(authenticate);

router.get('/', batchController.listBatches);
router.get('/:id', batchController.getBatchById);

router.post(
  '/',
  authorize('supplier', 'admin'),
  uploadProductImage.single('image'),
  [
    body('quantity_kg').isFloat({ gt: 0 }).withMessage('Quantity must be greater than 0'),
    body('harvest_date').isISO8601().withMessage('Valid harvest date is required'),
    body('expiry_date').isISO8601().withMessage('Valid expiry date is required'),
    body('required_min_temp_c').isNumeric().withMessage('Required minimum temperature must be numeric'),
    body('required_max_temp_c').isNumeric().withMessage('Required maximum temperature must be numeric'),
  ],
  handleValidation,
  batchController.createBatch
);

router.patch(
  '/:id/review',
  authorize('warehouse_manager', 'admin'),
  [body('action').isIn(['accept', 'reject']).withMessage('Action must be accept or reject')],
  handleValidation,
  batchController.reviewBatch
);

router.put(
  '/:id',
  authorize('warehouse_manager', 'admin'),
  batchController.updateBatchLocation
);

router.delete('/:id', authorize('admin'), batchController.deleteBatch);

module.exports = router;
