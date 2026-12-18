const crypto = require('crypto');
const AdProviderAdapter = require('./adProviderAdapter');
const { AD_PROVIDER_SECRET } = require('../../config/env');

const payload = (opp, adEventId) => `${opp._id}.${adEventId}.${opp.placement}.${opp.userId}`;

// Local stand-in for a real ad network. It enforces a minimum watch time on the SERVER, and only
// then issues a signed reward event; the reward path verifies that signature like a real SSV callback.
class MockProvider extends AdProviderAdapter {
  get name() {
    return 'mock';
  }
  get algorithm() {
    return 'sha256';
  }
  issueEvent(opp) {
    const adEventId = `${this.name}_${crypto.randomUUID()}`;
    const signature = crypto.createHmac(this.algorithm, AD_PROVIDER_SECRET).update(payload(opp, adEventId)).digest('hex');
    return { adEventId, signature };
  }
  async verifyReward({ opportunity, adEventId, signature }) {
    if (!adEventId || !signature || adEventId !== opportunity.adEventId) return false;
    const expected = crypto.createHmac(this.algorithm, AD_PROVIDER_SECRET).update(payload(opportunity, adEventId)).digest();
    let given;
    try {
      given = Buffer.from(String(signature), 'hex');
    } catch {
      return false;
    }
    return given.length === expected.length && crypto.timingSafeEqual(given, expected);
  }
}
module.exports = MockProvider;
