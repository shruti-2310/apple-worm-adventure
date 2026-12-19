// Pure, deterministic game engine. NO imports and NO browser/Node APIs, so the exact same
// file runs in the browser (live play) and on the server (replay-based verification).

export const DIRS = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };
export const DIR_KEYS = ['U', 'D', 'L', 'R'];
export const UNDO_TOKEN = 'Z';

export const POINTS = {
  apple: 10,
  golden: 50,
  mega: 20,
  rescue: 30,
  completion: 100,
  perfect: 250,
  noRevive: 50,
  perSpareMove: 5,
  time: 15,
};

// Timed levels (level.timeLimit, seconds): each Time apple adds this many seconds.
export const TIME_BONUS_SECONDS = 5;
// A breakable brick only gives way to a worm at least this long.
export const BRICK_MIN_LENGTH = 4;

/** Seconds a timed level allows for the state `s` (null on levels without a clock). */
export function timeAllowance(level, s) {
  return level.timeLimit ? level.timeLimit + (s?.timeApples || 0) * TIME_BONUS_SECONDS : null;
}

/** Rotating spikes are deadly on every second move (the move number AFTER the step). */
export const spikeActive = (moves) => moves % 2 === 0;

const ITEM_CHARS = new Set(['a', 'G', 'B', 'M', 'K', 'R', 'Y']);
const APPLE_CHARS = new Set(['a', 'G', 'B', 'M']);
const parsedCache = new WeakMap();

/** Parse the ASCII map of a level once (cached). */
export function parseLevel(level) {
  const hit = parsedCache.get(level);
  if (hit) return hit;
  const rows = level.map.length;
  const cols = level.map[0].length;
  const grid = [];
  const items = []; // [{r,c,type}]
  let head = null;
  let portal = null;
  const leaves = [];
  const leafIndex = {};
  const boxes = []; // pushable blocks (start positions)
  const teleports = []; // the two linked teleporter cells
  const bricks = []; // breakable bricks
  const brickIndex = {};
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const ch = level.map[r][c];
      if (ch === '@') {
        head = [r, c];
        row.push('.');
      } else if (ch === 'O') {
        boxes.push([r, c]);
        row.push('.');
      } else if (ITEM_CHARS.has(ch)) {
        items.push({ r, c, type: ch });
        row.push('.');
      } else {
        if (ch === 'P') portal = [r, c];
        if (ch === 'T') teleports.push([r, c]);
        if (ch === 'H') { brickIndex[r + ',' + c] = bricks.length; bricks.push([r, c]); }
        if (ch === 'C') { leafIndex[r + ',' + c] = leaves.length; leaves.push([r, c]); }
        row.push(ch);
      }
    }
    grid.push(row);
  }
  if (!head) throw new Error(`Level ${level.id}: no worm head (@)`);
  const [dr, dc] = DIRS[level.wormDir || 'R'];
  const len = level.wormLen || 3;
  const worm = [];
  for (let i = 0; i < len; i++) worm.push([head[0] - dr * i, head[1] - dc * i]);
  const itemIndex = {};
  items.forEach((it, i) => (itemIndex[it.r + ',' + it.c] = i));
  const parsed = {
    rows,
    cols,
    grid,
    items,
    itemIndex,
    worm,
    portal,
    totalApples: items.filter((i) => APPLE_CHARS.has(i.type)).length,
    movers: level.movers || [],
    leaves,
    leafIndex,
    boxes,
    teleports,
    bricks,
    brickIndex,
  };
  parsedCache.set(level, parsed);
  return parsed;
}

export function createState(level, extraMoves = 0) {
  const p = parseLevel(level);
  return {
    worm: p.worm.map((c) => [c[0], c[1]]),
    mask: 0, // bit i set => item i already collected
    grow: 0, // pending growth segments
    applesEaten: 0,
    golden: 0,
    rescued: 0,
    hasKey: false,
    moves: 0,
    invalid: 0,
    score: 0,
    extra: extraMoves,
    movers: p.movers.map(() => [0, 1]), // [index, direction]
    boxes: p.boxes.map((b) => [b[0], b[1]]),
    switched: false, // state of the switch-controlled doors
    status: 'playing', // playing | completed | failed | out_of_moves
    reason: null,
    lastEvent: null,
    fell: 0,
    slid: 0, // cells slid on ice during the last move
    bounced: 0, // cells the head sprang up off jelly during the last move
    crumbled: 0, // bit i set => leaf platform i has crumbled away
    broken: 0, // bit i set => breakable brick i has been smashed
    timeApples: 0, // Time apples eaten (each adds seconds on timed levels)
  };
}

export function moverCells(level, s) {
  const p = parseLevel(level);
  return p.movers.map((m, i) => m.path[s.movers[i][0]]);
}

export function remainingItems(level, s) {
  const p = parseLevel(level);
  return p.items.filter((_, i) => !(s.mask & (1 << i)));
}

export function objectiveMet(level, s) {
  const p = parseLevel(level);
  const o = level.objective;
  switch (o.type) {
    case 'collection':
      return s.applesEaten >= o.target;
    case 'length':
      return s.worm.length >= o.target;
    case 'rescue':
      return s.rescued >= o.target;
    case 'key_gate':
      return s.hasKey && s.applesEaten >= p.totalApples;
    default: // classic, limited_moves, perfect_route
      return s.applesEaten >= p.totalApples;
  }
}

export function objectiveProgress(level, s) {
  const p = parseLevel(level);
  const o = level.objective;
  switch (o.type) {
    case 'collection':
      return { label: 'Apples', have: s.applesEaten, need: o.target };
    case 'length':
      return { label: 'Length', have: s.worm.length, need: o.target };
    case 'rescue':
      return { label: 'Rescued', have: s.rescued, need: o.target };
    case 'key_gate':
      return { label: 'Key + apples', have: (s.hasKey ? 1 : 0) + s.applesEaten, need: 1 + p.totalApples };
    default:
      return { label: 'Apples', have: s.applesEaten, need: p.totalApples };
  }
}

function mysteryEffect(level, moves, r, c) {
  // Deterministic "random" effect so the server can replay it exactly.
  const h = (level.id * 31 + moves * 17 + r * 7 + c * 3) % 3;
  return h; // 0: grow +2, 1: +40 score, 2: +3 moves (or +30 score if no limit)
}

function failState(s, r, c, reason) {
  return {
    state: { ...s, worm: [[r, c], ...s.worm.slice(0, -1)], moves: s.moves + 1, status: 'failed', reason, lastEvent: 'fail' },
    ok: false,
    event: 'fail',
  };
}

const at = (list, r, c) => list.some((x) => x[0] === r && x[1] === c);

/** A pressure plate is held while any worm segment or pushable block rests on it. */
export function plateHeld(level, s) {
  const p = parseLevel(level);
  return s.worm.some((w) => p.grid[w[0]]?.[w[1]] === 'Q') || s.boxes.some((b) => p.grid[b[0]]?.[b[1]] === 'Q');
}

// Locked gate (key), switch door (toggle) and plate door (held).
function closedDoor(p, s, t) {
  if (t === 'L') return !s.hasKey;
  if (t === 'D') return !s.switched;
  if (t === 'E') return !(s.worm.some((w) => p.grid[w[0]]?.[w[1]] === 'Q') || s.boxes.some((b) => p.grid[b[0]]?.[b[1]] === 'Q'));
  return false;
}

function solidAt(p, s, r, c) {
  if (r < 0 || c < 0 || c >= p.cols) return false;
  if (r >= p.rows) return false; // below the board is lava / void
  const t = p.grid[r][c];
  if (t === 'C') return !(s.crumbled & (1 << p.leafIndex[r + ',' + c]));
  if (t === 'H') return !(s.broken & (1 << p.brickIndex[r + ',' + c]));
  return t === '#' || t === 'I' || t === 'J' || closedDoor(p, s, t);
}

// A block is "grounded" when the stack below it ends on solid ground (not on the worm).
function grounded(p, s, b) {
  if (solidAt(p, s, b[0] + 1, b[1])) return true;
  const under = s.boxes.find((o) => o[0] === b[0] + 1 && o[1] === b[1]);
  return under ? grounded(p, s, under) : false;
}

// Blocks fall until they rest on solid ground, another block or the worm; below the board they are gone.
function settleBoxes(p, s) {
  let boxes = s.boxes;
  for (let moved = boxes.length > 0; moved; ) {
    moved = false;
    const now = { ...s, boxes };
    boxes = boxes
      .map((b) => {
        if (solidAt(p, now, b[0] + 1, b[1]) || at(boxes, b[0] + 1, b[1]) || at(s.worm, b[0] + 1, b[1])) return b;
        moved = true;
        return [b[0] + 1, b[1]];
      })
      .filter((b) => b[0] < p.rows);
  }
  return boxes;
}

/** A worm is supported when any segment has solid ground directly beneath it. */
export function isSupported(level, s) {
  const p = parseLevel(level);
  return s.worm.some((w) => solidAt(p, s, w[0] + 1, w[1]) || s.boxes.some((b) => b[0] === w[0] + 1 && b[1] === w[1] && grounded(p, s, b)));
}

/** Bitmask of leaf platforms that currently carry a worm segment. */
function standingLeaves(p, worm) {
  let m = 0;
  for (const w of worm) {
    const i = p.leafIndex[(w[0] + 1) + ',' + w[1]];
    if (i !== undefined) m |= 1 << i;
  }
  return m;
}

// Is this cell occupied by a moving block right now? Blocks can be stood on.
function onBlock(p, movers, r, c) {
  return p.movers.some((m, i) => m.block && m.path[movers[i][0]][0] === r && m.path[movers[i][0]][1] === c);
}

function applyGravity(level, p, n) {
  let worm = n.worm;
  let boxes = n.boxes;
  let fell = 0;
  for (let guard = 0; guard < p.rows * 2 + 2; guard++) {
    boxes = settleBoxes(p, { ...n, worm, boxes });
    const s = { ...n, worm, boxes };
    const rests = worm.some((w) =>
      solidAt(p, s, w[0] + 1, w[1]) || onBlock(p, n.movers, w[0] + 1, w[1]) || boxes.some((b) => b[0] === w[0] + 1 && b[1] === w[1] && grounded(p, s, b)));
    if (rests) return { worm, boxes, fell };
    const next = worm.map((w) => [w[0] + 1, w[1]]);
    if (next.some((w) => w[0] >= p.rows)) return { worm, boxes, fell, dead: 'fall' };
    fell++;
    worm = next;
    boxes = boxes.map((b) => (grounded(p, s, b) ? b : [b[0] + 1, b[1]])).filter((b) => b[0] < p.rows); // blocks riding on the worm fall with it
    for (const w of worm) {
      const t = p.grid[w[0]][w[1]];
      if (t === '^') return { worm, boxes, fell, dead: 'spike' };
      if (t === 'o') return { worm, boxes, fell, dead: 'pit' };
      if (t === 'V' && spikeActive(n.moves)) return { worm, boxes, fell, dead: 'spike' };
    }
    for (let i = 0; i < p.movers.length; i++) {
      const m = p.movers[i].path[n.movers[i][0]];
      if (worm.some((w) => w[0] === m[0] && w[1] === m[1])) return { worm, boxes, fell, dead: 'saw' };
    }
    const head = worm[0];
    if (p.grid[head[0]][head[1]] === 'P' && objectiveMet(level, { ...n, worm })) return { worm, boxes, fell, portal: true };
  }
  return { worm, boxes, fell };
}

/** Apply one move. Pure: returns { state, ok, event }. ok=false means the state did not advance. */
export function step(level, s, d, opts = {}) {
  if (s.status !== 'playing') return { state: s, ok: false, event: 'inactive' };
  const p = parseLevel(level);
  const [dr, dc] = DIRS[d];
  const hr = s.worm[0][0];
  const hc = s.worm[0][1];
  let r = hr + dr;
  let c = hc + dc;

  const blocked = (ev) => {
    if (opts.free) return { state: s, ok: false, event: ev };
    const n = { ...s, invalid: s.invalid + 1, lastEvent: ev };
    if (level.objective.type === 'perfect_route') {
      n.status = 'failed';
      n.reason = 'imperfect';
    }
    return { state: n, ok: false, event: ev };
  };

  if (r < 0 || c < 0 || r >= p.rows || c >= p.cols) return blocked('wall');
  let tile = p.grid[r][c];
  if (tile === '#' || tile === 'I' || tile === 'J') return blocked('wall');
  if ((tile === '>' && d !== 'R') || (tile === '<' && d !== 'L')) return blocked('oneway');
  if ((tile === 'D' || tile === 'E') && closedDoor(p, s, tile)) return blocked('gate');
  if (tile === 'C' && !(s.crumbled & (1 << p.leafIndex[r + ',' + c]))) return blocked('wall');
  let broken = s.broken;
  if (tile === 'H' && !(broken & (1 << p.brickIndex[r + ',' + c]))) {
    if (s.worm.length < BRICK_MIN_LENGTH) return blocked('brick');
    broken |= 1 << p.brickIndex[r + ',' + c]; // a long enough worm smashes through
  }
  if (tile === 'L' && !s.hasKey) return blocked('gate');
  if (tile === 'P' && !objectiveMet(level, s)) return blocked('portal_closed');
  for (let i = 0; i < p.movers.length; i++) {
    const m = p.movers[i].path[s.movers[i][0]];
    if (m[0] === r && m[1] === c) return p.movers[i].block ? blocked('block') : failState(s, r, c, 'saw');
  }
  // Reversing straight into the neck is treated as an invalid attempt (not a death).
  if (s.worm.length > 1 && s.worm[1][0] === r && s.worm[1][1] === c) {
    if (opts.free) return { state: s, ok: false, event: 'neck' };
    return { state: { ...s, invalid: s.invalid + 1, lastEvent: 'neck' }, ok: false, event: 'neck' };
  }
  // Teleporter: entering one end moves the head to the other end.
  if (tile === 'T' && p.teleports.length === 2) {
    const [a, b] = p.teleports;
    [r, c] = a[0] === r && a[1] === c ? b : a;
    if (at(s.boxes, r, c) || s.worm.some((w) => w[0] === r && w[1] === c) || p.movers.some((m, i) => m.path[s.movers[i][0]][0] === r && m.path[s.movers[i][0]][1] === c)) return blocked('wall');
  }
  // Pushable block: only sideways, and only into free space (it may be pushed over a hazard).
  let boxes = s.boxes;
  if (at(s.boxes, r, c)) {
    const to = c + dc;
    const free = dr === 0 && to >= 0 && to < p.cols && ['.', 'Q', '^', 'o'].includes(p.grid[r][to]) && !at(s.boxes, r, to) && !at(s.worm, r, to)
      && !(p.itemIndex[r + ',' + to] !== undefined && !(s.mask & (1 << p.itemIndex[r + ',' + to])))
      && !p.movers.some((m, i) => m.path[s.movers[i][0]][0] === r && m.path[s.movers[i][0]][1] === to);
    if (!free) return blocked('wall');
    boxes = s.boxes.map((x) => (x[0] === r && x[1] === c ? [r, to] : x));
  }
  // Body collision (the tail cell is free unless we are still growing).
  const bodyLimit = s.grow > 0 ? s.worm.length : s.worm.length - 1;
  for (let i = 1; i < bodyLimit; i++) {
    if (s.worm[i][0] === r && s.worm[i][1] === c) return opts.free ? { state: s, ok: false, event: 'body' } : failState(s, r, c, 'body');
  }
  if (tile === '^') return failState(s, r, c, 'spike');
  if (tile === 'o') return failState(s, r, c, 'pit');
  if (tile === 'V' && spikeActive(s.moves + (opts.free ? 0 : 1))) return failState(s, r, c, 'spike');

  let mask = s.mask;
  let score = s.score;
  let eatGrow = 0;
  let applesEaten = s.applesEaten;
  let golden = s.golden;
  let rescued = s.rescued;
  let timeApples = s.timeApples;
  let hasKey = s.hasKey;
  let extra = s.extra;
  let event = 'move';
  const idx = p.itemIndex[r + ',' + c];
  if (idx !== undefined && !(mask & (1 << idx))) {
    mask |= 1 << idx;
    const type = p.items[idx].type;
    if (type === 'a') { applesEaten++; score += POINTS.apple; eatGrow = 1; event = 'apple'; }
    else if (type === 'G') { applesEaten++; golden++; score += POINTS.golden; eatGrow = 1; event = 'golden'; }
    else if (type === 'B') { applesEaten++; score += POINTS.mega; eatGrow = 3; event = 'mega'; }
    else if (type === 'M') {
      applesEaten++; event = 'mystery'; eatGrow = 1;
      const fx = mysteryEffect(level, s.moves, r, c);
      if (fx === 0) { eatGrow = 3; score += 20; }
      else if (fx === 1) { score += 40; }
      else if (level.moveLimit) { extra += 3; score += 10; }
      else { score += 30; }
    }
    else if (type === 'Y') { timeApples++; score += POINTS.time; eatGrow = 1; event = 'time'; }
    else if (type === 'K') { hasKey = true; event = 'key'; }
    else if (type === 'R') { rescued++; score += POINTS.rescue; event = 'rescue'; }
  }

  const worm = [[r, c], ...s.worm];
  let grow = s.grow;
  if (grow > 0) grow--;
  else if (eatGrow > 0) eatGrow--;
  else worm.pop();
  grow += eatGrow;

  let n = {
    ...s, worm, mask, grow, score, applesEaten, golden, rescued, hasKey, extra, boxes, broken, timeApples,
    switched: tile === 'X' ? !s.switched : s.switched,
    moves: s.moves + (opts.free ? 0 : 1), lastEvent: event,
  };

  // Moving blocks advance after every valid move (ping-pong, wait if the worm is in the way).
  if (p.movers.length && !opts.free) {
    n.movers = s.movers.map((st, i) => {
      const path = p.movers[i].path;
      let idx2 = st[0];
      let dir = st[1];
      let nxt = idx2 + dir;
      if (nxt < 0 || nxt >= path.length) { dir = -dir; nxt = idx2 + dir; }
      // a block waits instead of moving into the worm
      if (p.movers[i].block && worm.some((w) => w[0] === path[nxt][0] && w[1] === path[nxt][1])) return [st[0], st[1]];
      return [nxt, dir];
    });
    if (n.movers.some((st, i) => worm.some((w) => w[0] === p.movers[i].path[st[0]][0] && w[1] === p.movers[i].path[st[0]][1]))) {
      n.status = 'failed'; n.reason = 'saw'; n.lastEvent = 'fail';
      return { state: n, ok: false, event: 'fail' };
    }
  }

  if (tile === 'P') {
    n.status = 'completed';
    n.lastEvent = 'portal';
    return { state: n, ok: true, event: 'portal' };
  }
  // Mushroom spring: entering it launches the head up to 2 cells (free steps).
  if (!opts.free && tile === 'S') {
    for (let k = 0; k < 2; k++) {
      const res = step(level, n, 'U', { free: true });
      if (res.state.status === 'failed') return { state: res.state, ok: false, event: 'fail' };
      if (!res.ok) break;
      n = res.state;
      n.lastEvent = 'spring';
      if (n.status === 'completed') return { state: n, ok: true, event: 'portal' };
    }
  }
  if (opts.free) return { state: n, ok: true, event };
  // Ice: after a sideways move the worm keeps going while there is ice under its head.
  n.slid = 0;
  if (d === 'L' || d === 'R') {
    while (p.grid[n.worm[0][0] + 1]?.[n.worm[0][1]] === 'I') {
      const res = step(level, n, d, { free: true });
      if (res.state.status === 'failed') return { state: res.state, ok: false, event: 'fail' };
      if (!res.ok) break;
      n = res.state;
      n.slid++;
      if (res.event !== 'move') event = res.event; // eaten or reached the exit while sliding
      if (n.status === 'completed') return { state: n, ok: true, event: 'portal' };
    }
  }
  // Jelly: moving sideways onto it springs the head up.
  n.bounced = 0;
  if ((d === 'L' || d === 'R') && p.grid[n.worm[0][0] + 1]?.[n.worm[0][1]] === 'J') {
    for (let k = 0; k < 2; k++) {
      const res = step(level, n, 'U', { free: true });
      if (res.state.status === 'failed') return { state: res.state, ok: false, event: 'fail' };
      if (!res.ok) break;
      n = res.state;
      n.bounced++;
      if (res.event !== 'move') event = res.event;
      if (n.status === 'completed') return { state: n, ok: true, event: 'portal' };
    }
  }
  // Leaf platforms the worm just left crumble away.
  n.crumbled = s.crumbled | (standingLeaves(p, s.worm) & ~standingLeaves(p, n.worm));
  // Gravity: if nothing solid is under any segment, the whole worm falls.
  const fall = applyGravity(level, p, n);
  n.boxes = fall.boxes;
  if (fall.dead) {
    n.worm = fall.worm; n.status = 'failed'; n.reason = fall.dead; n.lastEvent = 'fail';
    return { state: n, ok: false, event: 'fail' };
  }
  n.worm = fall.worm;
  if (fall.fell) { n.lastEvent = 'fall'; n.fell = fall.fell; } else n.fell = 0;
  if (fall.portal) {
    n.status = 'completed';
    n.lastEvent = 'portal';
    return { state: n, ok: true, event: 'portal' };
  }
  if (!opts.free && level.moveLimit && n.moves >= level.moveLimit + n.extra) {
    n.status = 'out_of_moves';
    n.reason = 'moves';
    n.lastEvent = 'out_of_moves';
  }
  return { state: n, ok: true, event };
}

/** Strict completion check used by the server: portal position + objective + worm + level state. */
export function isCompleted(level, s) {
  const p = parseLevel(level);
  return (
    s.status === 'completed' &&
    !!p.portal &&
    s.worm[0][0] === p.portal[0] &&
    s.worm[0][1] === p.portal[1] &&
    objectiveMet(level, s) &&
    s.worm.length >= 2 &&
    (!level.moveLimit || s.moves <= level.moveLimit + s.extra)
  );
}

/** Undo restores the previous snapshot but invalid attempts are never forgotten (no exploiting undo). */
export function applyUndo(current, previous) {
  return { ...previous, invalid: current.invalid, extra: current.extra };
}

/**
 * Replay a move log (U/D/L/R attempts plus 'Z' undo tokens).
 * Returns the final state, whether the log was well-formed, undo count and the move index at which the run ended.
 */
export function replay(level, log, extraMoves = 0) {
  let s = createState(level, extraMoves);
  const history = [];
  let undos = 0;
  let consumed = 0;
  let wellFormed = true;
  let endedAt = null;
  for (let i = 0; i < log.length; i++) {
    const t = log[i];
    if (s.status !== 'playing') { wellFormed = false; break; } // moves after the run ended
    if (t === UNDO_TOKEN) {
      undos++;
      if (history.length) s = applyUndo(s, history.pop());
      consumed++;
      continue;
    }
    if (!DIRS[t]) { wellFormed = false; break; }
    const res = step(level, s, t);
    if (res.ok) history.push(s);
    s = res.state;
    consumed++;
    if (s.status !== 'playing') endedAt = i;
  }
  return { state: s, wellFormed, undos, consumed, endedAt, history };
}
