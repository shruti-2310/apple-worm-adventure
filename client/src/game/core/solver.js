import { createState, step, DIR_KEYS } from './engine.js';

function keyOf(s, parity) {
  let k = '';
  for (let i = 0; i < s.worm.length; i++) k += s.worm[i][0] * 32 + s.worm[i][1] + '.';
  k += '|' + s.mask + '|' + s.grow + '|' + (s.hasKey ? 1 : 0) + '|' + s.crumbled + '|' + s.broken + '|' + s.timeApples + (parity ? '|p' + (s.moves & 1) : '');
  for (let i = 0; i < s.boxes.length; i++) k += '|b' + (s.boxes[i][0] * 32 + s.boxes[i][1]);
  if (s.switched) k += '|x';
  for (let i = 0; i < s.movers.length; i++) k += '|' + s.movers[i][0] * 2 + (s.movers[i][1] > 0 ? 1 : 0);
  return k;
}

/**
 * Breadth-first solver: returns the shortest list of directions that completes the level,
 * starting from `from` (defaults to the initial state). Also used for hints and level validation.
 */
export function solve(level, from = null, opts = {}) {
  const maxNodes = opts.maxNodes || 250000;
  const start = from || createState(level);
  if (start.status !== 'playing') return { solvable: false, path: [], nodes: 0 };
  const seen = new Map();
  const parity = level.map.some((row) => row.includes('V'));
  const startKey = keyOf(start, parity);
  seen.set(startKey, null);
  let frontier = [{ s: start, key: startKey }];
  const parents = new Map(); // key -> [parentKey, dir]
  let nodes = 0;
  while (frontier.length) {
    const next = [];
    for (const { s, key } of frontier) {
      for (const d of DIR_KEYS) {
        const res = step(level, s, d);
        if (!res.ok) continue; // blocked, neck, or fatal
        const ns = res.state;
        if (ns.status === 'failed' || ns.status === 'out_of_moves') continue;
        const k = keyOf(ns, parity);
        if (seen.has(k)) continue;
        seen.set(k, true);
        parents.set(k, [key, d]);
        if (ns.status === 'completed') {
          const path = [];
          let cur = k;
          while (parents.has(cur)) {
            const [pk, pd] = parents.get(cur);
            path.push(pd);
            cur = pk;
          }
          return { solvable: true, path: path.reverse(), nodes };
        }
        next.push({ s: ns, key: k });
        if (++nodes > maxNodes) return { solvable: false, path: [], nodes, capped: true };
      }
    }
    frontier = next;
  }
  return { solvable: false, path: [], nodes };
}

export function isLevelSolvable(level, opts) {
  return solve(level, null, opts).solvable;
}
