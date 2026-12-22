const express = require('express');
const { body } = require('express-validator');
const donationController = require('../controllers/donationController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();
const STATUSES = ['pending', 'approved', 'scheduled', 'distributed', 'rejected', 'cancelled'];

router.use(authenticate);

router.get('/available', authorize('ngo', 'warehouse_manager', 'admin'), donationController.listAvailableDonations);
router.get('/', authorize('ngo', 'warehouse_manager', 'admin'), donationController.listDonationRequests);

router.post(
  '/',
  authorize('ngo', 'admin'),
  [
    body('batch_id').isInt({ gt: 0 }).withMessage('Valid batch_id is required'),
    body('requested_qty_kg').isFloat({ gt: 0 }).withMessage('Requested quantity must be greater than 0'),
  ],
  handleValidation,
  donationController.createDonationRequest
);

router.patch(
  '/:id/status',
  authorize('ngo', 'admin', 'warehouse_manager'),
  [body('status').isIn(STATUSES).withMessage('Invalid donation status')],
  handleValidation,
  donationController.updateDonationStatus
);

module.exports = router;
