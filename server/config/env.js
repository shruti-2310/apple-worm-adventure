require('dotenv').config();

const isProd = process.env.NODE_ENV === 'production';

// Single backend source of truth for the game name (never hardcode it in other files).
const GAME_NAME = process.env.GAME_NAME || 'APPLE WORM ADVENTURE';

const JWT_SECRET = process.env.JWT_SECRET || (isProd ? '' : 'dev-only-insecure-secret-change-me');
if (!JWT_SECRET) throw new Error('JWT_SECRET must be set in production');

module.exports = {
  GAME_NAME,
  isProd,
  PORT: Number(process.env.PORT) || 5000,
  MONGODB_URI: process.env.MONGODB_URI || process.env.MONGO_URI || '',
  JWT_SECRET,
  JWT_EXPIRES: process.env.JWT_EXPIRES || '7d',
  CLIENT_ORIGIN: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  ADMIN_EMAIL: (process.env.ADMIN_EMAIL || '').toLowerCase(),
  AD_PROVIDER: process.env.AD_PROVIDER || 'mock',
  // Secret shared with the ad provider for reward-event signatures (server-side verification).
  AD_PROVIDER_SECRET: process.env.AD_PROVIDER_SECRET || JWT_SECRET + ':ads',
};
