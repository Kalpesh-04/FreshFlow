const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.use(authorize('admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'));

router.get('/:type', reportController.getReport);

module.exports = router;
