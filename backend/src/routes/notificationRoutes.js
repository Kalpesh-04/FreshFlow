const express = require('express');
const notificationController = require('../controllers/notificationController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/', notificationController.listNotifications);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch('/:id/read', notificationController.markAsRead);

// Web Push API subscription routes
router.get('/push/vapid-public-key', notificationController.getVapidPublicKey);
router.post('/push/subscribe', notificationController.subscribePush);
router.delete('/push/unsubscribe', notificationController.unsubscribePush);
router.post('/push/test', notificationController.triggerTestPush);

module.exports = router;
