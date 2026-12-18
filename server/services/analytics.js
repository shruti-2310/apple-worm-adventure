const AnalyticsEvent = require('../models/AnalyticsEvent');

// Events: game_started level_started level_completed level_failed revive_requested revive_completed
// double_score_* double_coins_* extra_moves_* hint_* booster_used reward_granted reward_rejected ...
async function track(userId, name, props = {}) {
  try {
    await AnalyticsEvent.create({ userId, name, props });
  } catch (e) {
    console.error('analytics failed', e.message);
  }
}
module.exports = { track };
