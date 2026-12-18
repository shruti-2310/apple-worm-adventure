// Levels 51-110: one new obstacle per world, mixed in the last world. Every level splits the board with
// a wall, so the only way to the far side is through that obstacle, and the BFS solver proves it works.
import { solve } from '../client/src/game/core/solver.js';

const WORLDS = ['Portal Peaks', 'Switch Works', 'Pressure Caves', 'Arrow Canyon', 'Block Yard', 'Grand Finale'];
const KINDS = ['teleport', 'switch', 'plate', 'oneway', 'box'];
const NOUN = ['Gap', 'Vault', 'Passage', 'Court', 'Tunnel', 'Terrace', 'Junction', 'Keep', 'Loop', 'Run'];
const ADJ = ['Clever', 'Secret', 'Bouncy', 'Ancient', 'Sparkly', 'Zigzag', 'Lucky', 'Curious', 'Deep', 'Bright'];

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
  const R = rng(n * 9176 + attempt * 77713);
  const ri = (lo, hi) => lo + Math.floor(R() * (hi - lo + 1));
  const world = Math.floor((n - 51) / 10);
  const kinds = world < 5 ? [KINDS[world]] : [KINDS[n % 5], KINDS[(n + 1 + Math.floor((n - 101) / 5)) % 5]];
  if (kinds.length === 2 && kinds[0] === kinds[1]) kinds[1] = KINDS[(n + 2) % 5];
  // a block that holds a plate and a second plate door would share the plate: use a switch instead
  if (kinds.includes('plate') && kinds.includes('box')) kinds[kinds.indexOf('plate')] = 'switch';
  const rows = 7;
  const floor = rows - 2;
  const walk = floor - 1;
  const chambers = kinds.length + 1;
  const widths = kinds.length === 1 ? [ri(5, 6), 4] : [ri(5, 6), 4, 3];
  const cols = widths.reduce((a, b) => a + b, 0) + kinds.length;
  const g = Array.from({ length: rows }, () => Array(cols).fill('.'));
  g[floor].fill('#');
  const spans = []; // [first, last] column of each chamber
  let x = 0;
  for (let i = 0; i < chambers; i++) {
    spans.push([x, x + widths[i] - 1]);
    x += widths[i];
    if (i < kinds.length) { for (let r = 0; r < floor; r++) g[r][x] = '#'; x++; }
  }
  const head = [walk, 2];
  g[walk][2] = '@';
  const isStart = (r, c) => r === walk && c <= 2;
  const free = (r, c) => r >= 0 && c >= 0 && r < rows && c < cols && g[r][c] === '.' && !isStart(r, c);
  const put = (ch, [a, b], rowsAllowed = [walk - 2, walk - 1, walk]) => {
    for (let t = 0; t < 60; t++) {
      const r = rowsAllowed[ri(0, rowsAllowed.length - 1)];
      const c = ri(a, b);
      if (free(r, c)) { g[r][c] = ch; return [r, c]; }
    }
    return null;
  };
  // one small ledge per chamber
  spans.forEach(([a, b]) => {
    if (R() < 0.25) return;
    const len = ri(2, 3);
    const c0 = ri(a, Math.max(a, b - len + 1));
    for (let c = c0; c < c0 + len && c <= b; c++) if (g[walk - 1][c] === '.') g[walk - 1][c] = '#';
  });
  for (let i = 0; i < kinds.length; i++) {
    const wallX = spans[i][1] + 1;
    const [a, b] = spans[i];
    switch (kinds[i]) {
      case 'teleport': {
        if (!put('T', [Math.max(a, 3), b], [walk, walk - 2]) || !put('T', spans[i + 1], [walk, walk - 2])) return null;
        break;
      }
      case 'switch':
        g[walk][wallX] = 'D';
        if (!put('X', [i ? a : 0, b - 1])) return null;
        break;
      case 'plate':
        g[walk][wallX] = 'E';
        if (!put('Q', [i ? a : 3, b - 1], [walk])) return null;
        break;
      case 'oneway':
        g[walk][wallX] = '>';
        if (!put(R() < 0.5 ? '>' : '<', [i ? a + 1 : 4, b - 1], [walk])) return null;
        break;
      case 'box': {
        g[walk][wallX] = 'E';
        const boxAt = i ? a : 3;
        const plateAt = Math.min(b - 1, boxAt + ri(1, 2));
        if (plateAt <= boxAt || !free(walk, boxAt) || !free(walk, plateAt)) return null;
        for (let c = boxAt; c <= b; c++) if (g[walk - 1][c] === '#') g[walk - 1][c] = '.';
        g[walk][boxAt] = 'O';
        g[walk][plateAt] = 'Q';
        break;
      }
      default: break;
    }
  }
  const last = spans[chambers - 1];
  if (!put('P', last, [walk, walk - 2])) return null;
  const types = ['classic', 'classic', 'collection', 'length', 'rescue'];
  const type = types[(n + attempt) % types.length];
  if (!put(n % 4 === 0 ? 'G' : 'a', spans[0])) return null;
  if (!put('a', last)) return null;
  if (type === 'collection' && !put('a', spans[ri(0, chambers - 1)])) return null;
  if (type === 'rescue' && (!put('R', spans[0]) || !put('R', last))) return null;
  if (n % 3 === 0) put('^', [3, cols - 1], [walk]);
  const objective = { type };
  if (type === 'collection') objective.target = 2;
  if (type === 'length') objective.target = 5;
  if (type === 'rescue') objective.target = 2;
  return {
    kinds,
    level: {
      id: n, name: `${ADJ[ri(0, 9)]} ${NOUN[ri(0, 9)]}`, world: WORLDS[world], difficulty: 'bonus', rows, cols,
      map: g.map((row) => row.join('')), wormDir: 'R', wormLen: 3, objective, moveLimit: null, movers: [], mechanics: kinds,
    },
  };
}

export function bonusLevels() {
  const out = [];
  const seen = new Set();
  for (let n = 51; n <= 110; n++) {
    const step = (n - 51) % 10;
    const minPar = n > 100 ? 10 : 5 + Math.floor(step / 3);
    let done = null;
    for (let attempt = 0; attempt < 6000 && !done; attempt++) {
      const g = generate(n, attempt);
      if (!g || seen.has(g.level.map.join())) continue;
      const res = solve(g.level, null, { maxNodes: 120000 });
      if (!res.solvable || res.path.length < minPar || res.path.length > (n > 100 ? 34 : 24)) continue;
      seen.add(g.level.map.join());
      done = { ...g.level, par: res.path.length, solutionLength: res.path.length };
    }
    if (!done) throw new Error(`could not generate level ${n}`);
    out.push(done);
  }
  return out;
}
