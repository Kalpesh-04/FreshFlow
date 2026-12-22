const express = require('express');
const { body } = require('express-validator');
const discountController = require('../controllers/discountController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('retailer', 'admin', 'warehouse_manager'), discountController.listDiscounts);
router.get('/sales', authorize('retailer', 'admin'), discountController.listSalesHistory);

router.post(
  '/',
  authorize('retailer', 'admin'),
  [
    body('batch_id').isInt({ gt: 0 }).withMessage('Valid batch_id is required'),
    body('quantity_kg').isFloat({ gt: 0 }).withMessage('Quantity must be greater than 0'),
    body('discount_percent').isFloat({ min: 1, max: 95 }).withMessage('Discount must be between 1% and 95%'),
  ],
  handleValidation,
  discountController.createDiscount
);

router.post(
  '/:id/sell',
  authorize('retailer', 'admin'),
  [body('sold_qty').isFloat({ gt: 0 }).withMessage('Sold quantity must be greater than 0')],
  handleValidation,
  discountController.recordSale
);

module.exports = router;
