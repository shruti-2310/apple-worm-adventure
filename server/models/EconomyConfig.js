const mongoose = require('mongoose');
const schema = new mongoose.Schema(
  { key: { type: String, unique: true, default: 'default' }, values: { type: Object, default: {} }, updatedBy: String },
  { timestamps: true }
);
module.exports = mongoose.model('EconomyConfig', schema);
