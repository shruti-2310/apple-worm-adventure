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

// Preview an email template (rendered with sample data) so admins can check the wording.
router.get('/email-preview/:name', (req, res) => {
  const emailService = require('../services/emailService');
  if (!emailService.templates.includes(req.params.name)) throw new HttpError(404, 'Unknown template');
  const m = emailService.render(req.params.name, { name: 'Sample', coins: 100, rewardType: 'DOUBLE_COINS', amount: 200, balance: 2850 });
  res.json({ templates: emailService.templates, ...m });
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

// ---------- dashboard and management lists (read-only) ----------
const UserAchievement = require('../models/UserAchievement');
const DAY = 24 * 3600 * 1000;
const dayKey = (d) => new Date(d).toISOString().slice(0, 10);

router.get('/dashboard', async (req, res) => {
  const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
  const since = new Date(Date.now() - days * DAY);
  const cfg = await getConfig();
  const budget = budgetModel(cfg);
  const [total, joinedBefore, joined, activeIds, top, sessionAgg, granted, recentUsers, recentWallet, recentSessions, sources] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ createdAt: { $lt: since } }),
    User.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, n: { $sum: 1 } } }]),
    GameSession.distinct('userId', { createdAt: { $gte: since } }),
    User.find({ role: 'player' }).sort({ totalScore: -1 }).limit(3).select('name totalScore totalStars').lean(),
    GameSession.aggregate([{ $match: { createdAt: { $gte: since }, endTime: { $ne: null } } }, { $group: { _id: null, avgMs: { $avg: { $subtract: ['$endTime', '$startTime'] } } } }]),
    AdOpportunity.countDocuments({ status: 'GRANTED' }),
    User.find().sort({ createdAt: -1 }).limit(4).select('name createdAt').lean(),
    WalletTransaction.find().sort({ createdAt: -1 }).limit(4).populate('userId', 'name').lean(),
    GameSession.find({ status: 'completed' }).sort({ endTime: -1 }).limit(4).populate('userId', 'name').lean(),
    WalletTransaction.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: '$type', amount: { $sum: '$amount' } } }]),
  ]);
  const per = Object.fromEntries(joined.map((j) => [j._id, j.n]));
  let running = joinedBefore;
  const growth = Array.from({ length: days }, (_, i) => { const k = dayKey(Date.now() - (days - 1 - i) * DAY); running += per[k] || 0; return { day: k, players: running }; });
  const activity = [
    ...recentUsers.map((u) => ({ at: u.createdAt, icon: 'user', title: 'New player registered', text: u.name + ' joined the game' })),
    ...recentWallet.map((w) => ({ at: w.createdAt, icon: 'coin', title: w.amount >= 0 && !/DEBIT|BOOSTER/.test(w.type) ? 'Coins credited' : 'Coins spent', text: (w.userId?.name || 'Player') + ': ' + (w.description || w.source) + ' (' + w.amount + ')' })),
    ...recentSessions.map((x) => ({ at: x.endTime, icon: 'trophy', title: 'Level completed', text: (x.userId?.name || 'Player') + ' finished level ' + x.levelId })),
  ].filter((a) => a.at).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 6);
  const rewardsIn = sources.filter((x) => ['LEVEL_REWARD', 'BONUS', 'CREDIT'].includes(x._id)).reduce((n, x) => n + x.amount, 0);
  const adIn = sources.filter((x) => x._id === 'AD_REWARD').reduce((n, x) => n + x.amount, 0);
  const spent = sources.filter((x) => ['DEBIT', 'BOOSTER_PURCHASE'].includes(x._id)).reduce((n, x) => n + x.amount, 0);
  res.json({
    days, totalPlayers: total, newPlayers: joined.reduce((n, j) => n + j.n, 0), activePlayers: activeIds.length,
    avgSessionMinutes: Math.round(((sessionAgg[0]?.avgMs || 0) / 60000) * 10) / 10,
    estimatedAdRevenueUsd: Math.round(granted * budget.revenuePerAdUsd * 100) / 100, grantedAds: granted,
    growth, topPlayers: top.map((p) => ({ name: p.name, score: p.totalScore, stars: p.totalStars })), activity,
    coinFlow: { rewards: rewardsIn, ads: adIn, spent },
  });
});

const escapeRx = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, (c) => '\\' + c);
router.get('/players', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const rx = new RegExp(escapeRx(q), 'i');
  const filter = q ? { $or: [{ name: rx }, { email: rx }] } : {};
  const rows = await User.find(filter).sort({ createdAt: -1 }).limit(100).select('name email role coins totalStars totalScore currentLevel completedLevels createdAt').lean();
  res.json({ total: await User.countDocuments(), players: rows.map((u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, coins: u.coins, stars: u.totalStars, score: u.totalScore, level: u.currentLevel, completed: u.completedLevels, joined: u.createdAt })) });
});

router.get('/sessions', async (req, res) => {
  const rows = await GameSession.find().sort({ createdAt: -1 }).limit(100).populate('userId', 'name').select('userId levelId status movesCount finalScore stars coinsEarned startTime endTime daily custom').lean();
  res.json({ sessions: rows.map((x) => ({ id: x._id, player: x.userId?.name, levelId: x.daily ? 'daily' : x.custom ? 'custom' : x.levelId, status: x.status, moves: x.movesCount, score: x.finalScore, stars: x.stars, coins: x.coinsEarned, started: x.startTime, seconds: x.endTime ? Math.round((new Date(x.endTime) - new Date(x.startTime)) / 1000) : null })) });
});

router.get('/wallet', async (req, res) => {
  const rows = await WalletTransaction.find().sort({ createdAt: -1 }).limit(100).populate('userId', 'name').lean();
  res.json({ transactions: rows.map((w) => ({ id: w._id, player: w.userId?.name, type: w.type, amount: w.amount, balanceAfter: w.balanceAfter, source: w.source, description: w.description, at: w.createdAt })) });
});

router.get('/ads', async (req, res) => {
  const rows = await AdOpportunity.find().sort({ createdAt: -1 }).limit(100).populate('userId', 'name').lean();
  res.json({ ads: rows.map((a) => ({ id: a._id, player: a.userId?.name, placement: a.placement, status: a.status, provider: a.adProvider, rejectReason: a.rejectReason, at: a.createdAt })) });
});

router.get('/achievements', async (req, res) => {
  const [rows, users] = await Promise.all([UserAchievement.aggregate([{ $group: { _id: '$key', unlocked: { $sum: 1 } } }]), User.countDocuments()]);
  res.json({ players: users, achievements: rows.map((r) => ({ key: r._id, unlocked: r.unlocked })) });
});

module.exports = router;
