const router = require('express').Router();
const admin = require('../controllers/adminController');
const billing = require('../controllers/billingController');
const requests = require('../controllers/bookRequestsController');
const { authenticate, requireAdmin } = require('../middleware/auth');

router.use(authenticate, requireAdmin);
router.get('/users', admin.getUsers);
router.put('/users/:id', admin.updateUser);
router.put('/users/:id/status', admin.setUserStatus);
router.get('/authors', admin.getAuthors);
router.post('/authors', admin.createAuthor);
router.put('/authors/:id', admin.updateAuthor);
router.get('/fines', billing.listFines);
router.put('/fines/:id/pay', billing.markPaid);
router.get('/book-requests', requests.listAll);
router.put('/book-requests/:id', requests.review);
router.get('/settings', admin.getSettings);

module.exports = router;
