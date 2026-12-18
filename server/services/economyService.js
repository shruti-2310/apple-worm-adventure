const defaults = require('../config/economyDefaults');
const EconomyConfig = require('../models/EconomyConfig');
const { HttpError } = require('../middleware/errors');

let cache = null;
let cachedAt = 0;
const TTL_MS = 10000;

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function deepMerge(base, patch) {
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const k of Object.keys(patch || {})) {
    out[k] = isObj(base?.[k]) && isObj(patch[k]) ? deepMerge(base[k], patch[k]) : patch[k];
  }
  return out;
}

// Every admin edit is validated against the defaults' shape so a typo cannot create an unbounded reward.
function validate(patch, ref, path = '') {
  for (const [k, v] of Object.entries(patch)) {
    const p = path + k;
    if (!(k in ref)) throw new HttpError(400, `Unknown setting: ${p}`);
    const r = ref[k];
    if (isObj(r)) {
      if (!isObj(v)) throw new HttpError(400, `${p} must be an object`);
      validate(v, r, p + '.');
    } else if (Array.isArray(r)) {
      if (!Array.isArray(v) || !v.length || v.some((n) => typeof n !== 'number' || n < 0 || n > 100000))
        throw new HttpError(400, `${p} must be a list of non-negative numbers`);
    } else if (typeof r === 'boolean') {
      if (typeof v !== 'boolean') throw new HttpError(400, `${p} must be true/false`);
    } else if (typeof r === 'number') {
      const max = /multiplier/i.test(k) ? 10 : 100000;
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > max) throw new HttpError(400, `${p} must be a number between 0 and ${max}`);
    }
  }
}

async function getConfig(force = false) {
  if (!force && cache && Date.now() - cachedAt < TTL_MS) return cache;
  const doc = await EconomyConfig.findOne({ key: 'default' }).lean();
  cache = deepMerge(defaults, doc?.values || {});
  cachedAt = Date.now();
  return cache;
}

async function updateConfig(patch, by) {
  if (!isObj(patch)) throw new HttpError(400, 'Body must be an object of settings');
  validate(patch, defaults);
  const current = await EconomyConfig.findOne({ key: 'default' });
  const values = deepMerge(current?.values || {}, patch);
  await EconomyConfig.findOneAndUpdate({ key: 'default' }, { values, updatedBy: by }, { upsert: true, returnDocument: 'after' });
  return getConfig(true);
}

async function resetConfig() {
  await EconomyConfig.deleteOne({ key: 'default' });
  return getConfig(true);
}

// What the browser is allowed to know. Everything else (budget, anti-cheat tuning) stays server-side.
function publicConfig(cfg) {
  const a = cfg.rewardedAd;
  return {
    levelCompletionCoins: cfg.levelCompletionCoins,
    goldenAppleCoins: cfg.goldenAppleCoins,
    threeStarBonusCoins: cfg.threeStarBonusCoins,
    costs: cfg.costs,
    boosterUndos: cfg.boosterUndos,
    dailyChallengeCoins: cfg.dailyChallengeCoins,
    freeUndosPerLevel: cfg.freeUndosPerLevel,
    rewardedAdsEnabled: a.enabled,
    reviveEnabled: a.reviveEnabled,
    doubleScoreEnabled: a.doubleScoreEnabled,
    doubleCoinsEnabled: a.doubleCoinsEnabled,
    extraMovesEnabled: a.extraMovesEnabled,
    hintEnabled: a.hintEnabled,
    boosterEnabled: a.boosterEnabled,
    dailyRewardEnabled: a.dailyRewardEnabled,
    doubleCoinsMultiplier: a.doubleCoinsMultiplier,
    doubleScoreMultiplier: a.doubleScoreMultiplier,
    extraMoves: a.extraMoves,
    maxRevivesPerLevel: a.maxRevivesPerLevel,
    dailyRewardedAdCap: a.limits.maxRewardedPerDay,
    sessionRewardedAdCap: a.limits.maxRewardedPerSession,
    minSecondsBetweenRewardedAds: a.limits.minSecondsBetweenRewardedAds,
    mockAdSeconds: a.mockMinWatchSeconds,
    dailyRewardCoins: cfg.dailyRewardCoins,
  };
}

// Expected ad revenue -> reward allocation -> maximum reward liability per ad.
function budgetModel(cfg) {
  const b = cfg.budget;
  const revenuePerAd = b.revenuePer1000RewardedImpressionsUsd / 1000;
  const rewardBudgetPerAd = revenuePerAd * (b.rewardSharePercent / 100);
  const maxCoinsPerAd = Math.floor(rewardBudgetPerAd / b.coinValueUsd);
  return { revenuePerAdUsd: revenuePerAd, rewardBudgetPerAdUsd: rewardBudgetPerAd, maxCoinsPerAd, coinValueUsd: b.coinValueUsd };
}

module.exports = { getConfig, updateConfig, resetConfig, publicConfig, budgetModel };
