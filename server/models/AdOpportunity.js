const mongoose = require('mongoose');

const STATES = ['OFFERED', 'REQUESTED', 'AD_STARTED', 'AD_COMPLETED', 'VERIFYING', 'VERIFIED', 'GRANTED', 'REJECTED', 'EXPIRED'];
const PLACEMENTS = ['REVIVE', 'DOUBLE_SCORE', 'DOUBLE_COINS', 'EXTRA_MOVES', 'HINT', 'BOOSTER', 'DAILY_REWARD', 'COSMETIC_UNLOCK'];

const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'GameSession', default: null },
    levelId: { type: Number, default: null },
    itemId: { type: String, default: null }, // cosmetic item key for COSMETIC_UNLOCK
    placement: { type: String, enum: PLACEMENTS, required: true },
    status: { type: String, enum: STATES, default: 'OFFERED' },
    rejectReason: String,
    expiresAt: { type: Date, required: true },
    adProvider: String,
    adEventId: { type: String, default: null }, // set by the provider when the ad completes
    adStartedAt: Date,
    adCompletedAt: Date,
    grantedAt: Date,
  },
  { timestamps: true }
);
schema.index({ userId: 1, status: 1, grantedAt: -1 });
schema.index({ createdAt: -1 });
module.exports = mongoose.model('AdOpportunity', schema);
module.exports.STATES = STATES;
module.exports.PLACEMENTS = PLACEMENTS;
