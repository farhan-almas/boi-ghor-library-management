const router = require('express').Router();
const ctrl = require('../controllers/accountController');
const { authenticate } = require('../middleware/auth');
const { limit } = require('../middleware/rateLimit');

const passwordAttempts = limit({ windowMs: 15 * 60 * 1000, max: 10, failuresOnly: true, key: (req) => req.user.user_id });

router.use(authenticate);
router.get('/me', ctrl.me);
router.put('/profile', ctrl.updateProfile);
router.put('/password', passwordAttempts, ctrl.changePassword);

module.exports = router;
