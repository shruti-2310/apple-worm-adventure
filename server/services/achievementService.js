const UserAchievement = require('../models/UserAchievement');
const User = require('../models/User');
const { credit } = require('./walletService');
const { track } = require('./analytics');

const DEFINITIONS = [
  { key: 'FIRST_APPLE', name: 'First Apple', description: 'Collect your first apple.', coins: 10, test: (u) => u.applesCollected >= 1 },
  { key: 'WORM_BEGINNER', name: 'Worm Beginner', description: 'Complete 5 levels.', coins: 20, test: (u) => u.completedLevels >= 5 },
  { key: 'PORTAL_FINDER', name: 'Portal Finder', description: 'Complete 10 levels.', coins: 30, test: (u) => u.completedLevels >= 10 },
  { key: 'MASTER_SOLVER', name: 'Master Solver', description: 'Complete 25 levels.', coins: 60, test: (u) => u.completedLevels >= 25 },
  { key: 'WORM_LEGEND', name: 'Worm Legend', description: 'Complete 50 levels.', coins: 150, test: (u) => u.completedLevels >= 50 },
  { key: 'APPLE_COLLECTOR', name: 'Apple Collector', description: 'Collect 500 apples.', coins: 80, test: (u) => u.applesCollected >= 500 },
  { key: 'STAR_COLLECTOR', name: 'Star Collector', description: 'Earn 100 stars.', coins: 100, test: (u) => u.totalStars >= 100 },
  { key: 'PERFECT_ROUTE', name: 'Perfect Route', description: 'Complete a level with no mistakes, hints or revives.', coins: 25, test: (u) => u.stats.perfectLevels >= 1 },
  { key: 'GOLDEN_TOUCH', name: 'Golden Touch', description: 'Eat 10 golden apples.', coins: 40, test: (u) => u.stats.golden >= 10 },
  { key: 'PERFECTIONIST', name: 'Perfectionist', description: 'Earn 3 stars on 5 different levels.', coins: 50, test: (u) => u.stats.threeStarLevels >= 5 },
  { key: 'AD_SMART', name: 'Ad Smart', description: 'Use a rewarded recovery feature (revive or extra moves).', coins: 15,
    test: (u) => u.stats.rewardTypes.includes('REVIVE') || u.stats.rewardTypes.includes('EXTRA_MOVES') },
  { key: 'ECONOMY_EXPLORER', name: 'Economy Explorer', description: 'Use 3 different reward features.', coins: 30, test: (u) => u.stats.rewardTypes.length >= 3 },
];

// progress meters shown in the Achievements screen: [have, need]
const METER = {
  FIRST_APPLE: (u) => [u.applesCollected, 1], WORM_BEGINNER: (u) => [u.completedLevels, 5], PORTAL_FINDER: (u) => [u.completedLevels, 10],
  MASTER_SOLVER: (u) => [u.completedLevels, 25], WORM_LEGEND: (u) => [u.completedLevels, 50], APPLE_COLLECTOR: (u) => [u.applesCollected, 500],
  STAR_COLLECTOR: (u) => [u.totalStars, 100], PERFECT_ROUTE: (u) => [u.stats.perfectLevels, 1], GOLDEN_TOUCH: (u) => [u.stats.golden, 10],
  PERFECTIONIST: (u) => [u.stats.threeStarLevels, 5],
  AD_SMART: (u) => [u.stats.rewardTypes.includes('REVIVE') || u.stats.rewardTypes.includes('EXTRA_MOVES') ? 1 : 0, 1],
  ECONOMY_EXPLORER: (u) => [u.stats.rewardTypes.length, 3],
};
const progressFor = (u, key) => { const [have, need] = METER[key] ? METER[key](u) : [0, 1]; return { have: Math.min(have, need), need }; };

const publicDefs = () => DEFINITIONS.map(({ test, ...d }) => d);

async function evaluate(userId) {
  const user = await User.findById(userId);
  const have = new Set((await UserAchievement.find({ userId }).lean()).map((a) => a.key));
  const unlocked = [];
  for (const def of DEFINITIONS) {
    if (have.has(def.key) || !def.test(user)) continue;
    try {
      await UserAchievement.create({ userId, key: def.key });
    } catch {
      continue; // already unlocked by a concurrent request
    }
    await credit(userId, def.coins, { type: 'BONUS', source: 'ACHIEVEMENT', referenceId: def.key, description: def.name });
    await track(userId, 'achievement_unlocked', { key: def.key });
    unlocked.push({ key: def.key, name: def.name, description: def.description, coins: def.coins });
  }
  return unlocked;
}

module.exports = { DEFINITIONS, publicDefs, evaluate, progressFor };
