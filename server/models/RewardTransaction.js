const mongoose = require('mongoose');
const { GAME_NAME } = require('../config/env');

// Reward ledger. The UNIQUE sparse adEventId index is what makes a replayed provider callback
// impossible to pay twice (idempotency).
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    gameId: { type: String, default: GAME_NAME.toLowerCase().replace(/[^a-z0-9]+/g, '-') },
    gameSessionId: { type: mongoose.Schema.Types.ObjectId, default: null },
    levelId: { type: Number, default: null },
    opportunityId: { type: mongoose.Schema.Types.ObjectId, ref: 'AdOpportunity' },
    rewardType: { type: String, required: true }, // REVIVE | DOUBLE_SCORE | DOUBLE_COINS | EXTRA_MOVES | HINT | BOOSTER | DAILY_REWARD
    amount: { type: Number, default: 0 },
    multiplier: { type: Number, default: 1 },
    source: { type: String, default: 'REWARDED_AD' },
    adProvider: String,
    adEventId: { type: String, unique: true, sparse: true },
    status: { type: String, default: 'VERIFIED' }, // VERIFIED | GRANTED | REJECTED
    note: String,
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);
module.exports = mongoose.model('RewardTransaction', schema);
