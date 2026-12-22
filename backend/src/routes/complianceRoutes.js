const express = require('express');
const { body } = require('express-validator');
const complianceController = require('../controllers/complianceController');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticateToken);

// Dashboard & Reports (Admin & Warehouse Manager)
router.get('/dashboard', requireRole('admin', 'warehouse_manager'), complianceController.getComplianceDashboard);
router.get('/reports/:type', requireRole('admin', 'warehouse_manager'), complianceController.getComplianceReport);

// FEFO Inventory (role-scoped inside controller)
router.get('/fefo', requireRole('admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'), complianceController.getFefoInventory);
router.post('/fefo/recalculate', requireRole('admin', 'warehouse_manager'), complianceController.recalculateFefo);

// Hygiene Checklists
router.get('/hygiene', requireRole('admin', 'warehouse_manager'), complianceController.listHygieneChecklists);
router.post(
  '/hygiene',
  requireRole('warehouse_manager', 'admin'),
  [body('warehouse_id').isInt({ gt: 0 }).withMessage('Valid warehouse_id is required')],
  handleValidation,
  complianceController.submitHygieneChecklist
);

// Admin-only manual override & final disposal approval
router.patch(
  '/batches/:id/override',
  requireRole('admin'),
  [
    body('compliance_status').notEmpty().withMessage('compliance_status is required'),
    body('reason').trim().isLength({ min: 5 }).withMessage('Reason (min. 5 characters) is required'),
  ],
  handleValidation,
  complianceController.overrideCompliance
);

router.patch(
  '/batches/:id/dispose',
  requireRole('admin'),
  [body('reason').trim().isLength({ min: 5 }).withMessage('Reason (min. 5 characters) is required')],
  handleValidation,
  complianceController.approveDisposal
);

module.exports = router;
