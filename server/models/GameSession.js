const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    levelId: { type: Number, required: true },
    daily: { type: String, default: null }, // UTC day for a daily-challenge run (not ranked)
    boostersUsed: { type: Number, default: 0 },
    custom: { type: String, default: null }, // id of an editor-made level (not ranked)
    variant: { type: String, default: null }, // A/B bucket
    // active | failed | out_of_moves | completed | abandoned
    status: { type: String, default: 'active' },
    startTime: { type: Date, default: Date.now },
    endTime: Date,
    initialState: { type: Object }, // snapshot of the level at start (worm, items)
    // Server-verified checkpoint used by revive (never accepted from the client).
    checkpointMoves: { type: [String], default: [] },
    checkpointMove: { type: Number, default: 0 },
    checkpointScore: { type: Number, default: 0 },
    checkpointTimestamp: Date,
    revivesUsed: { type: Number, default: 0 },
    hintsUsed: { type: Number, default: 0 },
    hintCredits: { type: Number, default: 0 }, // earned via rewarded ad
    undoAllowance: { type: Number, default: 0 }, // free + purchased + booster
    undosUsed: { type: Number, default: 0 },
    extraMoves: { type: Number, default: 0 },
    timeExtra: { type: Number, default: 0 }, // seconds a revive added to the clock of a timed level
    adCounters: { type: Object, default: {} }, // per-placement GRANTED counts for per-level caps
    // result (all computed server-side)
    movesCount: { type: Number, default: 0 },
    invalidAttempts: { type: Number, default: 0 },
    applesCollected: { type: Number, default: 0 },
    baseScore: { type: Number, default: 0 },
    finalScore: { type: Number, default: 0 },
    scoreMultiplier: { type: Number, default: 1 },
    coinsEarned: { type: Number, default: 0 },
    coinsMultiplier: { type: Number, default: 1 },
    stars: { type: Number, default: 0 },
    perfect: { type: Boolean, default: false },
    goldenApples: { type: Number, default: 0 },
    firstClear: { type: Boolean, default: false },
  },
  { timestamps: true }
);
schema.index({ userId: 1, createdAt: -1 });
module.exports = mongoose.model('GameSession', schema);
