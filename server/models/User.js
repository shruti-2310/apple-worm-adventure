const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 40 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['player', 'admin'], default: 'player' },
    currentLevel: { type: Number, default: 1 }, // highest unlocked level
    totalScore: { type: Number, default: 0 }, // sum of best score per level (leaderboard)
    totalStars: { type: Number, default: 0 },
    coins: { type: Number, default: 0, min: 0 }, // only ever changed through walletService
    applesCollected: { type: Number, default: 0 },
    completedLevels: { type: Number, default: 0 },
    rewardedAdsWatched: { type: Number, default: 0 },
    bestStreak: { type: Number, default: 0 },
    dailyStreak: { type: Number, default: 0 },
    lastDailyClaim: { type: Date, default: null },
    dailyAdBonusDate: { type: String, default: null },
    lastChallengeDay: { type: String, default: null },
    lastInterstitialAt: { type: Date, default: null },
    levelsSinceInterstitial: { type: Number, default: 0 },
    friendCode: { type: String, unique: true, sparse: true },
    friends: { type: [mongoose.Schema.Types.ObjectId], default: [] },
    lastSpinDate: { type: String, default: null },
    missionsClaimed: { type: [String], default: [] },
    cosmetics: {
      skin: { type: String, default: 'minty' },
      background: { type: String, default: 'auto' },
      hat: { type: String, default: 'none' },
      accessory: { type: String, default: 'none' },
      adUnlocked: { type: [String], default: [] },
    },
    stats: {
      golden: { type: Number, default: 0 },
      perfectLevels: { type: Number, default: 0 },
      threeStarLevels: { type: Number, default: 0 },
      rewardTypes: { type: [String], default: [] },
    },
  },
  { timestamps: true }
);

userSchema.index({ totalScore: -1 });

userSchema.methods.toPublic = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    currentLevel: this.currentLevel,
    totalScore: this.totalScore,
    totalStars: this.totalStars,
    coins: this.coins,
    applesCollected: this.applesCollected,
    completedLevels: this.completedLevels,
    rewardedAdsWatched: this.rewardedAdsWatched,
    bestStreak: this.bestStreak,
    dailyStreak: this.dailyStreak,
    cosmetics: { skin: this.cosmetics?.skin || 'minty', background: this.cosmetics?.background || 'auto', hat: this.cosmetics?.hat || 'none', accessory: this.cosmetics?.accessory || 'none' },
    createdAt: this.createdAt,
  };
};
module.exports = mongoose.model('User', userSchema);
