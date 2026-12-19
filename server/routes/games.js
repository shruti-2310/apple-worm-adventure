const router = require('express').Router();
const { protect } = require('../middleware/auth');
const { HttpError } = require('../middleware/errors');
const GameSession = require('../models/GameSession');
const PlayerProgress = require('../models/PlayerProgress');
const games = require('../services/gameService');
const ads = require('../services/ads/rewardedAdService');
const { sessionPublic } = require('../services/progressService');
const { publicConfig, getConfig } = require('../services/economyService');

router.use(protect);

router.post('/start', async (req, res) => {
  const session = await games.startSession(req.user, Number(req.body?.levelId), { daily: req.body?.daily === true, custom: typeof req.body?.custom === 'string' ? req.body.custom : null });
  res.status(201).json({ session, economy: publicConfig(await getConfig()) });
});
router.get('/challenge', async (req, res) => res.json(await games.challengeInfo(req.user)));
router.get('/progress', async (req, res) => {
  const rows = await PlayerProgress.find({ userId: req.user._id }).lean();
  res.json({ currentLevel: req.user.currentLevel, progress: rows.map((p) => ({ levelId: p.levelId, completed: p.completed, stars: p.stars, bestScore: p.bestScore, bestMoves: p.bestMoves, attempts: p.attempts, restarts: p.restarts })) });
});
router.get('/history', async (req, res) => {
  const rows = await GameSession.find({ userId: req.user._id, status: 'completed' }).sort({ endTime: -1 }).limit(50).lean();
  res.json({ history: rows.map((s) => ({ id: s._id, levelId: s.levelId, score: s.finalScore, moves: s.movesCount, stars: s.stars, apples: s.applesCollected, revives: s.revivesUsed, boosters: s.boostersUsed, hints: s.hintsUsed, undos: s.undosUsed, daily: s.daily, custom: !!s.custom, coinsEarned: s.coinsEarned, completedAt: s.endTime })) });
});
router.get('/:id', async (req, res) => res.json({ session: sessionPublic(await games.ownSession(req.user, req.params.id)) }));

router.post('/:id/fail', async (req, res) => res.json(await games.reportEnd(req.user, req.params.id, req.body?.moves, req.body?.timeout === true)));
router.post('/:id/complete', async (req, res) => res.json(await games.complete(req.user, req.params.id, req.body?.moves)));
router.post('/:id/hint', async (req, res) => res.json(await games.hint(req.user, req.params.id, req.body?.moves, req.body?.method === 'credit' ? 'credit' : 'coins')));
router.post('/:id/booster', async (req, res) => res.json(await games.buyBooster(req.user, req.params.id)));
router.post('/:id/undo', async (req, res) => res.json(await games.buyUndo(req.user, req.params.id)));

// Per-feature rewarded-ad endpoints: /games/:sessionId/<feature>/request and /verify
const FEATURES = { revive: 'REVIVE', 'double-score': 'DOUBLE_SCORE', 'double-coins': 'DOUBLE_COINS', 'extra-moves': 'EXTRA_MOVES', hint: 'HINT', booster: 'BOOSTER' };
for (const [path, placement] of Object.entries(FEATURES)) {
  router.post(`/:id/${path}/request`, async (req, res) => {
    await games.ownSession(req.user, req.params.id);
    const { opportunity, eligibility } = await ads.offer(req.user, placement, req.params.id);
    if (!opportunity) throw new HttpError(429, eligibility.reason || 'Reward not available', { eligibility });
    const opp = await ads.request(req.user, opportunity._id);
    res.json({ opportunityId: opp._id, placement, expiresAt: opp.expiresAt });
  });
  router.post(`/:id/${path}/verify`, async (req, res) => {
    const b = req.body || {};
    const opp = await ads.loadSession(req.user, req.params.id).then(() => require('../models/AdOpportunity').findById(b.opportunityId));
    if (!opp || opp.placement !== placement || String(opp.sessionId) !== String(req.params.id)) throw new HttpError(400, 'Opportunity does not match this request');
    res.json({ granted: true, ...(await ads.verifyAndClaim(req.user, b)) });
  });
}
module.exports = router;
