const express = require('express');
const cors = require('cors');
const config = require('./config/env');
const { limit } = require('./middleware/rateLimit');

function createApp() {
  const app = express();
  app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' });
    next();
  });
  app.use(cors(config.corsOrigins.length ? { origin: config.corsOrigins } : {}));
  app.use('/api/books', express.json({ limit: '4mb' })); // cover images
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ status: 'LULL PATHAGAR API is running', mode: config.mode }));

  const writes = limit({ windowMs: 15 * 60 * 1000, max: 300 });
  app.use((req, res, next) => (['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? next() : writes(req, res, next)));

  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/account', require('./routes/account'));
  app.use('/api/books', require('./routes/books'));
  app.use('/api/departments', require('./routes/departments'));
  app.use('/api/issues', require('./routes/issues'));
  app.use('/api/reservations', require('./routes/reservations'));
  app.use('/api/billing', require('./routes/billing'));
  app.use('/api/analytics', require('./routes/analytics'));
  app.use('/api/notices', require('./routes/notices'));
  app.use('/api/notifications', require('./routes/notifications'));
  app.use('/api/book-requests', require('./routes/bookRequests'));
  app.use('/api/dashboard', require('./routes/dashboard'));
  app.use('/api/admin', require('./routes/admin'));
  if (config.isDemo) app.use('/api/demo', require('./routes/demo'));

  app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.status && err.status < 500) {
      const message = err.type === 'entity.too.large' ? 'That upload is too large'
        : err.type === 'entity.parse.failed' ? 'Invalid request body' : err.message;
      return res.status(err.status).json({ error: message, ...err.extra });
    }
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That record already exists' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server' });
  });
  return app;
}

module.exports = { createApp };
