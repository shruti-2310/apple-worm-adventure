// Contract every ad provider must satisfy. The game never talks to a specific network directly:
//   Game -> Ad placement -> Provider adapter -> Reward verification -> Backend -> Ledger -> Reward
//
// A real provider (e.g. AdMob/AppLovin server-side verification, a GPT rewarded slot with an SSV
// callback) implements verifyReward() by checking the provider's signed callback. The mock provider
// below signs events with a server secret so the same verification path is exercised end-to-end.
class AdProviderAdapter {
  get name() {
    throw new Error('not implemented');
  }
  /** @returns {Promise<boolean>} true only if the provider proves the ad was fully watched. */
  // eslint-disable-next-line no-unused-vars
  async verifyReward({ opportunity, adEventId, signature }) {
    throw new Error('not implemented');
  }
}
module.exports = AdProviderAdapter;
