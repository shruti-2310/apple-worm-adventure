const mongoose = require('mongoose');
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, index: true },
    name: { type: String, required: true, index: true },
    props: { type: Object, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
schema.index({ createdAt: -1 });
module.exports = mongoose.model('AnalyticsEvent', schema);
