// Defaults for the whole economy. The live values live in MongoDB (economyConfigs) and can be changed
// by an admin at runtime (PUT /api/admin/economy) without touching or rebuilding the frontend.
module.exports = {
  levelCompletionCoins: 25,
  goldenAppleCoins: 10,
  threeStarBonusCoins: 20,
  dailyChallengeCoins: 100, // paid once per UTC day
  repeatLevelCoinsPercent: 20, // replaying an already-completed level pays only this % of the coins
  welcomeBonusCoins: 100,
  dailyRewardCoins: [25, 30, 40, 50, 60, 70, 80], // flat after day 7 (no exponential growth)
  costs: { hint: 50, extraUndo: 40, booster: 100, cosmetic: 500 },
  freeUndosPerLevel: 1,
  boosterUndos: 3, // undos granted by one Magic Booster (ad or coins)
  minMsPerMove: 40, // anti-cheat: faster than this per move is physically implausible
  seasonalEvents: { enabled: true, bonusPercent: 20 }, // extra level coins while an event runs
  abTest: { enabled: false, variantBPercent: 50, variantBLevelCoins: 35 }, // A keeps levelCompletionCoins
  rewardedAd: {
    enabled: true,
    secondProviderPercent: 0, // share of ads served by the second mock network
    reviveEnabled: true,
    doubleScoreEnabled: true,
    doubleCoinsEnabled: true,
    extraMovesEnabled: true,
    hintEnabled: true,
    boosterEnabled: true,
    dailyRewardEnabled: true,
    cosmeticEnabled: true,
    doubleCoinsMultiplier: 2,
    doubleScoreMultiplier: 2,
    extraMoves: 5,
    maxRevivesPerLevel: 1,
    maxDoubleScorePerLevel: 1,
    maxDoubleCoinsPerLevel: 1,
    maxExtraMovesPerLevel: 1,
    maxHintAdsPerLevel: 2,
    maxBoosterAdsPerLevel: 1,
    limits: {
      maxRewardedPerSession: 5, // per game session (one attempt at a level)
      maxRewardedPerHour: 8,
      maxRewardedPerDay: 15,
      minSecondsBetweenRewardedAds: 30,
    },
    opportunityTtlSeconds: 300,
    mockMinWatchSeconds: 5,
  },
  // Interstitials (non-rewarded, optional): only on the level-complete screen, never during play.
  interstitial: {
    enabled: true,
    cooldownSeconds: 120, // INTERSTITIAL_COOLDOWN_SECONDS
    everyNLevels: 3, // at most one per this many completed levels
    minSecondsAfterRewarded: 90, // never right after a rewarded ad
  },
  // Reward budget model: expected ad revenue -> reward allocation -> max coin liability.
  budget: {
    revenuePer1000RewardedImpressionsUsd: 12, // tune with real eCPM data
    rewardSharePercent: 40, // share of ad revenue we are willing to pay back as rewards
    coinValueUsd: 0.002,
  },
};
