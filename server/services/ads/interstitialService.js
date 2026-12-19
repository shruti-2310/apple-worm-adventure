const User = require('../../models/User');
const RewardTransaction = require('../../models/RewardTransaction');
const { getConfig } = require('../economyService');
const { track } = require('../analytics');

/**
 * Interstitial policy (PDF section 51). Asked ONLY when a level-complete screen is being closed, so it
 * can never appear during play, before a restart, or right after a rewarded ad. The server decides.
 */
async function decide(user) {
  const cfg = (await getConfig()).interstitial;
  const now = Date.now();
  const no = (reason) => ({ show: false, reason });
  if (!cfg.enabled) return no('disabled');
  const u = await User.findByIdAndUpdate(user._id, { $inc: { levelsSinceInterstitial: 1 } }, { returnDocument: 'after' });
  if (u.levelsSinceInterstitial < cfg.everyNLevels) return no('not_yet');
  if (u.lastInterstitialAt && now - u.lastInterstitialAt.getTime() < cfg.cooldownSeconds * 1000) return no('cooldown');
  const lastReward = await RewardTransaction.findOne({ userId: user._id, status: 'GRANTED' }).sort({ createdAt: -1 }).select('createdAt').lean();
  if (lastReward && now - new Date(lastReward.createdAt).getTime() < cfg.minSecondsAfterRewarded * 1000) return no('after_rewarded');
  await User.updateOne({ _id: user._id }, { $set: { lastInterstitialAt: new Date(now), levelsSinceInterstitial: 0 } });
  await track(user._id, 'interstitial_shown');
  return { show: true, reason: 'ok', seconds: 5 };
}
module.exports = { decide };
