const crypto = require('crypto');

// Stable A/B bucket per player; null while the experiment is off.
function variantFor(userId, cfg) {
  if (!cfg.abTest.enabled) return null;
  const bucket = crypto.createHash('sha1').update(String(userId)).digest().readUInt16BE(0) % 100;
  return bucket < cfg.abTest.variantBPercent ? 'B' : 'A';
}
module.exports = { variantFor };
