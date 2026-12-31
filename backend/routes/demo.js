// Mounted only when APP_MODE=demo.
const router = require('express').Router();
const config = require('../config/env');
const { DEMO_ACCOUNTS } = require('../config/constants');

router.get('/accounts', (req, res) => res.json({
  accounts: Object.values(DEMO_ACCOUNTS).map(({ role, email, password }) => ({ role, email, password })),
  teacher_code: config.teacherCode,
}));

module.exports = router;
