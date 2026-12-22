const express = require('express');
const spoilageController = require('../controllers/spoilageController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'), spoilageController.listPredictions);
router.post('/preview', authorize('admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'), spoilageController.previewRisk);
router.post('/recalculate', authorize('admin', 'warehouse_manager'), spoilageController.recalculateAll);
router.post('/recalculate/:batchId', authorize('admin', 'warehouse_manager', 'transporter'), spoilageController.recalculateBatch);

module.exports = router;
