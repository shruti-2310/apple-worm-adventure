import { POINTS } from './engine.js';

/** Stars depend on moves vs the solver-computed optimum (par), and on rescue aids used. */
export function calcStars(level, state, meta = {}) {
  const par = level.par;
  let stars = 1;
  if (state.moves <= par + 2) stars = 3;
  else if (state.moves <= Math.ceil(par * 1.6) + 2) stars = 2;
  if ((meta.revives || 0) > 0) stars = Math.min(stars, 2);
  return stars;
}

/** Deterministic score. state.score already contains apple/golden/mega/rescue/mystery points. */
export function calcScore(level, state, meta = {}) {
  const revives = meta.revives || 0;
  const hints = meta.hints || 0;
  let total = state.score + POINTS.completion;
  const breakdown = [
    { label: 'Collectibles', value: state.score },
    { label: 'Level completion', value: POINTS.completion },
  ];
  const perfect = state.invalid === 0 && revives === 0 && hints === 0 && (meta.undos || 0) === 0;
  if (perfect) {
    total += POINTS.perfect;
    breakdown.push({ label: 'Perfect completion', value: POINTS.perfect });
  }
  const spare = Math.max(0, level.par + 4 - state.moves);
  if (spare > 0) {
    const v = spare * POINTS.perSpareMove;
    total += v;
    breakdown.push({ label: 'Low moves bonus', value: v });
  }
  if (revives === 0) {
    total += POINTS.noRevive;
    breakdown.push({ label: 'No revive bonus', value: POINTS.noRevive });
  }
  return { total, breakdown, perfect };
}

/** Coins are separate from score (they are spendable, so they are configured server-side). */
export function calcCoins(state, stars, econ) {
  let coins = econ.levelCompletionCoins;
  coins += state.golden * econ.goldenAppleCoins;
  if (stars === 3) coins += econ.threeStarBonusCoins;
  return coins;
}
