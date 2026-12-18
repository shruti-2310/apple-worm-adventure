import data from './levels.data.js';

export const LEVELS = data;
export const TOTAL_LEVELS = LEVELS.length;
const byId = new Map(LEVELS.map((l) => [l.id, l]));
export const getLevel = (id) => byId.get(Number(id)) || null;

// Daily challenge: one existing (solver-verified) layout per UTC day, played under a move limit.
const DAILY_POOL = LEVELS.filter((l) => l.id >= 5 && l.id <= 30 && !l.moveLimit && l.objective.type !== 'perfect_route');
const dailyCache = new Map();
export function dailyLevel(day) {
  if (!dailyCache.has(day)) {
    let h = 0;
    for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const base = DAILY_POOL[h % DAILY_POOL.length];
    dailyCache.set(day, { ...base, name: 'Daily Apple Challenge', moveLimit: base.par + 8 });
  }
  return dailyCache.get(day);
}
