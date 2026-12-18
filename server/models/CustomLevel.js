const mongoose = require('mongoose');

// Levels made in the admin editor. Only solver-verified layouts are ever stored.
const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 40 },
    map: { type: [String], required: true },
    objective: { type: Object, required: true },
    moveLimit: { type: Number, default: null },
    par: { type: Number, required: true },
    published: { type: Boolean, default: false },
    createdBy: String,
  },
  { timestamps: true }
);
module.exports = mongoose.model('CustomLevel', schema);
