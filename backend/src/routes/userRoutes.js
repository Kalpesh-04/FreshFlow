const express = require('express');
const { body } = require('express-validator');
const userController = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();
const ROLES = ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'];

router.use(authenticate);

router.get('/transporters', authorize('admin', 'warehouse_manager', 'supplier', 'transporter'), userController.listTransporters);
router.get('/audit-logs', authorize('admin'), userController.getAuditLogs);
router.get('/', authorize('admin'), userController.listUsers);
router.get('/:id', authorize('admin'), userController.getUserById);

router.post(
  '/',
  authorize('admin'),
  [
    body('full_name').trim().isLength({ min: 2, max: 120 }).withMessage('Full name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('role').isIn(ROLES).withMessage('Valid role is required'),
  ],
  handleValidation,
  userController.createUser
);

router.put(
  '/:id',
  authorize('admin'),
  [body('role').optional().isIn(ROLES).withMessage('Invalid role')],
  handleValidation,
  userController.updateUser
);

router.delete('/:id', authorize('admin'), userController.deleteUser);

module.exports = router;
