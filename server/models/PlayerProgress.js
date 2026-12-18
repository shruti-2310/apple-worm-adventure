const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    levelId: { type: Number, required: true },
    completed: { type: Boolean, default: false },
    stars: { type: Number, default: 0 },
    bestScore: { type: Number, default: 0 },
    bestMoves: { type: Number, default: 0 },
    attempts: { type: Number, default: 0 },
    restarts: { type: Number, default: 0 },
    completions: { type: Number, default: 0 },
  },
  { timestamps: true }
);
schema.index({ userId: 1, levelId: 1 }, { unique: true });
module.exports = mongoose.model('PlayerProgress', schema);
