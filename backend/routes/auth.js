const router = require('express').Router();
const ctrl = require('../controllers/authController');
const { limit } = require('../middleware/rateLimit');

const MINUTE = 60 * 1000;
const perIp = limit({ windowMs: 15 * MINUTE, max: 100 });
const signup = limit({ windowMs: 60 * MINUTE, max: 20 });
const failedLogins = limit({
  windowMs: 15 * MINUTE, max: 10, failuresOnly: true,
  key: (req) => `${req.ip}|${String(req.body?.email || '').trim().toLowerCase()}`,
});

router.use(perIp);
router.post('/register', signup, ctrl.register);
router.post('/register/teacher', signup, ctrl.registerTeacher);
router.post('/login', failedLogins, ctrl.login);
router.post('/forgot-password', limit({ windowMs: 15 * MINUTE, max: 5 }), ctrl.forgotPassword);

module.exports = router;
