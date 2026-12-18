const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const env = require('./config/env');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errors');

function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());
  app.use(rateLimit({ windowMs: 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false }));
  const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false });

  app.get('/', (req, res) => res.json({ name: env.GAME_NAME, status: 'ok' }));
  app.use('/api/auth', authLimiter, require('./routes/auth'));
  app.use('/api/games', require('./routes/games'));
  app.use('/api/cosmetics', require('./routes/cosmetics'));
  app.use('/api', require('./routes/extras'));
  app.use('/api/rewards', require('./routes/rewards'));
  app.use('/api/ads', require('./routes/ads'));
  app.use('/api/admin', require('./routes/admin'));
  app.use('/api', require('./routes/misc'));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };

if (require.main === module) {
  connectDB()
    .then(() => createApp().listen(env.PORT, () => console.log(`${env.GAME_NAME} API on :${env.PORT}`)))
    .catch((e) => {
      console.error('Failed to start:', e.message);
      process.exit(1);
    });
}
