// Levels 111-120 ("Clockwork Grove"): the newest mechanics.
//   Y  Time apple     (timed levels: +5 seconds, never required)
//   V  Rotating spike (deadly on every second move)
//   H  Breakable brick (only a worm of length 4+ smashes through)
// Each level is generated, then proven solvable by the BFS solver, and the new tile has to matter
// (the level plays differently, or stops being solvable, when the tile is removed).
import { solve } from '../client/src/game/core/solver.js';
import { createState, step } from '../client/src/game/core/engine.js';

const NAMES = ['Tick Tock', 'Clock Hands', 'Spin Cycle', 'Dancing Thorns', 'Brick Breaker', 'Strong Jaws', 'Spike & Smash', 'Beat the Clock', 'Pendulum', 'Clockwork Finale'];
// kinds per level: time = timed level with Time apples, spin = rotating spikes, brick = breakable bricks
const PLAN = [['time'], ['time'], ['spin'], ['spin'], ['brick'], ['brick'], ['spin', 'brick'], ['time', 'spin'], ['time', 'brick'], ['time', 'spin', 'brick']];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generate(n, attempt) {
  const R = rng(n * 7919 + attempt * 104729);
  const ri = (lo, hi) => lo + Math.floor(R() * (hi - lo + 1));
  const kinds = PLAN[n - 111];
  const rows = 8, floor = 6, walk = 5;
  const cols = ri(13, 16);
  const g = Array.from({ length: rows }, () => Array(cols).fill('.'));
  g[floor].fill('#');
  g[walk][2] = '@';
  const put = (ch, [a, b], rowsOk = [walk]) => {
    for (let t = 0; t < 50; t++) {
      const r = rowsOk[ri(0, rowsOk.length - 1)], c = ri(a, b);
      if (g[r][c] === '.' && !(r === walk && c <= 2)) { g[r][c] = ch; return [r, c]; }
    }
    return null;
  };
  // a couple of ledges to climb
  for (let k = 0; k < ri(1, 2); k++) {
    const len = ri(2, 4), c0 = ri(4, cols - len - 3);
    for (let c = c0; c < c0 + len; c++) if (g[walk][c] === '.') g[walk - 1][c] = '#';
  }
  g[walk][cols - 2] = 'P';
  let brickCol = null;
  if (kinds.includes('brick')) {
    brickCol = ri(7, cols - 5);
    for (let r = 0; r <= walk; r++) if (g[r][brickCol] === '.') g[r][brickCol] = 'H';
    if (!put('a', [3, brickCol - 2])) return null; // the worm must grow before the wall
  }
  put('a', [3, cols - 3]);
  put('a', [3, cols - 3], [walk, walk - 2]);
  if (kinds.includes('spin')) for (let k = 0; k < (kinds.length > 2 ? 1 : ri(2, 3)); k++) put('V', [4, cols - 4]);
  if (kinds.includes('time')) { put('Y', [3, cols - 4]); put('Y', [3, cols - 4], [walk, walk - 2]); }
  const level = {
    id: n, name: NAMES[n - 111], world: 'Clockwork Grove', difficulty: 'bonus', rows, cols, map: g.map((r) => r.join('')),
    wormDir: 'R', wormLen: 3, objective: { type: 'classic' }, moveLimit: null, movers: [], mechanics: kinds,
  };
  return { level, kinds };
}

const swap = (level, from, to) => ({ ...level, map: level.map.map((row) => row.replaceAll(from, to)) });

export function mechLevels() {
  const out = [];
  const seen = new Set();
  for (let n = 111; n <= 120; n++) {
    let done = null;
    for (let attempt = 0; attempt < 8000 && !done; attempt++) {
      const g = generate(n, attempt);
      if (!g || seen.has(g.level.map.join())) continue;
      const lvl = g.level;
      const res = solve(lvl, null, { maxNodes: 150000 });
      const minPar = 9 + (n - 111) / 2;
      if (!res.solvable || res.path.length < minPar || res.path.length > 30) continue;
      const k = g.kinds;
      if (k.includes('brick')) { const dry = solve(swap(lvl, 'H', '#'), null, { maxNodes: 150000 }); if (dry.solvable) continue; }
      if (k.includes('spin')) { const dry = solve(swap(lvl, 'V', '.'), null, { maxNodes: 150000 }); if (dry.solvable && dry.path.join() === res.path.join()) continue; }
      if (k.includes('time')) {
        let st = createState(lvl);
        for (const d of res.path) st = step(lvl, st, d).state;
        if (!st.timeApples) continue; // the route must pass a Time apple
      }
      seen.add(lvl.map.join());
      const par = res.path.length;
      done = { ...lvl, par, solutionLength: par };
      if (k.includes('time')) done.timeLimit = Math.ceil(par * 1.3) + 10;
    }
    if (!done) throw new Error(`could not generate level ${n}`);
    out.push(done);
  }
  return out;
}
