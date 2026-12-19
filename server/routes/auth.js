const router = require('express').Router();
const mailer = require('../services/emailService');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { HttpError } = require('../middleware/errors');
const { JWT_SECRET, JWT_EXPIRES, isProd, ADMIN_EMAIL, GAME_NAME } = require('../config/env');
const { getConfig } = require('../services/economyService');
const { credit } = require('../services/walletService');
const { track } = require('../services/analytics');

const sign = (u) => jwt.sign({ id: u._id }, JWT_SECRET, { expiresIn: JWT_EXPIRES });
const cookieOpts = { httpOnly: true, sameSite: isProd ? 'none' : 'lax', secure: isProd, maxAge: 7 * 24 * 3600 * 1000 };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (typeof name !== 'string' || name.trim().length < 2) throw new HttpError(400, 'Name must be at least 2 characters');
  if (typeof email !== 'string' || !EMAIL.test(email)) throw new HttpError(400, 'Enter a valid email');
  if (typeof password !== 'string' || password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
  if (await User.findOne({ email: email.toLowerCase() })) throw new HttpError(409, 'An account with this email already exists');
  const user = await User.create({
    name: name.trim(), email, passwordHash: await bcrypt.hash(password, 10),
    role: email.toLowerCase() === ADMIN_EMAIL ? 'admin' : 'player',
  });
  const cfg = await getConfig();
  if (cfg.welcomeBonusCoins > 0) await credit(user._id, cfg.welcomeBonusCoins, { type: 'BONUS', source: 'WELCOME', referenceId: 'welcome', description: `Welcome to ${GAME_NAME}` });
  await track(user._id, 'user_registered');
  mailer.send({ to: user.email, template: 'welcome', data: { name: user.name, coins: cfg.welcomeBonusCoins }, userId: user._id });
  const fresh = await User.findById(user._id);
  const token = sign(user);
  res.cookie('token', token, cookieOpts).status(201).json({ token, user: fresh.toPublic() });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  const user = typeof email === 'string' ? await User.findOne({ email: email.toLowerCase() }).select('+passwordHash') : null;
  if (!user || typeof password !== 'string' || !(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(401, 'Invalid email or password');
  const token = sign(user);
  res.cookie('token', token, cookieOpts).json({ token, user: user.toPublic() });
});

router.get('/me', protect, (req, res) => res.json({ user: req.user.toPublic() }));
router.post('/logout', (req, res) => res.clearCookie('token', { ...cookieOpts, maxAge: undefined }).json({ ok: true }));

module.exports = router;
