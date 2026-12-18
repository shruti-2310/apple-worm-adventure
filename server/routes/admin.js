const router = require('express').Router();
const { protect, adminOnly } = require('../middleware/auth');
const { HttpError } = require('../middleware/errors');
const AdOpportunity = require('../models/AdOpportunity');
const RewardTransaction = require('../models/RewardTransaction');
const WalletTransaction = require('../models/WalletTransaction');
const AnalyticsEvent = require('../models/AnalyticsEvent');
const GameSession = require('../models/GameSession');
const User = require('../models/User');
const { getConfig, updateConfig, resetConfig, budgetModel } = require('../services/economyService');
const { startOfUtcDay } = require('../services/rewardEligibility');
const core = require('../services/core');
const CustomLevel = require('../models/CustomLevel');
const customLevels = require('../services/customLevels');

router.use(protect, adminOnly);

const COMPLETED = ['AD_COMPLETED', 'VERIFYING', 'VERIFIED', 'GRANTED'];

async function summary(since) {
  const range = since ? { createdAt: { $gte: since } } : {};
  const [opps, completed, granted, failed, byPlacement, usersWithOpps, coinsIn, coinsOut, coinsAd, activeUsers] = await Promise.all([
    AdOpportunity.countDocuments(range),
    AdOpportunity.countDocuments({ ...range, status: { $in: COMPLETED } }),
    AdOpportunity.countDocuments({ ...range, status: 'GRANTED' }),
    AdOpportunity.countDocuments({ ...range, status: { $in: ['REJECTED', 'EXPIRED'] } }),
    AdOpportunity.aggregate([
      { $match: range },
      { $group: { _id: '$placement', offers: { $sum: 1 }, completed: { $sum: { $cond: [{ $in: ['$status', COMPLETED] }, 1, 0] } }, granted: { $sum: { $cond: [{ $eq: ['$status', 'GRANTED'] }, 1, 0] } } } },
    ]),
    AdOpportunity.distinct('userId', range),
    WalletTransaction.aggregate([{ $match: { ...range, type: { $in: ['CREDIT', 'LEVEL_REWARD', 'AD_REWARD', 'BONUS', 'REVERSAL'] } } }, { $group: { _id: null, v: { $sum: '$amount' } } }]),
    WalletTransaction.aggregate([{ $match: { ...range, type: { $in: ['DEBIT', 'BOOSTER_PURCHASE'] } } }, { $group: { _id: null, v: { $sum: '$amount' } } }]),
    WalletTransaction.aggregate([{ $match: { ...range, type: 'AD_REWARD' } }, { $group: { _id: null, v: { $sum: '$amount' } } }]),
    WalletTransaction.distinct('userId', range),
  ]);
  const [play] = await GameSession.aggregate([
    { $match: range },
    { $group: { _id: null, sessions: { $sum: 1 }, users: { $addToSet: '$userId' }, avgMs: { $avg: { $cond: [{ $ifNull: ['$endTime', false] }, { $subtract: ['$endTime', '$startTime'] }, null] } } } },
  ]);
  const [variants, providers] = await Promise.all([
    GameSession.aggregate([
      { $match: { ...range, variant: { $ne: null } } },
      { $group: { _id: '$variant', sessions: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } }, players: { $addToSet: '$userId' }, coins: { $sum: '$coinsEarned' } } },
      { $sort: { _id: 1 } },
    ]),
    AdOpportunity.aggregate([
      { $match: { ...range, adProvider: { $ne: null } } },
      { $group: { _id: '$adProvider', requested: { $sum: 1 }, granted: { $sum: { $cond: [{ $eq: ['$status', 'GRANTED'] }, 1, 0] } } } },
      { $sort: { _id: 1 } },
    ]),
  ]);
  const rate = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
  const pl = Object.fromEntries(byPlacement.map((p) => [p._id, { offers: p.offers, completed: p.completed, granted: p.granted, conversionPct: rate(p.completed, p.offers) }]));
  return {
    adOpportunities: opps, completedRewardedAds: completed, grantedRewards: granted, failedOrRejectedAds: failed,
    completionRatePct: rate(completed, opps),
    coinsGranted: coinsIn[0]?.v || 0, coinsSpent: coinsOut[0]?.v || 0, coinsGrantedViaAds: coinsAd[0]?.v || 0,
    avgAdsPerUser: usersWithOpps.length ? Math.round((granted / usersWithOpps.length) * 100) / 100 : 0,
    avgRewardPerUser: activeUsers.length ? Math.round((coinsIn[0]?.v || 0) / activeUsers.length) : 0,
    gameSessions: play?.sessions || 0,
    sessionsPerUser: play?.users.length ? Math.round((play.sessions / play.users.length) * 10) / 10 : 0,
    avgSessionSeconds: Math.round((play?.avgMs || 0) / 1000),
    byPlacement: pl,
    variants: variants.map((v) => ({ variant: v._id, players: v.players.length, sessions: v.sessions, completed: v.completed, coins: v.coins })),
    providers: providers.map((p) => ({ provider: p._id, requested: p.requested, granted: p.granted })),
  };
}

router.get('/analytics', async (req, res) => {
  const cfg = await getConfig();
  const [today, allTime, users, events] = await Promise.all([
    summary(startOfUtcDay()),
    summary(null),
    User.countDocuments(),
    AnalyticsEvent.aggregate([{ $group: { _id: '$name', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
  ]);
  const budget = budgetModel(cfg);
  const adCoinLiability = allTime.coinsGrantedViaAds;
  const maxLiability = allTime.grantedRewards * budget.maxCoinsPerAd;
  res.json({ today, allTime, users, events: events.map((e) => ({ name: e._id, count: e.count })), budget: { ...budget, adCoinsGranted: adCoinLiability, maxAllowedCoins: maxLiability, withinBudget: adCoinLiability <= maxLiability || maxLiability === 0 } });
});

router.get('/rewards', async (req, res) => {
  const filter = req.query.status ? { status: String(req.query.status) } : {};
  const rows = await RewardTransaction.find(filter).sort({ createdAt: -1 }).limit(100).populate('userId', 'name email').lean();
  res.json({ rewards: rows.map((r) => ({ id: r._id, user: r.userId?.name, email: r.userId?.email, rewardType: r.rewardType, amount: r.amount, multiplier: r.multiplier, adProvider: r.adProvider, adEventId: r.adEventId, status: r.status, levelId: r.levelId, createdAt: r.createdAt })) });
});

router.get('/economy', async (req, res) => {
  const cfg = await getConfig(true);
  res.json({ config: cfg, budget: budgetModel(cfg) });
});
router.put('/economy', async (req, res) => {
  const cfg = await updateConfig(req.body, req.user.email);
  res.json({ config: cfg, budget: budgetModel(cfg) });
});
router.post('/economy/reset', async (req, res) => {
  const cfg = await resetConfig();
  res.json({ config: cfg, budget: budgetModel(cfg) });
});

// Re-prove a level is solvable using the same solver used at build time.
router.get('/levels/:id/validate', (req, res) => {
  const level = core.getLevel(req.params.id);
  if (!level) throw new HttpError(404, 'Unknown level');
  const r = core.solve(level);
  res.json({ levelId: level.id, solvable: r.solvable, optimalMoves: r.path.length, par: level.par });
});

// ---------- level editor ----------
router.get('/custom-levels', async (req, res) => {
  const rows = await CustomLevel.find().sort({ createdAt: -1 }).limit(200).lean();
  res.json({ levels: rows.map(customLevels.listView) });
});
router.post('/custom-levels', async (req, res) => {
  const doc = await CustomLevel.create({ ...customLevels.validate(req.body), published: req.body.published === true, createdBy: req.user.email });
  res.status(201).json({ level: customLevels.listView(doc) });
});
router.put('/custom-levels/:id', async (req, res) => {
  await customLevels.byId(req.params.id);
  const doc = await CustomLevel.findByIdAndUpdate(req.params.id, { published: req.body?.published === true }, { returnDocument: 'after' });
  res.json({ level: customLevels.listView(doc) });
});
router.delete('/custom-levels/:id', async (req, res) => {
  await customLevels.byId(req.params.id);
  await CustomLevel.deleteOne({ _id: req.params.id });
  res.json({ ok: true });
});

module.exports = router;
