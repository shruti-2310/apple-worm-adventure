const crypto = require('crypto');
const router = require('express').Router();
const { HttpError } = require('../middleware/errors');
const { protect } = require('../middleware/auth');
const User = require('../models/User');
const GameSession = require('../models/GameSession');
const WalletTransaction = require('../models/WalletTransaction');
const UserAchievement = require('../models/UserAchievement');
const achievements = require('../services/achievementService');
const { getConfig, publicConfig } = require('../services/economyService');
const { GAME_NAME } = require('../config/env');
const core = require('../services/core');
const CustomLevel = require('../models/CustomLevel');
const customLevels = require('../services/customLevels');
const { activeEvent } = require('../config/events');

router.get('/meta', (req, res) => res.json({ gameName: GAME_NAME, levels: core.TOTAL_LEVELS }));
router.get('/events', async (req, res) => {
  const cfg = await getConfig();
  const e = cfg.seasonalEvents.enabled ? activeEvent() : null;
  res.json({ event: e && { id: e.id, name: e.name, endsOn: e.to, bonusPercent: cfg.seasonalEvents.bonusPercent } });
});
router.get('/levels/custom', protect, async (req, res) => {
  const rows = await CustomLevel.find({ published: true }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ levels: rows.map(customLevels.listView) });
});
router.get('/levels/custom/:id', protect, async (req, res) => {
  const doc = await customLevels.byId(req.params.id);
  if (!doc.published && req.user.role !== 'admin') throw new HttpError(404, 'Unknown custom level');
  res.json({ level: customLevels.toLevel(doc) });
});
router.get('/economy/config', async (req, res) => res.json(publicConfig(await getConfig())));

router.get('/wallet', protect, async (req, res) => {
  const tx = await WalletTransaction.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(80).lean();
  const fresh = await User.findById(req.user._id);
  res.json({ balance: fresh.coins, transactions: tx.map((t) => ({ id: t._id, type: t.type, amount: t.amount, balanceBefore: t.balanceBefore, balanceAfter: t.balanceAfter, source: t.source, description: t.description, createdAt: t.createdAt })) });
});

router.get('/achievements', protect, async (req, res) => {
  const mine = await UserAchievement.find({ userId: req.user._id }).lean();
  const at = Object.fromEntries(mine.map((m) => [m.key, m.unlockedAt]));
  res.json({ achievements: achievements.publicDefs().map((d) => ({ ...d, unlocked: !!at[d.key], unlockedAt: at[d.key] || null, progress: achievements.progressFor(req.user, d.key) })) });
});

router.get('/leaderboard', protect, async (req, res) => {
  const period = ['weekly', 'monthly', 'friends'].includes(req.query.period) ? req.query.period : 'all';
  const limit = Math.min(Number(req.query.limit) || 25, 100);
  let rows;
  if (period === 'all' || period === 'friends') {
    const circle = period === 'friends' ? { _id: { $in: [req.user._id, ...(req.user.friends || [])] } } : { totalScore: { $gt: 0 } };
    rows = await User.find(circle).sort({ totalScore: -1, _id: 1 }).limit(100).lean();
    rows = rows.map((u) => ({ userId: String(u._id), player: u.name, score: u.totalScore, stars: u.totalStars, levels: u.completedLevels }));
  } else {
    const since = new Date(Date.now() - (period === 'monthly' ? 30 : 7) * 86400000);
    const agg = await GameSession.aggregate([
      { $match: { status: 'completed', daily: null, custom: null, endTime: { $gte: since } } },
      { $group: { _id: { u: '$userId', l: '$levelId' }, best: { $max: '$finalScore' }, stars: { $max: '$stars' } } },
      { $group: { _id: '$_id.u', score: { $sum: '$best' }, stars: { $sum: '$stars' }, levels: { $sum: 1 } } },
      { $sort: { score: -1 } },
      { $limit: 100 },
    ]);
    const users = await User.find({ _id: { $in: agg.map((a) => a._id) } }).select('name').lean();
    const name = Object.fromEntries(users.map((u) => [String(u._id), u.name]));
    rows = agg.map((a) => ({ userId: String(a._id), player: name[String(a._id)] || 'Player', score: a.score, stars: a.stars, levels: a.levels }));
  }
  rows = rows.map((r, i) => ({ ...r, rank: i + 1 }));
  const me = rows.find((r) => r.userId === String(req.user._id));
  let myRank = me?.rank || null;
  let myScore = me?.score ?? (period === 'all' ? req.user.totalScore : 0);
  if (!myRank && period === 'all' && req.user.totalScore > 0) myRank = (await User.countDocuments({ totalScore: { $gt: req.user.totalScore } })) + 1;
  res.json({ period, leaderboard: rows.slice(0, limit), me: { rank: myRank, score: myScore, player: req.user.name } });
});

// Friends: each player has a random share code; adding a code makes you friends both ways (each sees the other on their board).
async function friendCodeOf(user) {
  if (user.friendCode) return user.friendCode;
  const code = crypto.randomBytes(4).toString('hex').toUpperCase();
  await User.updateOne({ _id: user._id, friendCode: null }, { $set: { friendCode: code } });
  return (await User.findById(user._id)).friendCode;
}
router.get('/friends', protect, async (req, res) => {
  const list = await User.find({ _id: { $in: req.user.friends || [] } }).select('name totalScore').lean();
  res.json({ code: await friendCodeOf(req.user), friends: list.map((f) => ({ id: f._id, name: f.name, score: f.totalScore })) });
});
router.post('/friends', protect, async (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const other = /^[0-9A-F]{8}$/.test(code) ? await User.findOne({ friendCode: code }) : null;
  if (!other) throw new HttpError(404, 'No player with that friend code');
  if (String(other._id) === String(req.user._id)) throw new HttpError(400, 'That is your own code');
  await User.updateOne({ _id: req.user._id }, { $addToSet: { friends: other._id } });
  await User.updateOne({ _id: other._id }, { $addToSet: { friends: req.user._id } });
  res.json({ name: other.name });
});
router.delete('/friends/:id', protect, async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $pull: { friends: req.params.id } }).catch(() => {});
  await User.updateOne({ _id: req.params.id }, { $pull: { friends: req.user._id } }).catch(() => {});
  res.json({ ok: true });
});

module.exports = router;
