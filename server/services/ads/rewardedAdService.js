const AdOpportunity = require('../../models/AdOpportunity');
const RewardTransaction = require('../../models/RewardTransaction');
const GameSession = require('../../models/GameSession');
const User = require('../../models/User');
const { HttpError } = require('../../middleware/errors');
const { getConfig } = require('../economyService');
const { evaluate } = require('../rewardEligibility');
const { applyEffect } = require('../rewardEffects');
const { getProvider, chooseProvider } = require('./adService');
const { track } = require('../analytics');

const slug = (p) => p.toLowerCase();
const REQUEST_EVENT = { REVIVE: 'revive', DOUBLE_SCORE: 'double_score', DOUBLE_COINS: 'double_coins', EXTRA_MOVES: 'extra_moves', HINT: 'hint', BOOSTER: 'booster', DAILY_REWARD: 'daily_reward', COSMETIC_UNLOCK: 'cosmetic_unlock' };

async function loadSession(user, sessionId) {
  if (!sessionId) return null;
  const s = await GameSession.findById(sessionId);
  if (!s || String(s.userId) !== String(user._id)) throw new HttpError(403, 'Not your game session');
  return s;
}

async function loadOpp(user, id) {
  const opp = await AdOpportunity.findById(id);
  if (!opp || String(opp.userId) !== String(user._id)) throw new HttpError(404, 'Ad opportunity not found');
  return opp;
}

async function expireIfNeeded(opp) {
  if (opp.expiresAt < new Date() && !['GRANTED', 'REJECTED', 'EXPIRED'].includes(opp.status)) {
    opp.status = 'EXPIRED';
    await opp.save();
    throw new HttpError(410, 'This ad offer expired. Please try again.');
  }
}

/** Step 1: an opportunity exists (the offer was shown). Re-uses a live OFFERED one to avoid inflating counts. */
async function offer(user, placement, sessionId, itemId = null) {
  const cfg = await getConfig();
  const session = await loadSession(user, sessionId);
  const elig = await evaluate(user, placement, session, cfg, undefined, itemId);
  if (elig.state !== 'AVAILABLE' && elig.state !== 'COOLDOWN') return { opportunity: null, eligibility: elig };
  let opp = await AdOpportunity.findOne({ userId: user._id, sessionId: session?._id || null, placement, itemId: itemId || null, status: { $in: ['OFFERED', 'REQUESTED'] }, expiresAt: { $gt: new Date() } });
  if (!opp) {
    opp = await AdOpportunity.create({
      userId: user._id, sessionId: session?._id || null, levelId: session?.levelId ?? null, placement, itemId: itemId || null,
      expiresAt: new Date(Date.now() + cfg.rewardedAd.opportunityTtlSeconds * 1000),
    });
    await track(user._id, `${slug(REQUEST_EVENT[placement])}_offered`, { placement, levelId: opp.levelId });
  }
  return { opportunity: opp, eligibility: elig };
}

/** Step 2: user pressed "Watch ad" -> eligibility is enforced NOW (caps, cooldown, per-level limits). */
async function request(user, opportunityId) {
  const opp = await loadOpp(user, opportunityId);
  await expireIfNeeded(opp);
  if (!['OFFERED', 'REQUESTED'].includes(opp.status)) throw new HttpError(409, `Opportunity is ${opp.status}`);
  const cfg = await getConfig();
  const session = await loadSession(user, opp.sessionId);
  const elig = await evaluate(user, opp.placement, session, cfg, undefined, opp.itemId);
  if (elig.state !== 'AVAILABLE') {
    await track(user._id, 'reward_rejected', { placement: opp.placement, reason: elig.state });
    throw new HttpError(429, elig.reason || 'Reward not available', { eligibility: elig });
  }
  opp.status = 'REQUESTED';
  opp.adProvider = chooseProvider(cfg).name;
  await opp.save();
  await track(user._id, `${slug(REQUEST_EVENT[opp.placement])}_requested`, { levelId: opp.levelId });
  return opp;
}

/** Provider events (the mock provider drives these through /api/ads/mock/*). */
async function adStarted(user, opportunityId) {
  const opp = await loadOpp(user, opportunityId);
  await expireIfNeeded(opp);
  const upd = await AdOpportunity.findOneAndUpdate({ _id: opp._id, status: 'REQUESTED' }, { status: 'AD_STARTED', adStartedAt: new Date() }, { returnDocument: 'after' });
  if (!upd) throw new HttpError(409, 'Ad cannot be started from this state');
  return upd;
}

async function adCompletedByMock(user, opportunityId) {
  const opp = await loadOpp(user, opportunityId);
  await expireIfNeeded(opp);
  const cfg = await getConfig();
  if (opp.status !== 'AD_STARTED') throw new HttpError(409, 'Ad was not started');
  const watched = (Date.now() - opp.adStartedAt.getTime()) / 1000;
  if (watched < cfg.rewardedAd.mockMinWatchSeconds) throw new HttpError(400, 'Reward not completed. The ad was not watched to the end.');
  const evt = getProvider(opp.adProvider).issueEvent(opp);
  const upd = await AdOpportunity.findOneAndUpdate(
    { _id: opp._id, status: 'AD_STARTED' },
    { status: 'AD_COMPLETED', adEventId: evt.adEventId, adCompletedAt: new Date() },
    { returnDocument: 'after' }
  );
  if (!upd) throw new HttpError(409, 'Ad already completed');
  return { opportunity: upd, ...evt };
}

async function adAborted(user, opportunityId, reason) {
  const opp = await loadOpp(user, opportunityId);
  if (['GRANTED', 'REJECTED', 'EXPIRED', 'VERIFIED', 'VERIFYING', 'AD_COMPLETED'].includes(opp.status)) return opp;
  opp.status = reason === 'failed' ? 'EXPIRED' : 'REJECTED';
  opp.rejectReason = reason === 'failed' ? 'AD_FAILED_TO_LOAD' : 'CLOSED_EARLY';
  await opp.save();
  await track(user._id, 'reward_rejected', { placement: opp.placement, reason: opp.rejectReason });
  return opp;
}

/** Step 3: backend verifies the provider event and writes the idempotent ledger row. */
async function verify(user, { opportunityId, adEventId, signature }) {
  const opp = await loadOpp(user, opportunityId);
  await expireIfNeeded(opp);
  if (opp.status === 'GRANTED' || opp.status === 'VERIFIED') throw new HttpError(409, 'This ad reward was already processed');
  // Atomic claim: only ONE concurrent verify can move AD_COMPLETED -> VERIFYING.
  const claimed = await AdOpportunity.findOneAndUpdate({ _id: opp._id, status: 'AD_COMPLETED' }, { status: 'VERIFYING' }, { returnDocument: 'after' });
  if (!claimed) throw new HttpError(409, 'Ad has not been completed or was already processed');
  const provider = getProvider(claimed.adProvider);
  const ok = await provider.verifyReward({ opportunity: claimed, adEventId, signature });
  if (!ok) {
    claimed.status = 'REJECTED';
    claimed.rejectReason = 'INVALID_SIGNATURE';
    await claimed.save();
    await track(user._id, 'reward_rejected', { placement: claimed.placement, reason: 'INVALID_SIGNATURE' });
    throw new HttpError(400, 'Ad reward could not be verified');
  }
  try {
    await RewardTransaction.create({
      userId: user._id, gameSessionId: claimed.sessionId, levelId: claimed.levelId, opportunityId: claimed._id,
      rewardType: claimed.placement, source: 'REWARDED_AD', adProvider: provider.name, adEventId, status: 'VERIFIED',
    });
  } catch (e) {
    if (e.code === 11000) {
      claimed.status = 'REJECTED';
      claimed.rejectReason = 'DUPLICATE_EVENT';
      await claimed.save();
      await track(user._id, 'reward_rejected', { placement: claimed.placement, reason: 'DUPLICATE_EVENT' });
      throw new HttpError(409, 'This ad event was already processed');
    }
    throw e;
  }
  claimed.status = 'VERIFIED';
  await claimed.save();
  return claimed;
}

/** Step 4: grant. Moves VERIFIED -> GRANTED atomically, applies the effect, writes the ledger. */
async function claim(user, opportunityId) {
  const opp = await loadOpp(user, opportunityId);
  const claimed = await AdOpportunity.findOneAndUpdate({ _id: opp._id, status: 'VERIFIED' }, { status: 'GRANTED', grantedAt: new Date() }, { returnDocument: 'after' });
  if (!claimed) throw new HttpError(409, opp.status === 'GRANTED' ? 'Reward already claimed' : 'Reward is not verified yet');
  const cfg = await getConfig();
  const session = await loadSession(user, claimed.sessionId);
  let result;
  try {
    result = await applyEffect(user, claimed, session, cfg);
  } catch (e) {
    claimed.status = 'REJECTED';
    claimed.rejectReason = e.message;
    await claimed.save();
    await RewardTransaction.updateOne({ opportunityId: claimed._id }, { status: 'REJECTED', note: e.message });
    await track(user._id, 'reward_rejected', { placement: claimed.placement, reason: e.message });
    throw e;
  }
  await RewardTransaction.updateOne(
    { opportunityId: claimed._id },
    { status: 'GRANTED', amount: result.amount, multiplier: result.multiplier || 1 }
  );
  await User.updateOne({ _id: user._id }, { $inc: { rewardedAdsWatched: 1 }, $addToSet: { 'stats.rewardTypes': claimed.placement } });
  await track(user._id, `${slug(REQUEST_EVENT[claimed.placement])}_completed`, { levelId: claimed.levelId, amount: result.amount });
  await track(user._id, 'reward_granted', { placement: claimed.placement, amount: result.amount });
  return result;
}

/** verify + claim in one call (used by the per-feature endpoints: /games/:id/revive/verify, ...). */
async function verifyAndClaim(user, body) {
  await verify(user, body);
  return claim(user, body.opportunityId);
}

module.exports = { offer, request, adStarted, adCompletedByMock, adAborted, verify, claim, verifyAndClaim, loadSession };
