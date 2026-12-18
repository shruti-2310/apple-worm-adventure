// Missions + Spin & Win (server-authoritative; every coin goes through the wallet ledger).
const crypto = require('crypto');
const router = require('express').Router();
const { protect } = require('../middleware/auth');
const { HttpError } = require('../middleware/errors');
const User = require('../models/User');
const { credit } = require('../services/walletService');
const { track } = require('../services/analytics');
const { utcDay } = require('../services/rewardEligibility');
const { MISSIONS } = require('../config/missions');
const { SEGMENTS, TOTAL_WEIGHT } = require('../config/spin');

router.use(['/missions', '/spin'], protect);

const value = (u, metric) => Number(u[metric] || 0);

router.get('/missions', async (req, res) => {
  const u = await User.findById(req.user._id);
  const claimed = new Set(u.missionsClaimed || []);
  res.json({
    missions: MISSIONS.map((m) => {
      const have = Math.min(value(u, m.metric), m.target);
      return { id: m.id, title: m.title, coins: m.coins, have, need: m.target, claimed: claimed.has(m.id), claimable: !claimed.has(m.id) && have >= m.target };
    }),
  });
});

router.post('/missions/:id/claim', async (req, res) => {
  const m = MISSIONS.find((x) => x.id === req.params.id);
  if (!m) throw new HttpError(404, 'Unknown mission');
  const u = await User.findById(req.user._id);
  if (value(u, m.metric) < m.target) throw new HttpError(400, 'Mission is not complete yet');
  // Atomic: only the first request can add the id to missionsClaimed.
  const first = await User.findOneAndUpdate({ _id: u._id, missionsClaimed: { $ne: m.id } }, { $push: { missionsClaimed: m.id } });
  if (!first) throw new HttpError(409, 'Mission reward already claimed');
  const after = await credit(u._id, m.coins, { type: 'BONUS', source: 'MISSION', referenceId: `mission:${m.id}`, description: m.title });
  await track(u._id, 'mission_claimed', { id: m.id, coins: m.coins });
  res.json({ coins: m.coins, balance: after.coins });
});

router.get('/spin', async (req, res) => {
  const u = await User.findById(req.user._id);
  res.json({ segments: SEGMENTS.map((s) => ({ coins: s.coins })), canSpin: u.lastSpinDate !== utcDay() });
});

router.post('/spin/play', async (req, res) => {
  const day = utcDay();
  // Atomic: one spin per UTC day, even with concurrent requests.
  const ok = await User.findOneAndUpdate({ _id: req.user._id, lastSpinDate: { $ne: day } }, { $set: { lastSpinDate: day } });
  if (!ok) throw new HttpError(429, 'You already spun today. Come back tomorrow!');
  let roll = crypto.randomInt(TOTAL_WEIGHT);
  let index = 0;
  for (let i = 0; i < SEGMENTS.length; i++) {
    if (roll < SEGMENTS[i].weight) { index = i; break; }
    roll -= SEGMENTS[i].weight;
  }
  const coins = SEGMENTS[index].coins;
  const after = await credit(req.user._id, coins, { type: 'BONUS', source: 'SPIN', referenceId: `spin:${req.user._id}:${day}`, description: 'Spin & Win' });
  await track(req.user._id, 'spin_played', { coins });
  res.json({ index, coins, balance: after.coins });
});

module.exports = router;
