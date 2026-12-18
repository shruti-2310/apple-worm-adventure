// Named ad placements (mirrors the server). Never use raw strings in components.
export const PLACEMENT = {
  REVIVE: 'REVIVE',
  DOUBLE_SCORE: 'DOUBLE_SCORE',
  DOUBLE_COINS: 'DOUBLE_COINS',
  EXTRA_MOVES: 'EXTRA_MOVES',
  HINT: 'HINT',
  BOOSTER: 'BOOSTER',
  DAILY_REWARD: 'DAILY_REWARD',
  COSMETIC_UNLOCK: 'COSMETIC_UNLOCK',
};

export const PLACEMENT_INFO = {
  REVIVE: { title: 'Revive', blurb: 'Continue from your last safe state after a failure', icon: 'heart' },
  DOUBLE_SCORE: { title: 'Double Score', blurb: 'Double your level score after completing it', icon: 'trophy' },
  DOUBLE_COINS: { title: 'Double Coins', blurb: 'Double the coins you earned for a level', icon: 'coin' },
  EXTRA_MOVES: { title: 'Extra Moves', blurb: 'Get bonus moves when you run out', icon: 'target' },
  HINT: { title: 'Free Hint', blurb: 'Reveal the next steps of a solution', icon: 'bulb' },
  BOOSTER: { title: 'Magic Booster', blurb: 'Unlock extra undos for the current level', icon: 'spark' },
  DAILY_REWARD: { title: 'Double Daily Reward', blurb: 'Double today\'s streak reward', icon: 'gift' },
  COSMETIC_UNLOCK: { title: 'Unlock Skin / Background', blurb: 'Watch an ad in the Wardrobe to unlock a cosmetic', icon: 'spark' },
};

export const STATE_LABEL = {
  AVAILABLE: 'Available',
  COOLDOWN: 'Cooldown',
  LIMIT_REACHED: 'Limit reached',
  DISABLED: 'Ad unavailable',
  NOT_APPLICABLE: 'In-game only',
  COMPLETED: 'Completed',
};
