const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

const ROLES = ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'];

router.post(
  '/register',
  [
    body('full_name').trim().isLength({ min: 2, max: 120 }).withMessage('Full name must be 2–120 characters'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('role').optional().isIn(ROLES).withMessage('Invalid user role'),
  ],
  handleValidation,
  authController.register
);

router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  handleValidation,
  authController.login
);

router.post('/refresh', authController.refreshAccessToken);
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.getMe);

router.put(
  '/profile',
  authenticate,
  [body('full_name').optional().trim().isLength({ min: 2, max: 120 })],
  handleValidation,
  authController.updateProfile
);

router.put(
  '/change-password',
  authenticate,
  [
    body('current_password').notEmpty().withMessage('Current password is required'),
    body('new_password').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
  ],
  handleValidation,
  authController.changePassword
);

module.exports = router;
