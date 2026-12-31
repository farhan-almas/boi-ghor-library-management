const router = require('express').Router();
const ctrl = require('../controllers/notificationsController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);
router.get('/', ctrl.list);
router.put('/read', ctrl.markAllRead);
router.put('/:id/read', ctrl.markRead);

module.exports = router;
