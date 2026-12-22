const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

// Unified authenticated summary (used internally by role dashboards)
router.get('/summary', dashboardController.getDashboardSummary);

// Strict role-gated dashboard endpoints
router.get('/admin', authorize('admin'), dashboardController.getDashboardSummary);
router.get('/supplier', authorize('supplier'), dashboardController.getDashboardSummary);
router.get('/warehouse', authorize('warehouse_manager'), dashboardController.getDashboardSummary);
router.get('/transporter', authorize('transporter'), dashboardController.getDashboardSummary);
router.get('/retailer', authorize('retailer'), dashboardController.getDashboardSummary);
router.get('/ngo', authorize('ngo'), dashboardController.getDashboardSummary);

module.exports = router;
