const AdOpportunity = require('../models/AdOpportunity');
const cosmetics = require('../config/cosmetics');

const FLAG = {
  REVIVE: 'reviveEnabled', DOUBLE_SCORE: 'doubleScoreEnabled', DOUBLE_COINS: 'doubleCoinsEnabled',
  EXTRA_MOVES: 'extraMovesEnabled', HINT: 'hintEnabled', BOOSTER: 'boosterEnabled', DAILY_REWARD: 'dailyRewardEnabled',
  COSMETIC_UNLOCK: 'cosmeticEnabled',
};
const utcDay = (d = new Date()) => d.toISOString().slice(0, 10);
const startOfUtcDay = () => new Date(utcDay() + 'T00:00:00.000Z');
const counter = (s, p) => (s?.adCounters && s.adCounters[p]) || 0;

// Per-placement, per-level rules. Returns a state string or null when the context is fine.
function contextState(placement, session, user, a, itemId) {
  if (placement === 'COSMETIC_UNLOCK') {
    const hit = cosmetics.findByKey(itemId);
    if (!hit) return ['NOT_APPLICABLE', 'Pick an item in the Wardrobe'];
    if (hit.item.unlock.type !== 'ad') return ['NOT_APPLICABLE', 'This item unlocks another way'];
    if (cosmetics.owned(user, hit.kind, hit.item)) return ['COMPLETED', 'Already unlocked'];
    return null;
  }
  if (placement === 'DAILY_REWARD') {
    if (utcDay(user.lastDailyClaim || new Date(0)) !== utcDay()) return ['NOT_APPLICABLE', 'Claim today\'s daily reward first'];
    if (user.dailyAdBonusDate === utcDay()) return ['COMPLETED', 'Daily bonus already doubled today'];
    return null;
  }
  if (!session) return ['NOT_APPLICABLE', 'Available while playing a level'];
  const s = session;
  switch (placement) {
    case 'REVIVE':
      if (s.status !== 'failed') return ['NOT_APPLICABLE', 'Available after a level failure'];
      if (s.revivesUsed >= a.maxRevivesPerLevel) return ['LIMIT_REACHED', 'Revive limit reached for this level'];
      return null;
    case 'EXTRA_MOVES':
      if (s.status !== 'out_of_moves') return ['NOT_APPLICABLE', 'Available when you run out of moves'];
      if (counter(s, 'EXTRA_MOVES') >= a.maxExtraMovesPerLevel) return ['LIMIT_REACHED', 'Extra-moves limit reached for this level'];
      return null;
    case 'DOUBLE_SCORE':
      if (s.status !== 'completed') return ['NOT_APPLICABLE', 'Available after completing a level'];
      if (s.daily || s.custom) return ['NOT_APPLICABLE', 'This run is not ranked'];
      if (s.scoreMultiplier > 1 || counter(s, 'DOUBLE_SCORE') >= a.maxDoubleScorePerLevel) return ['COMPLETED', 'Score already doubled'];
      return null;
    case 'DOUBLE_COINS':
      if (s.status !== 'completed') return ['NOT_APPLICABLE', 'Available after completing a level'];
      if (s.custom) return ['NOT_APPLICABLE', 'Community levels pay no coins'];
      if (s.daily && !s.coinsEarned) return ['COMPLETED', 'Today\'s challenge reward was already claimed'];
      if (s.coinsMultiplier > 1 || counter(s, 'DOUBLE_COINS') >= a.maxDoubleCoinsPerLevel) return ['COMPLETED', 'Coins already doubled'];
      return null;
    case 'HINT':
      if (s.status !== 'active') return ['NOT_APPLICABLE', 'Available while playing'];
      if (counter(s, 'HINT') >= a.maxHintAdsPerLevel) return ['LIMIT_REACHED', 'Free-hint limit reached for this level'];
      return null;
    case 'BOOSTER':
      if (s.status !== 'active') return ['NOT_APPLICABLE', 'Available while playing'];
      if (counter(s, 'BOOSTER') >= a.maxBoosterAdsPerLevel) return ['LIMIT_REACHED', 'Booster limit reached for this level'];
      return null;
    default:
      return ['NOT_APPLICABLE', 'Unknown placement'];
  }
}

async function usage(userId, sessionId) {
  const hourAgo = new Date(Date.now() - 3600 * 1000);
  const granted = { userId, status: 'GRANTED' };
  const [day, hour, inSession, last] = await Promise.all([
    AdOpportunity.countDocuments({ ...granted, grantedAt: { $gte: startOfUtcDay() } }),
    AdOpportunity.countDocuments({ ...granted, grantedAt: { $gte: hourAgo } }),
    sessionId ? AdOpportunity.countDocuments({ ...granted, sessionId }) : 0,
    AdOpportunity.findOne({ userId, adCompletedAt: { $ne: null } }).sort({ adCompletedAt: -1 }).lean(),
  ]);
  return { day, hour, inSession, lastCompletedAt: last?.adCompletedAt || null };
}

/** Global rules (flags, daily/hourly/session caps, cooldown) + context rules. */
async function evaluate(user, placement, session, cfg, preloadedUsage, itemId) {
  const a = cfg.rewardedAd;
  const base = { placement };
  if (!a.enabled || !a[FLAG[placement]]) return { ...base, state: 'DISABLED', reason: 'This reward is currently turned off' };
  const ctx = contextState(placement, session, user, a, itemId);
  if (ctx) return { ...base, state: ctx[0], reason: ctx[1] };
  const u = preloadedUsage || (await usage(user._id, session?._id));
  const L = a.limits;
  const remainingToday = Math.max(0, L.maxRewardedPerDay - u.day);
  if (u.day >= L.maxRewardedPerDay) return { ...base, state: 'LIMIT_REACHED', reason: 'Daily rewarded-ad limit reached', remainingToday };
  if (u.hour >= L.maxRewardedPerHour) return { ...base, state: 'LIMIT_REACHED', reason: 'Hourly rewarded-ad limit reached', remainingToday };
  if (session && u.inSession >= L.maxRewardedPerSession) return { ...base, state: 'LIMIT_REACHED', reason: 'Session rewarded-ad limit reached', remainingToday };
  if (u.lastCompletedAt) {
    const availableAt = new Date(new Date(u.lastCompletedAt).getTime() + L.minSecondsBetweenRewardedAds * 1000);
    if (availableAt > new Date()) return { ...base, state: 'COOLDOWN', reason: 'Please wait before the next ad', availableAt, remainingToday };
  }
  return { ...base, state: 'AVAILABLE', remainingToday };
}

module.exports = { evaluate, usage, utcDay, startOfUtcDay };
