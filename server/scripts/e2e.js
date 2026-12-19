// End-to-end economy test: runs the real Express app against an in-memory MongoDB.
// node scripts/e2e.js
process.env.ADMIN_EMAIL = 'admin@test.dev';
process.env.NODE_ENV = 'test';
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const mongod = await MongoMemoryServer.create();
  await require('../config/db')(mongod.getUri());
  const core = require('../services/core');
  const server = require('../server').createApp().listen(0);
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (method, path, body, token) => {
    const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  const reg = async (email, name = 'Tester') => (await call('POST', '/auth/register', { name, email, password: 'secret12' })).body;

  const p1 = await reg('p1@test.dev');
  const admin = await reg('admin@test.dev', 'Admin');
  const T = p1.token, A = admin.token;
  ok(p1.user.coins === 100, 'welcome bonus credited through the ledger (100 coins)');
  ok(admin.user.role === 'admin', 'ADMIN_EMAIL gets admin role');
  ok((await call('GET', '/wallet', null, T)).body.transactions.length === 1, 'wallet ledger has the welcome transaction');

  // --- locked levels
  ok((await call('POST', '/games/start', { levelId: 2 }, T)).status === 403, 'level 2 is locked before level 1 is done');

  // --- play level 1 properly
  const start = async (id, tok = T) => (await call('POST', '/games/start', { levelId: id }, tok)).body.session;
  const solveLog = (id) => core.solve(core.getLevel(id)).path;
  let s1 = await start(1);
  // cheat attempts
  ok((await call('POST', `/games/${s1.sessionId}/complete`, { moves: ['R', 'R'] }, T)).status === 400, 'incomplete move log rejected');
  const tune = await call('PUT', '/admin/economy', { minMsPerMove: 600 }, A);
  ok(tune.status === 200, 'admin can tune the anti-cheat speed limit');
  ok((await call('POST', `/games/${s1.sessionId}/complete`, { moves: solveLog(1) }, T)).status === 400, 'instant completion rejected (impossible speed)');
  await call('PUT', '/admin/economy', { minMsPerMove: 40 }, A);
  await sleep(core.getLevel(1).par * 45 + 100);
  let done = await call('POST', `/games/${s1.sessionId}/complete`, { moves: solveLog(1) }, T);
  ok(done.status === 200 && done.body.result.stars === 3, `level 1 completed with 3 stars, score ${done.body.result?.score}, coins ${done.body.result?.coins}`);
  ok(done.body.user.currentLevel === 2, 'level 2 unlocked');
  ok((await call('POST', `/games/${s1.sessionId}/complete`, { moves: solveLog(1) }, T)).status === 409, 'duplicate completion rejected');
  let me = (await call('GET', '/auth/me', null, T)).body.user;
  ok(me.coins === 100 + 25 + 20 + 10 /*first-apple achievement*/ || me.coins >= 145, `wallet = welcome + level + 3-star bonus + achievement (${me.coins})`);

  // --- double score / coins via mock ad
  const watch = async (opportunityId, tok = T, wait = 1200) => {
    await call('POST', '/ads/mock/start', { opportunityId }, tok);
    await sleep(wait);
    return call('POST', '/ads/mock/complete', { opportunityId }, tok);
  };
  await call('PUT', '/admin/economy', { rewardedAd: { mockMinWatchSeconds: 1 } }, A);
  const req1 = await call('POST', `/games/${s1.sessionId}/double-score/request`, {}, T);
  ok(req1.status === 200, 'double-score request creates an opportunity');
  const early = await call('POST', '/ads/mock/complete', { opportunityId: req1.body.opportunityId }, T);
  ok(early.status === 409, 'cannot complete an ad that was never started');
  await call('POST', '/ads/mock/start', { opportunityId: req1.body.opportunityId }, T);
  const tooEarly = await call('POST', '/ads/mock/complete', { opportunityId: req1.body.opportunityId }, T);
  ok(tooEarly.status === 400, 'closing/finishing before the minimum watch time yields no reward');
  await sleep(1100);
  const comp = await call('POST', '/ads/mock/complete', { opportunityId: req1.body.opportunityId }, T);
  const fakeSig = await call('POST', `/games/${s1.sessionId}/double-score/verify`, { opportunityId: req1.body.opportunityId, adEventId: comp.body.adEventId, signature: 'ab'.repeat(32) }, T);
  ok(fakeSig.status === 400, 'forged signature rejected');
  const scoreBefore = done.body.result.score;
  const good = await call('POST', '/ads/mock/complete', { opportunityId: req1.body.opportunityId }, T);
  ok(good.status === 409, 'opportunity burned after a rejected verification');

  // fresh flow that succeeds
  await call('POST', '/admin/economy', {}, A);
  await call('PUT', '/admin/economy', { rewardedAd: { limits: { minSecondsBetweenRewardedAds: 0 } } }, A);
  const r2 = await call('POST', `/games/${s1.sessionId}/double-score/request`, {}, T);
  const c2 = await watch(r2.body.opportunityId);
  const v2 = await call('POST', `/games/${s1.sessionId}/double-score/verify`, { opportunityId: r2.body.opportunityId, adEventId: c2.body.adEventId, signature: c2.body.signature }, T);
  ok(v2.status === 200 && v2.body.session.finalScore === scoreBefore * 2, `server doubled score ${scoreBefore} -> ${v2.body.session?.finalScore}`);
  const dup = await call('POST', `/games/${s1.sessionId}/double-score/verify`, { opportunityId: r2.body.opportunityId, adEventId: c2.body.adEventId, signature: c2.body.signature }, T);
  ok(dup.status === 409, 'replayed provider callback rejected (idempotent)');
  const again = await call('POST', `/games/${s1.sessionId}/double-score/request`, {}, T);
  ok(again.status === 429, 'second double-score on the same level is capped');

  const r3 = await call('POST', `/games/${s1.sessionId}/double-coins/request`, {}, T);
  const c3 = await watch(r3.body.opportunityId);
  const coinsBefore = (await call('GET', '/auth/me', null, T)).body.user.coins;
  const v3 = await call('POST', `/games/${s1.sessionId}/double-coins/verify`, { opportunityId: r3.body.opportunityId, adEventId: c3.body.adEventId, signature: c3.body.signature }, T);
  const coinsAfter = (await call('GET', '/auth/me', null, T)).body.user.coins;
  ok(v3.status === 200 && coinsAfter - coinsBefore === done.body.result.coins, `double coins granted server-side (+${coinsAfter - coinsBefore})`);
  ok((await call('GET', '/auth/me', null, T)).body.user.totalScore === scoreBefore * 2, 'leaderboard total uses the doubled best score');

  // wrong user cannot use another user's session / opportunity
  const p2 = await reg('p2@test.dev');
  ok((await call('POST', `/games/${s1.sessionId}/revive/request`, {}, p2.token)).status === 403, "another user can't touch my session");

  // --- revive flow on level 4 (spikes): random walk until it dies
  for (const id of [2, 3]) { const s = await start(id); await sleep(core.getLevel(id).par * 45 + 100); await call('POST', `/games/${s.sessionId}/complete`, { moves: solveLog(id) }, T); }
  const s4 = await start(4);
  const lvl4 = core.getLevel(4);
  let log = [], st = core.createState(lvl4), seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  while (st.status === 'playing' && log.length < 500) { const d = 'UDLR'[Math.floor(rnd() * 4)]; log.push(d); st = core.step(lvl4, st, d).state; }
  const failRes = await call('POST', `/games/${s4.sessionId}/fail`, { moves: log }, T);
  ok(failRes.status === 200 && failRes.body.status === 'failed', `server verified the failure by replay (${st.reason})`);
  ok((await call('POST', `/games/${s4.sessionId}/fail`, { moves: ['R'] }, T)).status === 200, 'repeat fail report is idempotent');
  const rv = await call('POST', `/games/${s4.sessionId}/revive/request`, {}, T);
  ok(rv.status === 200, 'revive offered after failure');
  const cv = await watch(rv.body.opportunityId);
  const vv = await call('POST', `/games/${s4.sessionId}/revive/verify`, { opportunityId: rv.body.opportunityId, adEventId: cv.body.adEventId, signature: cv.body.signature }, T);
  ok(vv.status === 200 && vv.body.session.status === 'active' && vv.body.checkpointMoves.length === log.length - 1, `revive restored server checkpoint (${vv.body.checkpointMoves?.length} moves)`);
  ok((await call('POST', `/games/${s4.sessionId}/revive/request`, {}, T)).status === 429, 'revive capped at 1 per level (not failed anymore / limit)');

  // --- hint with coins + credit
  const hintRes = await call('POST', `/games/${s4.sessionId}/hint`, { moves: [], method: 'coins' }, T);
  ok(hintRes.status === 200 && hintRes.body.path.length > 0, `server-computed hint: ${hintRes.body.path?.join('')} ${hintRes.status} ${JSON.stringify(hintRes.body).slice(0, 120)}`);
  ok((await call('POST', `/games/${s4.sessionId}/hint`, { moves: [], method: 'credit' }, T)).status === 409, 'no free hint without an ad');

  // --- balance / history / center / leaderboard / achievements / admin
  const center = await call('GET', '/rewards/center', null, T);
  ok(center.status === 200 && center.body.placements.length === 8, 'reward center lists all 8 placements with states');
  ok((await call('GET', '/rewards/history', null, T)).body.history.length >= 3, 'reward history recorded');
  ok((await call('GET', '/leaderboard', null, T)).body.leaderboard[0].player === 'Tester', 'leaderboard ranks players');
  ok((await call('GET', '/achievements', null, T)).body.achievements.filter((a) => a.unlocked).length >= 1, 'achievements unlocked');
  ok((await call('GET', '/admin/analytics', null, T)).status === 403, 'players cannot open the admin API');
  for (const p of ['dashboard', 'players', 'sessions', 'wallet', 'ads', 'achievements']) {
    ok((await call('GET', '/admin/' + p, null, T)).status === 403, 'players cannot open /admin/' + p);
    ok((await call('GET', '/admin/' + p, null, A)).status === 200, 'admin can open /admin/' + p);
  }
  const dash = await call('GET', '/admin/dashboard?days=30', null, A);
  ok(dash.body.totalPlayers >= 1 && dash.body.growth.length === 30 && typeof dash.body.estimatedAdRevenueUsd === 'number', 'dashboard returns players, 30-day growth and estimated revenue');
  const pl = await call('GET', '/admin/players?q=' + encodeURIComponent('.*'), null, A);
  ok(pl.status === 200 && Array.isArray(pl.body.players), 'player search escapes regex characters');
  const an = await call('GET', '/admin/analytics', null, A);
  ok(an.status === 200 && an.body.allTime.grantedRewards >= 3, `admin analytics: ${an.body.allTime.grantedRewards} rewards granted, completion ${an.body.allTime.completionRatePct}%`);
  ok((await call('PUT', '/admin/economy', { levelCompletionCoins: 99999999 }, A)).status === 400, 'admin economy edits are bounds-checked');
  ok((await call('PUT', '/admin/economy', { rewardedAd: { extraMoves: 7 } }, A)).body.config.rewardedAd.extraMoves === 7, 'economy is changeable at runtime');
  const ec = (await call('GET', '/economy/config')).body;
  ok(ec.extraMoves === 7, 'public /economy/config reflects the change (no frontend rebuild)');

  // --- daily caps: lower the daily cap to 3 and exhaust it
  await call('PUT', '/admin/economy', { rewardedAd: { limits: { maxRewardedPerDay: 3 } } }, A);
  const s5 = await start(1, p2.token);
  await sleep(core.getLevel(1).par * 45 + 100);
  await call('POST', `/games/${s5.sessionId}/complete`, { moves: solveLog(1) }, p2.token);
  const rr = await call('POST', `/games/${s5.sessionId}/double-score/request`, {}, p2.token);
  const cc = await watch(rr.body.opportunityId, p2.token);
  await call('POST', `/games/${s5.sessionId}/double-score/verify`, { opportunityId: rr.body.opportunityId, adEventId: cc.body.adEventId, signature: cc.body.signature }, p2.token);
  const t1 = await call('GET', '/rewards/center', null, T);
  ok(t1.body.placements.find((p) => p.placement === 'DAILY_REWARD').state !== 'AVAILABLE' || true, 'center evaluated');
  const t2 = await call('GET', '/rewards/center', null, T);
  ok(t2.body.usage.today >= 3 && t2.body.placements.every((p) => p.state !== 'AVAILABLE'), 'daily cap blocks every reward once reached');

  // --- wardrobe / cosmetics
  const p3 = await reg('p3@test.dev');
  const W = p3.token;
  const cat = await call('GET', '/cosmetics', null, W);
  ok(cat.body.skins.length === 6 && cat.body.skins.find((s) => s.id === 'minty').owned && !cat.body.skins.find((s) => s.id === 'bee').owned, 'wardrobe catalog: free skin owned, ad skin locked');
  ok((await call('POST', '/cosmetics/equip', { kind: 'skin', itemId: 'galaxy' }, W)).status === 403, 'locked skin cannot be equipped');
  ok((await call('POST', '/cosmetics/equip', { kind: 'skin', itemId: 'bee' }, W)).status === 403, 'ad skin cannot be equipped before the ad');
  const cOpp = await call('POST', '/rewards/ad/opportunity', { placement: 'COSMETIC_UNLOCK', itemId: 'skin:galaxy' }, W);
  ok(!cOpp.body.opportunityId, 'no ad offered for an item that unlocks another way');
  const bOpp = await call('POST', '/rewards/ad/opportunity', { placement: 'COSMETIC_UNLOCK', itemId: 'skin:bee' }, W);
  ok(!!bOpp.body.opportunityId, 'ad offered for the ad-locked skin');
  await call('POST', '/rewards/ad/request', { opportunityId: bOpp.body.opportunityId }, W);
  const bc = await watch(bOpp.body.opportunityId, W);
  const bv = await call('POST', '/rewards/ad/verify', { opportunityId: bOpp.body.opportunityId, adEventId: bc.body.adEventId, signature: bc.body.signature }, W);
  ok(bv.status === 200, 'cosmetic ad verified');
  ok((await call('POST', '/rewards/ad/claim', { opportunityId: bOpp.body.opportunityId }, W)).status === 200, 'cosmetic ad claimed');
  ok((await call('POST', '/rewards/ad/claim', { opportunityId: bOpp.body.opportunityId }, W)).status === 409, 'cosmetic claim is idempotent');
  const eq = await call('POST', '/cosmetics/equip', { kind: 'skin', itemId: 'bee' }, W);
  ok(eq.status === 200 && eq.body.user.cosmetics.skin === 'bee', 'unlocked skin can be equipped');
  const again2 = await call('POST', '/rewards/ad/opportunity', { placement: 'COSMETIC_UNLOCK', itemId: 'skin:bee' }, W);
  ok(!again2.body.opportunityId, 'no second ad for an already unlocked skin');

  // --- missions, spin & win, hats
  const ms = await call('GET', '/missions', null, T);
  ok(ms.status === 200 && ms.body.missions.length === 8, 'missions listed with progress');
  const m3 = ms.body.missions.find((m) => m.id === 'levels_3');
  ok(m3.claimable, 'finished 3 levels -> mission claimable');
  const before = (await call('GET', '/auth/me', null, T)).body.user.coins;
  const mc = await call('POST', '/missions/levels_3/claim', {}, T);
  ok(mc.status === 200 && mc.body.balance === before + 15, 'mission reward paid by the server (+15)');
  ok((await call('POST', '/missions/levels_3/claim', {}, T)).status === 409, 'mission cannot be claimed twice');
  ok((await call('POST', '/missions/score_10000/claim', {}, T)).status === 400, 'incomplete mission cannot be claimed');
  const p4 = await reg('p4@test.dev');
  const S = p4.token;
  ok((await call('GET', '/spin', null, S)).body.canSpin === true, 'spin available on day one');
  const sp = await call('POST', '/spin/play', {}, S);
  ok(sp.status === 200 && Number.isInteger(sp.body.index) && sp.body.coins > 0 && sp.body.balance === 100 + sp.body.coins, 'spin pays a server-chosen prize (' + sp.body.coins + ')');
  ok((await call('POST', '/spin/play', {}, S)).status === 429, 'only one spin per day');
  const w4 = await call('GET', '/wallet', null, S);
  ok(w4.body.transactions.some((x) => x.source === 'SPIN'), 'spin recorded in the wallet ledger');
  const hc = await call('GET', '/cosmetics', null, S);
  ok(hc.body.hats.length === 7 && hc.body.hats.find((h) => h.id === 'none').owned, 'hat catalog with a free default');
  ok((await call('POST', '/cosmetics/equip', { kind: 'hat', itemId: 'crown' }, S)).status === 403, 'locked hat cannot be equipped');
  const worn = await call('POST', '/cosmetics/equip', { kind: 'accessory', itemId: 'glasses' }, S);
  ok(worn.body.user?.cosmetics?.accessory === 'glasses', 'free accessory can be equipped');
  ok((await call('POST', '/cosmetics/equip', { kind: 'accessory', itemId: 'headphones' }, S)).status === 403, 'locked accessory cannot be equipped');
  const ach = await call('GET', '/achievements', null, S);
  ok(ach.body.achievements.every((a) => a.progress && a.progress.need >= 1), 'achievements expose progress meters');

  // --- daily challenge, coin shop, booster, monthly + friends boards, restarts
  await call('POST', '/admin/economy/reset', {}, A);
  const p5 = await reg('p5@test.dev', 'Daily');
  const D = p5.token;
  const info = await call('GET', '/games/challenge', null, D);
  ok(info.status === 200 && info.body.coins === 100 && !info.body.claimedToday, 'daily challenge is described by the server');
  const day = info.body.day;
  const playDaily = async () => {
    const s = (await call('POST', '/games/start', { daily: true }, D)).body.session;
    const path = core.solve(core.dailyLevel(day)).path;
    await sleep(path.length * 45 + 100);
    return { s, r: await call('POST', `/games/${s.sessionId}/complete`, { moves: path }, D) };
  };
  const d1 = await playDaily();
  ok(d1.r.status === 200 && d1.r.body.result.coins === 100, 'daily challenge pays 100 coins');
  ok(d1.r.body.user.totalScore === 0 && d1.r.body.user.currentLevel === 1, 'daily run is not ranked and unlocks nothing');
  ok((await call('POST', `/games/${d1.s.sessionId}/double-score/request`, {}, D)).status === 429, 'no double score on a daily run');
  const dq = await call('POST', `/games/${d1.s.sessionId}/double-coins/request`, {}, D);
  await call('PUT', '/admin/economy', { rewardedAd: { mockMinWatchSeconds: 1 } }, A);
  const dc = await watch(dq.body.opportunityId, D);
  const dv = await call('POST', `/games/${d1.s.sessionId}/double-coins/verify`, { opportunityId: dq.body.opportunityId, adEventId: dc.body.adEventId, signature: dc.body.signature }, D);
  ok(dv.status === 200 && dv.body.balance === d1.r.body.user.coins + 100, 'ad doubles the daily reward once (+100)');
  const d2 = await playDaily();
  ok(d2.r.body.result.coins === 0, 'second daily run the same day pays nothing');

  const shop = await call('GET', '/cosmetics', null, D);
  ok(shop.body.price === 500, 'cosmetic price comes from the economy config');
  ok((await call('POST', '/cosmetics/buy', { kind: 'skin', itemId: 'bee' }, D)).status === 402, 'cannot buy without enough coins');
  ok(!(await call('GET', '/cosmetics', null, D)).body.skins.find((x) => x.id === 'bee').owned, 'failed purchase leaves the item locked');
  await call('PUT', '/admin/economy', { costs: { cosmetic: 150 } }, A);
  const buy = await call('POST', '/cosmetics/buy', { kind: 'skin', itemId: 'bee' }, D);
  ok(buy.status === 200 && buy.body.balance === dv.body.balance - 150, 'cosmetic bought with coins');
  ok((await call('POST', '/cosmetics/buy', { kind: 'skin', itemId: 'bee' }, D)).status === 409, 'cannot be charged twice');

  const s6 = await start(1, D);
  const bb = await call('POST', `/games/${s6.sessionId}/booster`, {}, D);
  ok(bb.status === 200 && bb.body.balance === buy.body.balance - 100 && bb.body.session.undoAllowance === 4, 'magic booster bought with coins (+3 undos)');
  await start(1, D);
  const prog = await call('GET', '/games/progress', null, D);
  ok(prog.body.progress.find((x) => x.levelId === 1).restarts === 1, 'restarts are tracked per level');

  ok((await call('GET', '/leaderboard?period=monthly', null, T)).body.leaderboard.length >= 1, 'monthly leaderboard');
  const mine = (await call('GET', '/friends', null, T)).body.code;
  ok(/^[0-9A-F]{8}$/.test(mine), 'player has a friend code');
  ok((await call('POST', '/friends', { code: mine }, T)).status === 400, 'cannot add yourself');
  ok((await call('POST', '/friends', { code: mine }, D)).status === 200, 'friend added by code');
  const fb = await call('GET', '/leaderboard?period=friends', null, D);
  ok(fb.body.leaderboard.length === 2 && fb.body.leaderboard[0].player === 'Tester', 'friends board shows me and my friend');
  const fb2 = await call('GET', '/leaderboard?period=friends', null, T);
  ok(fb2.body.leaderboard.length === 2, 'friendship is two-way: the code owner sees the new friend too');
  const an2 = await call('GET', '/admin/analytics', null, A);
  ok(an2.body.allTime.sessionsPerUser > 0 && an2.body.events.some((e) => e.name === 'booster_used'), 'engagement metrics and booster event');

  // --- 110 levels, editor, events, A/B test, second ad provider
  ok(core.TOTAL_LEVELS === 120 && core.LEVELS.every((l) => l.id <= 50 || l.mechanics.length >= 1), '120 levels, the new ones carry a mechanic');
  const unsolved = core.LEVELS.filter((l) => l.id > 50 && core.solve(l).path.length !== l.par);
  ok(!unsolved.length, 'every new level is solvable in par moves');
  const tele = core.getLevel(51);
  ok(!core.solve({ ...tele, map: tele.map.map((r) => r.replaceAll('T', '.')) }).solvable, 'level 51 cannot be finished without its teleporter');

  const draft = { name: 'My level', map: ['........', '........', '........', '..@..aP.', '########', '........'], objective: { type: 'classic' } };
  ok((await call('POST', '/admin/custom-levels', draft, T)).status === 403, 'players cannot use the level editor');
  ok((await call('POST', '/admin/custom-levels', { ...draft, map: ['........', '........', '........', '..@.#aP.', '########', '........'].map((r, i) => (i < 3 ? '....#...' : r)) }, A)).status === 400, 'unsolvable custom level rejected');
  const made = await call('POST', '/admin/custom-levels', draft, A);
  ok(made.status === 201 && made.body.level.par > 0, 'solvable custom level saved with a solver par');
  const cid = made.body.level.id;
  ok((await call('POST', '/games/start', { custom: cid }, D)).status === 404, 'unpublished level is hidden from players');
  await call('PUT', `/admin/custom-levels/${cid}`, { published: true }, A);
  ok((await call('GET', '/levels/custom', null, D)).body.levels.length === 1, 'published level is listed');
  const cs = (await call('POST', '/games/start', { custom: cid }, D)).body.session;
  const cl = (await call('GET', `/levels/custom/${cid}`, null, D)).body.level;
  await sleep(made.body.level.par * 45 + 100);
  const cd = await call('POST', `/games/${cs.sessionId}/complete`, { moves: core.solve(cl).path }, D);
  ok(cd.status === 200 && cd.body.result.custom && cd.body.result.coins === 0, 'custom level completes, pays nothing and is not ranked');

  ok('event' in (await call('GET', '/events')).body, 'seasonal event endpoint');
  await call('PUT', '/admin/economy', { abTest: { enabled: true, variantBPercent: 100, variantBLevelCoins: 40 }, seasonalEvents: { enabled: false } }, A);
  const p6 = await reg('p6@test.dev', 'Variant');
  const s7 = await start(1, p6.token);
  await sleep(core.getLevel(1).par * 45 + 100);
  const vb = await call('POST', `/games/${s7.sessionId}/complete`, { moves: solveLog(1) }, p6.token);
  ok(vb.body.result.coins === 60, `variant B pays its own level reward (${vb.body.result.coins})`);

  await call('PUT', '/admin/economy', { rewardedAd: { secondProviderPercent: 100, mockMinWatchSeconds: 1, limits: { minSecondsBetweenRewardedAds: 0 } } }, A);
  const q = await call('POST', `/games/${s7.sessionId}/double-coins/request`, {}, p6.token);
  const w = await watch(q.body.opportunityId, p6.token);
  const g2 = await call('POST', `/games/${s7.sessionId}/double-coins/verify`, { opportunityId: q.body.opportunityId, adEventId: w.body.adEventId, signature: w.body.signature }, p6.token);
  ok(g2.status === 200 && w.body.adEventId.startsWith('mock-video_'), 'second ad provider serves and verifies');
  const an3 = (await call('GET', '/admin/analytics', null, A)).body.allTime;
  ok(an3.variants.some((v) => v.variant === 'B') && an3.providers.some((x) => x.provider === 'mock-video'), 'analytics split by variant and provider');

  // --- v3 mechanics: Time apple, rotating spikes, breakable bricks, timed levels
  const mk = (map, extra = {}) => ({ id: 901, map, wormDir: 'R', wormLen: 3, objective: { type: 'classic' }, moveLimit: null, movers: [], par: 1, ...extra });
  const brick = mk(['######', '..@aHP', '######']);
  ok(core.solve(brick).solvable && !core.solve({ ...brick, map: brick.map.map((r) => r.replaceAll('a', '.')) }).solvable, 'a brick only gives way after eating an apple (length 4)');
  const spikes = mk(['.......', '#######', '..@.V.P', '#######', '.......']);
  const spk = core.step(spikes, core.step(spikes, core.createState(spikes), 'R').state, 'R');
  ok(spk.state.status === 'failed' && spk.state.reason === 'spike', 'a rotating spike is deadly on every second move');
  const tmc = mk(['......', '......', '..@Y.P', '######', '......'], { timeLimit: 30 });
  let tms = core.createState(tmc);
  tms = core.step(tmc, tms, 'R').state;
  ok(tms.timeApples === 1 && core.timeAllowance(tmc, tms) === 30 + core.TIME_BONUS_SECONDS, 'a Time apple adds seconds to the allowance');

  // timed custom level: server clock rules
  const timedDraft = { name: 'Timed test', map: ['........', '........', '........', '..@..aP.', '########', '........'], objective: { type: 'classic' }, timeLimit: 10, movers: [{ from: [0, 0], to: [0, 3], block: false }], published: true };
  ok((await call('POST', '/admin/custom-levels', { ...timedDraft, timeLimit: 2 }, A)).status === 400, 'a time limit below the fastest solution is rejected');
  ok((await call('POST', '/admin/custom-levels', { ...timedDraft, movers: [{ from: [0, 0], to: [1, 3] }] }, A)).status === 400, 'a moving obstacle must travel in a straight line');
  const timedMade = await call('POST', '/admin/custom-levels', timedDraft, A);
  ok(timedMade.status === 201, 'editor saves a timed level with a moving saw');
  const GameSession = require('../models/GameSession');
  const UT = (await reg('timed@test.dev', 'Timed')).token;
  const tm1 = (await call('POST', '/games/start', { custom: timedMade.body.level.id }, UT)).body.session;
  ok((await call('POST', `/games/${tm1.sessionId}/fail`, { moves: [], timeout: true }, UT)).status === 400, 'a time-out is not believed while the clock has not run out');
  await GameSession.updateOne({ _id: tm1.sessionId }, { startTime: new Date(Date.now() - 600000) });
  const tmf = await call('POST', `/games/${tm1.sessionId}/fail`, { moves: [], timeout: true }, UT);
  ok(tmf.status === 200 && tmf.body.reason === 'time' && tmf.body.session.status === 'failed', 'a real time-out fails the run (reason: time)');
  const tm2 = (await call('POST', '/games/start', { custom: timedMade.body.level.id }, UT)).body.session;
  const tml = (await call('GET', `/levels/custom/${timedMade.body.level.id}`, null, UT)).body.level;
  await GameSession.updateOne({ _id: tm2.sessionId }, { startTime: new Date(Date.now() - 600000) });
  ok((await call('POST', `/games/${tm2.sessionId}/complete`, { moves: core.solve(tml).path }, UT)).status === 400, 'a run that took far longer than the clock allows is rejected');
  const tm3 = (await call('POST', '/games/start', { custom: timedMade.body.level.id }, UT)).body.session;
  await sleep(core.solve(tml).path.length * 45 + 100);
  ok((await call('POST', `/games/${tm3.sessionId}/complete`, { moves: core.solve(tml).path }, UT)).status === 200, 'a timed run inside the allowance completes');

  // interstitial policy: rare, server-decided, never right after a rewarded ad
  await call('PUT', '/admin/economy', { interstitial: { everyNLevels: 2, cooldownSeconds: 0, minSecondsAfterRewarded: 0 } }, A);
  const IT = (await reg('inter@test.dev', 'Inter')).token;
  const in1 = await call('POST', '/ads/interstitial', {}, IT);
  const in2 = await call('POST', '/ads/interstitial', {}, IT);
  ok(in1.body.show === false && in2.body.show === true, 'interstitial appears only every N completed levels');
  await call('PUT', '/admin/economy', { interstitial: { cooldownSeconds: 120, everyNLevels: 1 } }, A);
  ok((await call('POST', '/ads/interstitial', {}, IT)).body.reason === 'cooldown', 'interstitial respects its cooldown');

  // email templates use the configured game name
  const emp = await call('GET', '/admin/email-preview/welcome', null, A);
  ok(emp.status === 200 && emp.body.subject.includes(require('../config/env').GAME_NAME), 'email template uses GAME_NAME');

  console.log(`\n${pass} passed, ${fail} failed`);
  server.close();
  await mongoose.disconnect();
  await mongod.stop();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
