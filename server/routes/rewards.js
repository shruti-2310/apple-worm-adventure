const router = require('express').Router();
const { protect } = require('../middleware/auth');
const { HttpError } = require('../middleware/errors');
const ads = require('../services/ads/rewardedAdService');
const RewardTransaction = require('../models/RewardTransaction');
const WalletTransaction = require('../models/WalletTransaction');
const User = require('../models/User');
const AdOpportunity = require('../models/AdOpportunity');
const { PLACEMENTS } = AdOpportunity;
const { getConfig, publicConfig } = require('../services/economyService');
const { evaluate, usage, utcDay } = require('../services/rewardEligibility');
const { dailyCoinsFor } = require('../services/progressService');
const { credit } = require('../services/walletService');
const { track } = require('../services/analytics');
const achievements = require('../services/achievementService');

router.use(protect);
const checkPlacement = (p) => {
  if (!PLACEMENTS.includes(p)) throw new HttpError(400, 'Unknown placement');
  return p;
};

// opportunity -> request -> (provider) -> verify -> claim
router.post('/ad/opportunity', async (req, res) => {
  const { opportunity, eligibility } = await ads.offer(req.user, checkPlacement(req.body?.placement), req.body?.sessionId, typeof req.body?.itemId === 'string' ? req.body.itemId : null);
  res.json({ opportunityId: opportunity?._id || null, expiresAt: opportunity?.expiresAt, eligibility });
});
router.post('/ad/request', async (req, res) => {
  const opp = await ads.request(req.user, req.body?.opportunityId);
  res.json({ opportunityId: opp._id, status: opp.status, provider: opp.adProvider });
});
router.post('/ad/verify', async (req, res) => {
  const opp = await ads.verify(req.user, req.body || {});
  res.json({ opportunityId: opp._id, status: opp.status });
});
router.post('/ad/claim', async (req, res) => {
  const result = await ads.claim(req.user, req.body?.opportunityId);
  res.json({ granted: true, ...result, achievements: await achievements.evaluate(req.user._id) });
});

router.get('/balance', async (req, res) => res.json({ balance: (await User.findById(req.user._id)).coins }));

router.get('/history', async (req, res) => {
  const rows = await RewardTransaction.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(60).lean();
  res.json({ history: rows.map((r) => ({ id: r._id, rewardType: r.rewardType, amount: r.amount, multiplier: r.multiplier, source: r.source, status: r.status, levelId: r.levelId, createdAt: r.createdAt })) });
});

// Reward Center: eligibility for every placement, with cooldowns/caps.
router.get('/center', async (req, res) => {
  const cfg = await getConfig();
  const u = await usage(req.user._id, null);
  const L = cfg.rewardedAd.limits;
  const placements = [];
  for (const p of PLACEMENTS) placements.push(await evaluate(req.user, p, null, cfg, u));
  res.json({
    placements,
    usage: { today: u.day, dailyCap: L.maxRewardedPerDay, thisHour: u.hour, hourlyCap: L.maxRewardedPerHour },
    cooldownUntil: u.lastCompletedAt ? new Date(new Date(u.lastCompletedAt).getTime() + L.minSecondsBetweenRewardedAds * 1000) : null,
    economy: publicConfig(cfg),
  });
});

// Daily streak reward (server decides the amount; flat after day 7, no exponential growth).
router.get('/daily', async (req, res) => {
  const cfg = await getConfig();
  const today = utcDay();
  const claimed = req.user.lastDailyClaim && utcDay(req.user.lastDailyClaim) === today;
  const next = claimed ? req.user.dailyStreak + 1 : (req.user.lastDailyClaim && utcDay(new Date(req.user.lastDailyClaim.getTime() + 86400000)) === today ? req.user.dailyStreak + 1 : 1);
  res.json({ claimedToday: !!claimed, streak: req.user.dailyStreak, bestStreak: req.user.bestStreak, todayCoins: dailyCoinsFor(claimed ? req.user.dailyStreak : next, cfg), table: cfg.dailyRewardCoins, adBonusClaimed: req.user.dailyAdBonusDate === today });
});
router.post('/daily/claim', async (req, res) => {
  const cfg = await getConfig();
  const today = utcDay();
  const yesterday = utcDay(new Date(Date.now() - 86400000));
  const last = req.user.lastDailyClaim ? utcDay(req.user.lastDailyClaim) : null;
  if (last === today) throw new HttpError(409, 'Daily reward already claimed');
  const streak = last === yesterday ? req.user.dailyStreak + 1 : 1;
  const upd = await User.findOneAndUpdate(
    { _id: req.user._id, lastDailyClaim: req.user.lastDailyClaim },
    { $set: { lastDailyClaim: new Date(), dailyStreak: streak }, $max: { bestStreak: streak } }
  );
  if (!upd) throw new HttpError(409, 'Daily reward already claimed');
  const coins = dailyCoinsFor(streak, cfg);
  const fresh = await credit(req.user._id, coins, { type: 'BONUS', source: 'DAILY_REWARD', referenceId: `daily:${today}` });
  await track(req.user._id, 'daily_reward_claimed', { streak, coins });
  res.json({ coins, streak, balance: fresh.coins });
});

module.exports = router;
