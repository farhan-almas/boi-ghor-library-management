const router = require('express').Router();
const ctrl = require('../controllers/bookRequestsController');
const { authenticate, requireTeacher } = require('../middleware/auth');

router.use(authenticate, requireTeacher);
router.get('/mine', ctrl.mine);
router.post('/', ctrl.create);

module.exports = router;
