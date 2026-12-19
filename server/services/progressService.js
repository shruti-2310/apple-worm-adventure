const PlayerProgress = require('../models/PlayerProgress');
const User = require('../models/User');

/** Raises the level's best score atomically and keeps users.totalScore = sum of best scores. */
async function applyBestScore(userId, levelId, score) {
  const old = await PlayerProgress.findOneAndUpdate(
    { userId, levelId, bestScore: { $lt: score } },
    { $set: { bestScore: score } },
    { returnDocument: 'before' }
  );
  if (!old) return 0;
  const delta = score - old.bestScore;
  await User.updateOne({ _id: userId }, { $inc: { totalScore: delta } });
  return delta;
}

const sessionPublic = (s) => ({
  sessionId: s._id,
  levelId: s.levelId,
  daily: s.daily,
  custom: s.custom,
  boostersUsed: s.boostersUsed,
  status: s.status,
  revivesUsed: s.revivesUsed,
  hintCredits: s.hintCredits,
  hintsUsed: s.hintsUsed,
  undoAllowance: s.undoAllowance,
  undosUsed: s.undosUsed,
  extraMoves: s.extraMoves,
  timeExtra: s.timeExtra,
  finalScore: s.finalScore,
  scoreMultiplier: s.scoreMultiplier,
  coinsEarned: s.coinsEarned,
  coinsMultiplier: s.coinsMultiplier,
});

const dailyCoinsFor = (streak, cfg) => {
  const t = cfg.dailyRewardCoins;
  return t[Math.min(Math.max(streak, 1), t.length) - 1];
};

module.exports = { applyBestScore, sessionPublic, dailyCoinsFor };
