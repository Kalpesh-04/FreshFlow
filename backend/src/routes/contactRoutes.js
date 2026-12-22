const express = require('express');
const { body } = require('express-validator');
const contactController = require('../controllers/contactController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

// Public submission endpoint
router.post(
  '/',
  [
    body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Name must be between 2 and 120 characters'),
    body('email').trim().isEmail().withMessage('Please provide a valid email address'),
    body('subject').trim().isLength({ min: 3, max: 180 }).withMessage('Subject must be between 3 and 180 characters'),
    body('message').trim().isLength({ min: 10, max: 3000 }).withMessage('Message must be at least 10 characters long'),
  ],
  handleValidation,
  contactController.submitMessage
);

// Admin-only management endpoints
router.get('/', authenticate, authorize('admin'), contactController.listMessages);

router.patch(
  '/:id/status',
  authenticate,
  authorize('admin'),
  [body('status').isIn(['new', 'read', 'replied']).withMessage('Status must be new, read, or replied')],
  handleValidation,
  contactController.updateMessageStatus
);

router.delete('/:id', authenticate, authorize('admin'), contactController.deleteMessage);

module.exports = router;
