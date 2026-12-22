const express = require('express');
const { body } = require('express-validator');
const productController = require('../controllers/productController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');
const { uploadProductImage } = require('../middleware/upload');

const router = express.Router();
const CATEGORIES = ['fruit', 'vegetable', 'leafy_green', 'berry', 'root_vegetable'];

router.use(authenticate);

router.get('/', productController.listProducts);
router.get('/:id', productController.getProductById);

router.post(
  '/',
  authorize('admin', 'supplier'),
  uploadProductImage.single('image'),
  [
    body('name').trim().notEmpty().withMessage('Product name is required'),
    body('category').isIn(CATEGORIES).withMessage('Valid category is required'),
    body('min_temp_c').isNumeric().withMessage('Minimum temperature must be numeric'),
    body('max_temp_c').isNumeric().withMessage('Maximum temperature must be numeric'),
  ],
  handleValidation,
  productController.createProduct
);

router.put(
  '/:id',
  authorize('admin', 'supplier'),
  uploadProductImage.single('image'),
  productController.updateProduct
);

router.delete('/:id', authorize('admin'), productController.deleteProduct);

module.exports = router;
