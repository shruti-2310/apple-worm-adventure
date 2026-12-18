// One-time missions. Progress is read from server-side user stats; rewards are paid by the server only.
// (Small, finite coin sources: they are NOT repeatable, so they cannot inflate the economy.)
const MISSIONS = [
  { id: 'apples_50', title: 'Collect 50 apples', metric: 'applesCollected', target: 50, coins: 20 },
  { id: 'levels_3', title: 'Complete 3 levels', metric: 'completedLevels', target: 3, coins: 15 },
  { id: 'score_1000', title: 'Reach 1,000 total score', metric: 'totalScore', target: 1000, coins: 20 },
  { id: 'stars_15', title: 'Earn 15 stars', metric: 'totalStars', target: 15, coins: 30 },
  { id: 'levels_10', title: 'Complete 10 levels', metric: 'completedLevels', target: 10, coins: 40 },
  { id: 'apples_250', title: 'Collect 250 apples', metric: 'applesCollected', target: 250, coins: 60 },
  { id: 'streak_3', title: 'Reach a 3-day login streak', metric: 'bestStreak', target: 3, coins: 25 },
  { id: 'score_10000', title: 'Reach 10,000 total score', metric: 'totalScore', target: 10000, coins: 80 },
];
module.exports = { MISSIONS };
