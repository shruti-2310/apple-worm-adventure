// Builds client/src/game/core/levels.data.js
//  - levels 1-10 are hand-designed (ASCII maps below)
//  - levels 51-110 (scripts/bonusLevels.mjs) add teleporters, switches, plates, one-way gates and blocks
//  - levels 111-120 (scripts/mechLevels.mjs) add Time apples, rotating spikes and breakable bricks
//  - levels 11-50 are procedurally generated with a seeded RNG and ONLY accepted when the BFS solver
//    proves they are solvable (and not trivially short). `par` is the solver's optimal move count.
// Run: node scripts/buildLevels.mjs   (output is committed, so runtime never regenerates levels)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { solve } from '../client/src/game/core/solver.js';
import { createState, step } from '../client/src/game/core/engine.js';
import { bonusLevels } from './bonusLevels.mjs';
import { mechLevels } from './mechLevels.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.LEVELS_OUT || path.join(here, '../client/src/game/core/levels.data.js');
const WORLDS = ['Sunny Grove', 'Mossy Garden', 'Orchard Hills', 'Twilight Thicket', 'Crystal Burrow'];

// Legend: C crumbling leaf (vanishes after you leave it)  S mushroom spring (bounces the head up 2)
// Legend: J jelly (solid, springs the head up)  I ice (solid and slippery)  # solid platform  . air  ^ thorns  o lava pool  L locked gate  P exit portal  @ worm head  a apple  G golden  B mega  M mystery  K key  R rescue
// Side view with GRAVITY: if no worm segment has solid ground directly beneath it, the whole worm falls. Falling off the board = lava.
const HAND = [
  { name: 'First Bite', objective: { type: 'classic' }, wormDir: 'R', map: [
    '........', '........', '........', '........', '...@.aP.', '########', '........'] },
  { name: 'Over the Thorns', objective: { type: 'classic' }, wormDir: 'R', map: [
    '........', '........', '.....a..', '..@..^.P', '########', '........', '........'] },
  { name: 'Climb Up', objective: { type: 'classic' }, wormDir: 'R', map: [
    '........', '........', '.......P', '......##', '....a...', '..@.###.', '#####...', '........'] },
  { name: 'Long Reach', objective: { type: 'classic' }, wormDir: 'R', map: [
    '.........', '.........', '.........', '..@a....P', '####...##', '.........', '.........'] },
  { name: 'Leaf Bridge', objective: { type: 'classic' }, wormDir: 'R', map: [
    '.........', '.........', '..@..a..P', '####CC###', '.........', '.........'] },
  { name: 'Key and Door', objective: { type: 'key_gate' }, wormDir: 'R', map: [
    '.........', '.....###.', '..@aK.LP#', '#########', '.........', '.........', '.........'] },
  { name: 'Lost Ladybugs', objective: { type: 'rescue', target: 2 }, wormDir: 'R', map: [
    '.........', '.........', '.......R.', '..@..R..P', '#########', '.........', '.........'] },
  { name: 'Move Budget', objective: { type: 'limited_moves' }, wormDir: 'R', moveLimit: 14, map: [
    '........', '........', '.....a..', '..@....P', '########', '........', '........'] },
  { name: 'Mushroom Boost', objective: { type: 'classic' }, wormDir: 'R', map: [
    '.........', '.........', '......aP.', '.....####', '..@.S....', '#####....', '.........'] },
  { name: 'Thorn Garden', objective: { type: 'collection', target: 2 }, wormDir: 'R', map: [
    '.........', '..a...a..', '.........', '..@...^.P', '#########', '.........', '.........'] },
];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ADJ = ['Mossy', 'Sunny', 'Hidden', 'Twisty', 'Crunchy', 'Dewy', 'Sleepy', 'Windy', 'Golden', 'Tangled', 'Quiet', 'Rusty'];
const NOUN = ['Ledge', 'Hollow', 'Trail', 'Bridge', 'Orchard', 'Steps', 'Leap', 'Nook', 'Path', 'Garden', 'Ridge', 'Crossing'];

function cfg(n) {
  // Made for kids: full ground floor (falling never ends the run), short routes, very few hazards.
  const base = { rows: [7, 8], cols: [8, 8], tiers: 2, golden: 0, mega: 0, movers: 0, thorns: [0, 0], leaves: false, springs: false, slack: 14 };
  // Each world has its own trick, and hazards build up as the levels go on.
  // Candy Land: bouncy jelly, first thorns from level 15.
  if (n <= 20) return { ...base, diff: 'easy', jelly: true, apples: [1, 2], minPar: n < 13 ? 3 : 4 + Math.floor((n - 13) / 3), maxPar: n === 11 ? 7 : n === 12 ? 9 : 13,
    thorns: n < 15 ? [0, 0] : [1, 1], objs: ['classic', 'collection', 'classic', 'length', 'rescue'] };
  // Crystal Cave: thorns, and crumbling leaves on every other level.
  if (n <= 30) return { ...base, diff: 'medium', apples: [2, 2], minPar: 6 + Math.floor((n - 21) / 3), maxPar: 15, golden: 1,
    thorns: n < 24 ? [1, 1] : [1, 2], pits: n >= 23 && n % 2 === 1, mystery: n % 4 === 2, block: n === 24 || n === 28, leaves: n % 2 === 0, springs: n % 5 === 0,
    objs: ['classic', 'key_gate', 'limited_moves', 'rescue', 'perfect_route', 'collection', 'length'] };
  // Frozen Valley: ice floors and ledges, rocks to stop against, thorns from level 34.
  if (n <= 40) return { ...base, diff: 'hard', ice: true, apples: [2, 3], golden: 1, mega: 1, thorns: n < 34 ? [0, 0] : [1, 1], mystery: n === 35 || n === 39, block: false,
    // the first two levels are short, to teach the ice
    minPar: n < 33 ? 3 : 4 + Math.floor((n - 31) / 3), maxPar: n === 31 ? 6 : n === 32 ? 8 : 14,
    objs: ['classic', 'collection', 'classic', 'rescue', 'key_gate', 'length', 'limited_moves'] };
  // Dark Castle: thorns, saw blades and crumbling leaves.
  return { ...base, diff: 'expert', rows: [8, 9], cols: [9, 9], tiers: 3, apples: [2, 3], minPar: 8 + Math.floor((n - 41) / 3), maxPar: 18, golden: 1, mega: 1, thorns: [1, 2], pits: n % 2 === 0, mystery: n % 3 === 0, block: n === 44 || n === 48,
    leaves: n % 3 === 0, springs: n % 5 === 0, movers: n % 2 === 1 ? 1 : 0, objs: ['key_gate', 'limited_moves', 'rescue', 'length', 'classic', 'collection'] };
}

function generate(n, attempt) {
  const R = rng(n * 7919 + attempt * 104729);
  const ri = (lo, hi) => lo + Math.floor(R() * (hi - lo + 1));
  const c = cfg(n);
  const rows = ri(c.rows[0], c.rows[1]);
  const cols = ri(c.cols[0], c.cols[1]);
  const g = Array.from({ length: rows }, () => Array(cols).fill('.'));
  const inb = (r, col) => r >= 0 && col >= 0 && r < rows && col < cols;
  const free = (r, col) => inb(r, col) && g[r][col] === '.';
  // platforms, tier by tier from the bottom
  const plats = []; // {y, c0, c1, tier}
  let y = rows - 2;
  for (let tier = 0; tier < c.tiers && y >= 3; tier++) {
    const count = tier === 0 ? 1 : ri(1, 2);
    let lastEnd = -2;
    for (let k = 0; k < count; k++) {
      const w = tier === 0 ? cols : ri(3, 4);
      const lo = Math.max(0, lastEnd + 2);
      if (lo + w > cols) break;
      const c0 = ri(lo, cols - w);
      const thick = 1;
      for (let rr = y; rr < Math.min(rows - 1, y + thick); rr++) for (let cc = c0; cc < c0 + w; cc++) g[rr][cc] = '#';
      plats.push({ y, c0, c1: c0 + w - 1, tier });
      lastEnd = c0 + w - 1;
    }
    y -= ri(1, 2);
  }
  if (plats.length < 2) return null;
  const start = plats[0];
  const wormDir = 'R';
  const wormLen = 3;
  const head = [start.y - 1, start.c0 + 2 + ri(0, 1)];
  const nearHead = (r, col) => Math.abs(r - head[0]) + Math.abs(col - head[1]) <= 2;
  const wormCells = [0, 1, 2].map((i) => [head[0], head[1] - i]);
  const isWorm = (r, col) => wormCells.some(([a, b]) => a === r && b === col);
  const objType = c.objs[(n + attempt) % c.objs.length];
  const top = plats.filter((p) => p.tier === Math.max(...plats.map((q) => q.tier)));
  const goalPlat = top[ri(0, top.length - 1)];
  let portal;
  if (objType === 'key_gate') {
    // little hut: row y-1 = L P #, row y-2 = # # #
    if (goalPlat.c1 - goalPlat.c0 < 2 || goalPlat.y - 2 < 0) return null;
    const c0 = ri(goalPlat.c0, goalPlat.c1 - 2);
    const r = goalPlat.y - 1;
    const cells = [[r, c0], [r, c0 + 1], [r, c0 + 2], [r - 1, c0], [r - 1, c0 + 1], [r - 1, c0 + 2]];
    if (!cells.every(([a, b]) => free(a, b))) return null;
    g[r][c0] = 'L'; g[r][c0 + 1] = 'P'; g[r][c0 + 2] = '#';
    g[r - 1][c0] = '#'; g[r - 1][c0 + 1] = '#'; g[r - 1][c0 + 2] = '#';
    portal = [r, c0 + 1];
  } else {
    for (let t = 0; t < 40 && !portal; t++) {
      const col = ri(goalPlat.c0, goalPlat.c1);
      if (free(goalPlat.y - 1, col)) { g[goalPlat.y - 1][col] = 'P'; portal = [goalPlat.y - 1, col]; }
    }
    if (!portal) return null;
  }
  const airNear = (p) => {
    for (let t = 0; t < 60; t++) {
      const col = Math.min(cols - 1, Math.max(0, ri(p.c0 - 1, p.c1 + 1)));
      const r = p.y - 1 - ri(0, 2);
      if (free(r, col) && !isWorm(r, col) && !(r === head[0] && col === head[1])) return [r, col];
    }
    return null;
  };
  const putItem = (ch) => {
    for (let t = 0; t < 80; t++) {
      const p = plats[ri(0, plats.length - 1)];
      const pos = airNear(p);
      if (pos && !nearHead(pos[0], pos[1])) { g[pos[0]][pos[1]] = ch; return pos; }
    }
    return null;
  };
  const apples = ri(c.apples[0], c.apples[1]);
  let goldenLeft = c.golden, megaLeft = c.mega;
  const noMystery = objType === 'limited_moves' || c.diff === 'easy' || n > 0;
  for (let i = 0; i < apples + (objType === 'collection' ? 1 : 0); i++) {
    let ch = 'a';
    if (c.mystery && i === apples - 1 && i > 0) ch = 'M';
    else if (goldenLeft && i === 0) { ch = 'G'; goldenLeft--; }
    else if (megaLeft && i === 1 && objType !== 'length') { ch = 'B'; megaLeft--; }
    else if (!noMystery && i === 2 && R() < 0.4) ch = 'M';
    if (!putItem(ch)) return null;
  }
  if (objType === 'key_gate' && !putItem('K')) return null;
  let target;
  if (objType === 'collection') target = Math.max(2, apples);
  if (objType === 'length') target = wormLen + Math.max(2, apples - 1);
  if (objType === 'rescue') { target = 2; for (let i = 0; i < 2; i++) if (!putItem('R')) return null; }
  // thorns sit on top of platforms
  const thorns = ri(c.thorns[0], c.thorns[1]);
  for (let i = 0; i < thorns; i++) {
    for (let t = 0; t < 40; t++) {
      const p = plats[ri(0, plats.length - 1)];
      const col = ri(p.c0, p.c1);
      if (free(p.y - 1, col) && !nearHead(p.y - 1, col) && !(p.y - 1 === portal[0] && Math.abs(col - portal[1]) <= 0)) { g[p.y - 1][col] = '^'; break; }
    }
  }
  if (c.pits) {
    for (let t = 0; t < 40; t++) {
      const p = plats[ri(0, plats.length - 1)];
      const col = ri(p.c0, p.c1);
      if (free(p.y - 1, col) && !nearHead(p.y - 1, col) && !isWorm(p.y - 1, col)) { g[p.y - 1][col] = 'o'; break; }
    }
  }
  // saw blades patrol a 3-cell stretch just above a platform
  const movers = [];
  if (c.movers) {
    for (let t = 0; t < 60 && movers.length < 1; t++) {
      const p = plats[ri(1, plats.length - 1)];
      if (p.c1 - p.c0 < 2) continue;
      const c0 = ri(p.c0, p.c1 - 2);
      const r = p.y - 1;
      const cells = [[r, c0], [r, c0 + 1], [r, c0 + 2]];
      if (cells.every(([a, b]) => free(a, b))) movers.push({ path: cells });
    }
  }
  // a moving block slides back and forth and gets in the way
  if (c.block) {
    for (let t = 0; t < 60 && movers.length < 1; t++) {
      const p = plats[ri(0, plats.length - 1)];
      if (p.c1 - p.c0 < 2) continue;
      const c0 = ri(p.c0, p.c1 - 2);
      const cells = [0, 1, 2].map((k) => [p.y - 1, c0 + k]);
      if (cells.every(([a, z]) => free(a, z) && !nearHead(a, z))) movers.push({ path: cells, block: true });
    }
  }
  // crumbling leaves replace the outer cell of a non-start platform; springs sit on a platform top
  let wantLeaf = false, wantSpring = false;
  if (c.leaves) {
    const cand = plats.filter((p) => p !== start && p.c1 - p.c0 >= 2);
    if (cand.length) {
      const p = cand[ri(0, cand.length - 1)];
      const cc = R() < 0.5 ? p.c0 : p.c1;
      if (g[p.y][cc] === '#') { g[p.y][cc] = 'C'; wantLeaf = true; }
    }
  }
  if (c.springs) {
    for (let t = 0; t < 40 && !wantSpring; t++) {
      const p = plats[ri(0, plats.length - 1)];
      const col = ri(p.c0, p.c1);
      if (free(p.y - 1, col) && !nearHead(p.y - 1, col)) { g[p.y - 1][col] = 'S'; wantSpring = true; }
    }
  }
  // turn stretches of each platform into ice and drop rocks on it to stop against
  if (c.ice) {
    for (const p of plats) {
      const len = Math.min(p.c1 - p.c0 + 1, ri(3, 6));
      const from = ri(p.c0, p.c1 - len + 1);
      for (let cc = from; cc < from + len; cc++) if (g[p.y][cc] === '#') g[p.y][cc] = 'I';
    }
    for (let k = ri(1, 2), t = 0; k > 0 && t < 60; t++) {
      const p = plats[ri(0, plats.length - 1)];
      const col = ri(p.c0, p.c1);
      if (g[p.y][col] === 'I' && free(p.y - 1, col) && !nearHead(p.y - 1, col)) { g[p.y - 1][col] = '#'; k--; }
    }
  }
  // jelly blocks: only where the head has room to spring up
  if (c.jelly) {
    for (let k = ri(1, 2), t = 0; k > 0 && t < 80; t++) {
      const p = plats[ri(0, plats.length - 1)];
      const col = ri(p.c0, p.c1);
      if (g[p.y][col] === '#' && free(p.y - 1, col) && free(p.y - 2, col) && !isWorm(p.y - 1, col)) { g[p.y][col] = 'J'; k--; }
    }
  }
  const map = g.map((row, r) => row.map((ch, col) => (r === head[0] && col === head[1] ? '@' : ch)).join(''));
  const level = {
    id: n, name: `${ADJ[ri(0, ADJ.length - 1)]} ${NOUN[ri(0, NOUN.length - 1)]}`,
    world: WORLDS[Math.floor((n - 1) / 10)], difficulty: c.diff,
    rows, cols, map, wormDir, wormLen,
    objective: target ? { type: objType, target } : { type: objType },
    moveLimit: null, movers,
  };
  return { level, cfg: c, objType, wantLeaf, wantSpring };
}

function finalize(raw, id) {
  const level = { ...raw, id };
  const res = solve(level, null, { maxNodes: 220000 });
  if (!res.solvable) return null;
  level.par = res.path.length;
  level.solutionLength = res.path.length;
  return level;
}

const levels = [];
const report = [];
HAND.forEach((h, i) => {
  const id = i + 1;
  const widths = new Set(h.map.map((r) => r.length));
  if (widths.size !== 1) { console.error(`HAND LEVEL ${id} rows have different widths`); process.exit(1); }
  const base = {
    id, name: h.name, world: WORLDS[0], difficulty: 'tutorial', rows: h.map.length, cols: h.map[0].length,
    map: h.map, wormDir: h.wormDir, wormLen: 3, objective: h.objective, moveLimit: h.moveLimit || null, movers: h.movers || [],
  };
  const done = finalize(base, id);
  if (!done) { console.error(`HAND LEVEL ${id} (${h.name}) IS NOT SOLVABLE`); process.exitCode = 1; return; }
  if (done.moveLimit && done.par > done.moveLimit) { console.error(`HAND LEVEL ${id} par ${done.par} > limit ${done.moveLimit}`); process.exitCode = 1; }
  levels.push(done);
  report.push(`L${id} hand par=${done.par}`);
});
if (process.exitCode) process.exit(1);

for (let n = 11; n <= 50; n++) {
  let done = null;
  for (let attempt = 0; attempt < 1500 && !done; attempt++) {
    const g = generate(n, attempt);
    if (!g) continue;
    const lvl = g.level;
    if (lvl.objective.type === 'perfect_route' && lvl.movers.length) continue;
    const probe = solve(lvl, null, { maxNodes: 120000 });
    if (!probe.solvable || probe.path.length < g.cfg.minPar || probe.path.length > g.cfg.maxPar) continue;
    // hazards must really be there, and the route must pass close to one
    const find = (want) => lvl.map.flatMap((row, r) => [...row].flatMap((ch, col) => (ch === want ? [[r, col]] : [])));
    const thorns = find('^');
    const pits = find('o');
    if (thorns.length < g.cfg.thorns[0] || (g.cfg.pits && !pits.length)) continue;
    if (g.cfg.mystery && !find('M').length) continue;
    if (g.cfg.block) {
      if (!lvl.movers.length) continue;
      const open = solve({ ...lvl, movers: [] }, null, { maxNodes: 120000 });
      if (open.solvable && open.path.join() === probe.path.join()) continue;
    }
    const hazards = thorns.concat(pits);
    if (g.cfg.movers && !lvl.movers.length) continue;
    const near = hazards.concat(lvl.movers.flatMap((m) => m.path));
    if (near.length) {
      let st = createState(lvl), close = false;
      for (const d of probe.path) { st = step(lvl, st, d).state; if (near.some(([r, col]) => Math.abs(r - st.worm[0][0]) + Math.abs(col - st.worm[0][1]) <= 2)) close = true; }
      if (!close) continue;
    }
    if (g.cfg.jelly) {
      let st = createState(lvl), bounces = 0;
      for (const d of probe.path) { st = step(lvl, st, d).state; if (st.bounced > 0) bounces++; }
      if (bounces < 1) continue;
      const dry = solve({ ...lvl, map: lvl.map.map((row) => row.replaceAll('J', '#')) }, null, { maxNodes: 120000 });
      if (dry.solvable && dry.path.join() === probe.path.join()) continue;
    }
    if (g.cfg.ice) {
      // the ice must matter: the best route slides, and it is different from the route on normal ground
      let st = createState(lvl), slides = 0;
      for (const d of probe.path) { st = step(lvl, st, d).state; if (st.slid > 0) slides++; }
      if (slides < (n < 34 ? 1 : 2)) continue;
      const dry = solve({ ...lvl, map: lvl.map.map((row) => row.replaceAll('I', '#')) }, null, { maxNodes: 120000 });
      if (dry.solvable && dry.path.join() === probe.path.join()) continue;
    }
    if (g.wantLeaf || g.wantSpring) {
      let st = createState(lvl), usedLeaf = false, usedSpring = false;
      for (const d of probe.path) { st = step(lvl, st, d).state; if (st.crumbled) usedLeaf = true; if (st.lastEvent === 'spring') usedSpring = true; }
      if ((g.wantLeaf && !usedLeaf) || (g.wantSpring && !usedSpring)) continue;
    }
    lvl.par = probe.path.length;
    if (lvl.objective.type === 'limited_moves') {
      lvl.moveLimit = lvl.par + g.cfg.slack;
      if (!solve(lvl, null, { maxNodes: 120000 }).solvable) continue;
    }
    lvl.solutionLength = lvl.par;
    done = lvl;
  }
  if (!done) { console.error(`could not generate level ${n}`); process.exit(1); }
  levels.push(done);
  report.push(`L${n} ${done.difficulty} ${done.objective.type} ${done.rows}x${done.cols} par=${done.par}${done.moveLimit ? ' limit=' + done.moveLimit : ''}`);
}

for (const l of [...bonusLevels(), ...mechLevels()]) {
  levels.push(l);
  report.push(`L${l.id} ${l.mechanics.join('+')} ${l.objective.type} ${l.rows}x${l.cols} par=${l.par}`);
}

const src = `// AUTO-GENERATED by scripts/buildLevels.mjs - do not edit by hand.\n// Every level here was proven solvable by the BFS solver (see solver.js).\nexport default ${JSON.stringify(levels)};\n`;
fs.writeFileSync(OUT, src);
console.log(report.join('\n'));
console.log(`\nWrote ${levels.length} levels -> ${OUT}`);
