const { AD_PROVIDER } = require('../../config/env');
const MockProvider = require('./mockProvider');
const MockVideoProvider = require('./mockVideoProvider');

// Provider registry: add 'admob', 'applovin', ... here. AD_PROVIDER in .env is the default network.
const providers = { mock: () => new MockProvider(), 'mock-video': () => new MockVideoProvider() };
const instances = {};
function getProvider(name = AD_PROVIDER) {
  if (!providers[name]) throw new Error(`Unknown AD_PROVIDER "${name}"`);
  instances[name] ??= providers[name]();
  return instances[name];
}
/** Picks the network for one ad, so traffic can be split between providers. */
const chooseProvider = (cfg) => getProvider(Math.random() * 100 < cfg.rewardedAd.secondProviderPercent ? 'mock-video' : AD_PROVIDER);
module.exports = { getProvider, chooseProvider };
