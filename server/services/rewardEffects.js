const GameSession = require('../models/GameSession');
const User = require('../models/User');
const { HttpError } = require('../middleware/errors');
const { credit } = require('./walletService');
const { applyBestScore, sessionPublic, dailyCoinsFor } = require('./progressService');
const { utcDay, startOfUtcDay } = require('./rewardEligibility');
const { track } = require('./analytics');

/**
 * The ONLY place a rewarded ad changes game/economy state. Amounts are computed here on the server;
 * nothing the browser sends can influence them. Every update is conditional (atomic) so a reward
 * can never be applied twice or applied to a session that is in the wrong state.
 */
/** A revive on a timed level hands back half the clock, plus the real time spent on the fail screen / ad. */
function reviveSeconds(session) {
  const limit = session.initialState?.timeLimit;
  if (!limit) return 0;
  const gap = session.checkpointTimestamp ? Math.max(0, Math.ceil((Date.now() - new Date(session.checkpointTimestamp).getTime()) / 1000)) : 0;
  return gap + Math.ceil(limit / 2);
}

async function applyEffect(user, opp, session, cfg) {
  const a = cfg.rewardedAd;
  const need = () => {
    if (!session) throw new HttpError(409, 'No game session for this reward');
  };
  let out;
  switch (opp.placement) {
    case 'REVIVE': {
      need();
      const s = await GameSession.findOneAndUpdate(
        { _id: session._id, status: 'failed', revivesUsed: { $lt: a.maxRevivesPerLevel } },
        { $set: { status: 'active' }, $inc: { revivesUsed: 1, 'adCounters.REVIVE': 1, timeExtra: reviveSeconds(session) } },
        { returnDocument: 'after' }
      );
      if (!s) throw new HttpError(409, 'Revive is no longer possible');
      out = { rewardType: 'REVIVE', amount: 1, session: sessionPublic(s), checkpointMoves: s.checkpointMoves };
      break;
    }
    case 'EXTRA_MOVES': {
      need();
      const s = await GameSession.findOneAndUpdate(
        { _id: session._id, status: 'out_of_moves' },
        { $set: { status: 'active' }, $inc: { extraMoves: a.extraMoves, 'adCounters.EXTRA_MOVES': 1 } },
        { returnDocument: 'after' }
      );
      if (!s) throw new HttpError(409, 'Extra moves are not available right now');
      out = { rewardType: 'EXTRA_MOVES', amount: a.extraMoves, session: sessionPublic(s) };
      break;
    }
    case 'HINT': {
      need();
      const s = await GameSession.findOneAndUpdate(
        { _id: session._id, status: 'active' },
        { $inc: { hintCredits: 1, 'adCounters.HINT': 1 } },
        { returnDocument: 'after' }
      );
      if (!s) throw new HttpError(409, 'Hints are not available right now');
      out = { rewardType: 'HINT', amount: 1, session: sessionPublic(s) };
      break;
    }
    case 'BOOSTER': {
      need();
      const s = await GameSession.findOneAndUpdate(
        { _id: session._id, status: 'active' },
        { $inc: { undoAllowance: cfg.boosterUndos, boostersUsed: 1, 'adCounters.BOOSTER': 1 } },
        { returnDocument: 'after' }
      );
      if (!s) throw new HttpError(409, 'Booster is not available right now');
      await track(user._id, 'booster_used', { type: 'magic', levelId: s.levelId });
      out = { rewardType: 'BOOSTER', amount: cfg.boosterUndos, session: sessionPublic(s) };
      break;
    }
    case 'DOUBLE_SCORE': {
      need();
      const mult = a.doubleScoreMultiplier;
      const newScore = Math.round(session.finalScore * mult);
      const s = await GameSession.findOneAndUpdate(
        { _id: session._id, status: 'completed', scoreMultiplier: 1 },
        { $set: { scoreMultiplier: mult, finalScore: newScore }, $inc: { 'adCounters.DOUBLE_SCORE': 1 } },
        { returnDocument: 'after' }
      );
      if (!s) throw new HttpError(409, 'Score was already doubled');
      await applyBestScore(user._id, session.levelId, newScore);
      out = { rewardType: 'DOUBLE_SCORE', amount: newScore - session.finalScore, multiplier: mult, session: sessionPublic(s) };
      break;
    }
    case 'DOUBLE_COINS': {
      need();
      const mult = a.doubleCoinsMultiplier;
      const extra = Math.round(session.coinsEarned * (mult - 1));
      if (extra <= 0) throw new HttpError(409, 'Nothing to double');
      const s = await GameSession.findOneAndUpdate(
        { _id: session._id, status: 'completed', coinsMultiplier: 1 },
        { $set: { coinsMultiplier: mult }, $inc: { coinsEarned: extra, 'adCounters.DOUBLE_COINS': 1 } },
        { returnDocument: 'after' }
      );
      if (!s) throw new HttpError(409, 'Coins were already doubled');
      await credit(user._id, extra, { type: 'AD_REWARD', source: 'DOUBLE_COINS', referenceId: `ad:${opp._id}` });
      out = { rewardType: 'DOUBLE_COINS', amount: extra, multiplier: mult, session: sessionPublic(s) };
      break;
    }
    case 'DAILY_REWARD': {
      const today = utcDay();
      const u = await User.findOneAndUpdate(
        { _id: user._id, dailyAdBonusDate: { $ne: today }, lastDailyClaim: { $gte: startOfUtcDay() } },
        { $set: { dailyAdBonusDate: today } }
      );
      if (!u) throw new HttpError(409, 'Daily bonus is not available');
      const coins = dailyCoinsFor(u.dailyStreak, cfg);
      await credit(user._id, coins, { type: 'AD_REWARD', source: 'DAILY_REWARD', referenceId: `ad:${opp._id}` });
      out = { rewardType: 'DAILY_REWARD', amount: coins };
      break;
    }
    case 'COSMETIC_UNLOCK': {
      const u = await User.findOneAndUpdate(
        { _id: user._id, 'cosmetics.adUnlocked': { $ne: opp.itemId } },
        { $push: { 'cosmetics.adUnlocked': opp.itemId } }
      );
      if (!u) throw new HttpError(409, 'Item already unlocked');
      out = { rewardType: 'COSMETIC_UNLOCK', amount: 1, itemId: opp.itemId };
      break;
    }
    default:
      throw new HttpError(400, 'Unknown placement');
  }
  const fresh = await User.findById(user._id);
  return { ...out, balance: fresh.coins, rewardedAdsWatched: fresh.rewardedAdsWatched + 1 };
}

module.exports = { applyEffect };
