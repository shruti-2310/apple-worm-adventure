const GameSession = require('../models/GameSession');
const PlayerProgress = require('../models/PlayerProgress');
const User = require('../models/User');
const { HttpError } = require('../middleware/errors');
const core = require('./core');
const { getConfig } = require('./economyService');
const { credit, debit } = require('./walletService');
const { applyBestScore, sessionPublic } = require('./progressService');
const { evaluate, utcDay } = require('./rewardEligibility');
const achievements = require('./achievementService');
const customLevels = require('./customLevels');
const { variantFor } = require('./experiments');
const { activeEvent } = require('../config/events');
const { track } = require('./analytics');

const MAX_LOG = 4000;
const TIME_GRACE_SECONDS = 20; // reading the level + network before the first move starts the client clock

function cleanLog(log) {
  if (!Array.isArray(log) || log.length > MAX_LOG || log.some((t) => typeof t !== 'string' || t.length !== 1 || !'UDLRZ'.includes(t)))
    throw new HttpError(400, 'Invalid move log');
  return log;
}

async function ownSession(user, sessionId) {
  let s = null;
  try {
    s = await GameSession.findById(sessionId);
  } catch {
    /* invalid id */
  }
  if (!s || String(s.userId) !== String(user._id)) throw new HttpError(403, 'Not your game session');
  return s;
}

// The server picks the daily layout itself; a normal run uses the level catalogue.
const levelFor = async (s) => {
  if (s.custom) return customLevels.toLevel(await customLevels.byId(s.custom));
  return s.daily ? core.dailyLevel(s.daily) : core.getLevel(s.levelId);
};

async function startSession(user, levelId, { daily = false, custom = null } = {}) {
  const day = daily ? utcDay() : null;
  let level;
  if (custom) {
    const doc = await customLevels.byId(custom);
    if (!doc.published && user.role !== 'admin') throw new HttpError(404, 'Unknown custom level');
    level = customLevels.toLevel(doc);
  } else level = daily ? core.dailyLevel(day) : core.getLevel(levelId);
  if (!level) throw new HttpError(404, 'Unknown level');
  const special = daily || !!custom; // outside the normal progression
  if (!special && level.id > user.currentLevel) throw new HttpError(403, 'Level is locked. Complete the previous level first.');
  const cfg = await getConfig();
  const restarted = !special && (await GameSession.exists({ userId: user._id, levelId: level.id, daily: null, custom: null, status: { $in: ['active', 'failed', 'out_of_moves'] } }));
  await GameSession.updateMany({ userId: user._id, status: { $in: ['active', 'failed', 'out_of_moves'] } }, { status: 'abandoned', endTime: new Date() });
  const first = (await GameSession.countDocuments({ userId: user._id })) === 0;
  const session = await GameSession.create({
    userId: user._id, levelId: level.id, daily: day, custom, variant: variantFor(user._id, cfg), undoAllowance: cfg.freeUndosPerLevel,
    initialState: { level: level.id, par: level.par, objective: level.objective, moveLimit: level.moveLimit, timeLimit: level.timeLimit || null },
  });
  if (!special) await PlayerProgress.updateOne({ userId: user._id, levelId: level.id }, { $inc: { attempts: 1, restarts: restarted ? 1 : 0 } }, { upsert: true });
  if (first) await track(user._id, 'game_started');
  await track(user._id, 'level_started', { levelId: level.id });
  return sessionPublic(session);
}

/** Replays the client's move log with the shared engine and reports the verified outcome. */
/** Seconds a timed level allows for this run (base + Time apples + clock a revive gave back). */
const allowedSeconds = (level, st, session) => level.timeLimit + st.timeApples * core.TIME_BONUS_SECONDS + (session.timeExtra || 0);

async function reportEnd(user, sessionId, log, timeout = false) {
  const session = await ownSession(user, sessionId);
  cleanLog(log);
  const level = await levelFor(session);
  if (session.status === 'failed' || session.status === 'out_of_moves') {
    return { status: session.status, checkpointMoves: session.checkpointMoves, session: sessionPublic(session) };
  }
  if (session.status !== 'active') throw new HttpError(409, `Session is ${session.status}`);
  const r = core.replay(level, log, session.extraMoves);
  if (!r.wellFormed) throw new HttpError(400, 'Move log is not a valid run');
  const st = r.state;
  // A timed run can also end because the clock ran out. The server only believes it when enough real time has passed.
  const timedOut = timeout === true && !!level.timeLimit && st.status === 'playing' && (Date.now() - session.startTime.getTime()) / 1000 >= allowedSeconds(level, st, session) - 1;
  if (!timedOut && st.status !== 'failed' && st.status !== 'out_of_moves') throw new HttpError(400, 'The run has not failed');
  if (timedOut) { st.status = 'failed'; st.reason = 'time'; }
  // Checkpoint = last safe state: for a fatal move, everything before it; for out-of-moves or time-out, the full run.
  const checkpoint = st.status === 'failed' && !timedOut ? log.slice(0, r.endedAt) : log.slice();
  const upd = await GameSession.findOneAndUpdate(
    { _id: session._id, status: 'active' },
    { status: st.status, checkpointMoves: checkpoint, checkpointMove: checkpoint.length, checkpointScore: st.score, checkpointTimestamp: new Date(), invalidAttempts: st.invalid },
    { returnDocument: 'after' }
  );
  if (!upd) throw new HttpError(409, 'Session changed, please retry');
  await track(user._id, 'level_failed', { levelId: session.levelId, reason: st.reason, moves: st.moves });
  return { status: upd.status, reason: st.reason, checkpointMoves: checkpoint, session: sessionPublic(upd) };
}

async function complete(user, sessionId, log) {
  const session = await ownSession(user, sessionId);
  cleanLog(log);
  if (session.status === 'completed') throw new HttpError(409, 'This level run was already submitted');
  if (session.status !== 'active') throw new HttpError(409, `Session is ${session.status}`);
  const level = await levelFor(session);
  const cfg = await getConfig();
  const flag = async (reason) => {
    await track(user._id, 'anti_cheat_flag', { reason, levelId: session.levelId, sessionId: String(session._id) });
    throw new HttpError(400, 'Run rejected by validation');
  };
  const r = core.replay(level, log, session.extraMoves);
  if (!r.wellFormed) return flag('malformed_log');
  const st = r.state;
  if (!core.isCompleted(level, st)) return flag('not_completed');
  if (r.undos > session.undoAllowance) return flag('undo_limit');
  const elapsedMs = Date.now() - session.startTime.getTime();
  if (elapsedMs < st.moves * cfg.minMsPerMove) return flag('impossible_speed');
  // Timed level: the clock is shown in the browser, but the server refuses runs that took far longer than allowed.
  if (level.timeLimit && elapsedMs / 1000 > allowedSeconds(level, st, session) + TIME_GRACE_SECONDS) return flag('timed_out');
  if (st.moves < level.par) return flag('beats_optimal'); // fewer moves than the solver-proven optimum is impossible

  const meta = { revives: session.revivesUsed, hints: session.hintsUsed, undos: r.undos };
  const stars = core.calcStars(level, st, meta);
  const sc = core.calcScore(level, st, meta);
  if (session.daily || session.custom) return completeSpecial(user, session, level, cfg, st, r, sc, stars);
  const prog = await PlayerProgress.findOne({ userId: user._id, levelId: level.id });
  const firstClear = !prog?.completed;
  const econ = session.variant === 'B' ? { ...cfg, levelCompletionCoins: cfg.abTest.variantBLevelCoins } : cfg;
  let coins = core.calcCoins(st, stars, econ);
  if (!firstClear) coins = Math.max(1, Math.round((coins * cfg.repeatLevelCoinsPercent) / 100));
  const event = cfg.seasonalEvents.enabled ? activeEvent() : null;
  const eventBonus = event ? Math.round((coins * cfg.seasonalEvents.bonusPercent) / 100) : 0;
  coins += eventBonus;

  // Atomic status flip => a run can only ever be paid once (duplicate completion is rejected).
  const done = await GameSession.findOneAndUpdate(
    { _id: session._id, status: 'active' },
    {
      status: 'completed', endTime: new Date(), movesCount: st.moves, invalidAttempts: st.invalid, undosUsed: r.undos,
      applesCollected: st.applesEaten, baseScore: sc.total, finalScore: sc.total, coinsEarned: coins, stars,
      perfect: sc.perfect, goldenApples: st.golden, firstClear,
    },
    { returnDocument: 'after' }
  );
  if (!done) throw new HttpError(409, 'This level run was already submitted');

  await PlayerProgress.updateOne(
    { userId: user._id, levelId: level.id },
    { $set: { completed: true }, $max: { stars }, $inc: { completions: 1 } },
    { upsert: true }
  );
  const p = await PlayerProgress.findOne({ userId: user._id, levelId: level.id });
  if (!p.bestMoves || st.moves < p.bestMoves) await PlayerProgress.updateOne({ _id: p._id }, { $set: { bestMoves: st.moves } });
  const prevStars = prog?.stars || 0;
  await applyBestScore(user._id, level.id, sc.total);

  const inc = { applesCollected: st.applesEaten, 'stats.golden': st.golden };
  if (firstClear) inc.completedLevels = 1;
  if (stars > prevStars) inc.totalStars = stars - prevStars;
  if (sc.perfect) inc['stats.perfectLevels'] = 1;
  if (stars === 3 && prevStars < 3) inc['stats.threeStarLevels'] = 1;
  const maxLevel = core.TOTAL_LEVELS;
  const nextLevel = Math.min(level.id + 1, maxLevel);
  await User.updateOne({ _id: user._id }, { $inc: inc, $max: { currentLevel: nextLevel } });
  await credit(user._id, coins, { type: 'LEVEL_REWARD', source: 'LEVEL_COMPLETE', referenceId: `level:${session._id}` });
  await track(user._id, 'level_completed', { levelId: level.id, moves: st.moves, stars, score: sc.total, coins });
  const unlocked = await achievements.evaluate(user._id);

  const fresh = await User.findById(user._id);
  const [dScore, dCoins] = await Promise.all([
    evaluate(fresh, 'DOUBLE_SCORE', done, cfg),
    evaluate(fresh, 'DOUBLE_COINS', done, cfg),
  ]);
  return {
    result: {
      score: sc.total, breakdown: sc.breakdown, perfect: sc.perfect, stars, moves: st.moves, par: level.par, coins,
      apples: st.applesEaten, firstClear, nextLevel: level.id < maxLevel ? level.id + 1 : null,
      eventBonus, eventName: eventBonus ? event.name : null,
    },
    offers: { DOUBLE_SCORE: dScore, DOUBLE_COINS: dCoins, doubleScoreResult: sc.total * cfg.rewardedAd.doubleScoreMultiplier, doubleCoinsResult: coins * cfg.rewardedAd.doubleCoinsMultiplier },
    achievements: unlocked,
    user: fresh.toPublic(),
    session: sessionPublic(done),
  };
}

/** Daily challenge and editor levels: no progression, stars or leaderboard score. Only the daily pays coins. */
async function completeSpecial(user, session, level, cfg, st, r, sc, stars) {
  const done = await GameSession.findOneAndUpdate(
    { _id: session._id, status: 'active' },
    {
      status: 'completed', endTime: new Date(), movesCount: st.moves, invalidAttempts: st.invalid, undosUsed: r.undos,
      applesCollected: st.applesEaten, baseScore: sc.total, finalScore: sc.total, stars, perfect: sc.perfect, goldenApples: st.golden,
    },
    { returnDocument: 'after' }
  );
  if (!done) throw new HttpError(409, 'This level run was already submitted');
  let coins = 0;
  if (session.daily && session.daily === utcDay() && cfg.dailyChallengeCoins > 0) {
    const first = await User.findOneAndUpdate({ _id: user._id, lastChallengeDay: { $ne: session.daily } }, { $set: { lastChallengeDay: session.daily } });
    if (first) coins = cfg.dailyChallengeCoins;
  }
  if (coins) {
    await credit(user._id, coins, { type: 'BONUS', source: 'DAILY_CHALLENGE', referenceId: `challenge:${session.daily}`, description: 'Daily challenge' });
    done.coinsEarned = coins;
    await done.save();
  }
  await User.updateOne({ _id: user._id }, { $inc: { applesCollected: st.applesEaten, 'stats.golden': st.golden } });
  await track(user._id, session.daily ? 'daily_challenge_completed' : 'custom_level_completed', { day: session.daily, moves: st.moves, coins });
  const unlocked = await achievements.evaluate(user._id);
  const fresh = await User.findById(user._id);
  const [dScore, dCoins] = await Promise.all([evaluate(fresh, 'DOUBLE_SCORE', done, cfg), evaluate(fresh, 'DOUBLE_COINS', done, cfg)]);
  return {
    result: {
      daily: !!session.daily, custom: !!session.custom, score: sc.total, breakdown: sc.breakdown, perfect: sc.perfect, stars, moves: st.moves, par: level.par, coins,
      apples: st.applesEaten, firstClear: false, nextLevel: null,
    },
    offers: { DOUBLE_SCORE: dScore, DOUBLE_COINS: dCoins, doubleScoreResult: sc.total, doubleCoinsResult: coins * cfg.rewardedAd.doubleCoinsMultiplier },
    achievements: unlocked,
    user: fresh.toPublic(),
    session: sessionPublic(done),
  };
}

async function challengeInfo(user) {
  const day = utcDay();
  const level = core.dailyLevel(day);
  const cfg = await getConfig();
  const fresh = await User.findById(user._id);
  return { day, moveLimit: level.moveLimit, objective: level.objective, coins: cfg.dailyChallengeCoins, claimedToday: fresh.lastChallengeDay === day };
}

/** Magic Booster bought with coins (the ad version goes through the reward flow). */
async function buyBooster(user, sessionId) {
  const session = await ownSession(user, sessionId);
  if (session.status !== 'active') throw new HttpError(409, 'Boosters are only available while playing');
  const cfg = await getConfig();
  const u = await debit(user._id, cfg.costs.booster, { type: 'BOOSTER_PURCHASE', source: 'MAGIC_BOOSTER', referenceId: `booster:${session._id}:${session.undoAllowance}`, description: 'Magic booster' });
  const s = await GameSession.findByIdAndUpdate(session._id, { $inc: { undoAllowance: cfg.boosterUndos, boostersUsed: 1 } }, { returnDocument: 'after' });
  await track(user._id, 'booster_used', { type: 'magic', levelId: session.levelId });
  return { balance: u.coins, amount: cfg.boosterUndos, session: sessionPublic(s) };
}

/** Hint: the SERVER solves from the replayed state. Costs a hint credit (earned via ad) or coins. */
async function hint(user, sessionId, log, method) {
  const session = await ownSession(user, sessionId);
  cleanLog(log);
  if (session.status !== 'active') throw new HttpError(409, 'Hints are only available while playing');
  const cfg = await getConfig();
  const level = await levelFor(session);
  const r = core.replay(level, log, session.extraMoves);
  if (!r.wellFormed || r.state.status !== 'playing') throw new HttpError(400, 'Cannot hint this state');
  const sol = core.solve(level, r.state, { maxNodes: 200000 });
  if (!sol.solvable) throw new HttpError(404, 'No route found from here. Try undo or restart.');
  let balance;
  if (method === 'credit') {
    const s = await GameSession.findOneAndUpdate({ _id: session._id, hintCredits: { $gt: 0 } }, { $inc: { hintCredits: -1, hintsUsed: 1 } }, { returnDocument: 'after' });
    if (!s) throw new HttpError(409, 'No free hint available. Watch an ad or pay with coins.');
    balance = user.coins;
  } else {
    const u = await debit(user._id, cfg.costs.hint, { source: 'HINT', referenceId: `hint:${session._id}:${log.length}`, description: 'Hint' });
    await GameSession.updateOne({ _id: session._id }, { $inc: { hintsUsed: 1 } });
    balance = u.coins;
  }
  await track(user._id, 'hint_requested', { levelId: level.id, method });
  return { path: sol.path.slice(0, 6), remaining: sol.path.length, balance };
}

/** Undo beyond the allowance is paid with coins (or a Booster ad). The move log keeps the 'Z' tokens. */
async function buyUndo(user, sessionId) {
  const session = await ownSession(user, sessionId);
  if (session.status !== 'active') throw new HttpError(409, 'Undo is only available while playing');
  const cfg = await getConfig();
  const u = await debit(user._id, cfg.costs.extraUndo, { type: 'BOOSTER_PURCHASE', source: 'EXTRA_UNDO', referenceId: `undo:${session._id}:${session.undoAllowance}`, description: 'Extra undo' });
  const s = await GameSession.findByIdAndUpdate(session._id, { $inc: { undoAllowance: 1 } }, { returnDocument: 'after' });
  await track(user._id, 'booster_used', { type: 'undo', levelId: session.levelId });
  return { balance: u.coins, session: sessionPublic(s) };
}

module.exports = { startSession, reportEnd, complete, hint, buyUndo, buyBooster, challengeInfo, ownSession };
