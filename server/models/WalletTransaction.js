const mongoose = require('mongoose');

const TYPES = ['CREDIT', 'DEBIT', 'REVERSAL', 'BONUS', 'AD_REWARD', 'LEVEL_REWARD', 'BOOSTER_PURCHASE'];
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: TYPES, required: true },
    amount: { type: Number, required: true }, // always positive; direction comes from `type`
    balanceBefore: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    referenceId: String,
    source: String,
    description: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
schema.index({ userId: 1, createdAt: -1 });
module.exports = mongoose.model('WalletTransaction', schema);
module.exports.TYPES = TYPES;
