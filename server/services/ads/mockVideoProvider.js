const MockProvider = require('./mockProvider');

// Second stand-in network with its own event ids and signature scheme.
class MockVideoProvider extends MockProvider {
  get name() {
    return 'mock-video';
  }
  get algorithm() {
    return 'sha512';
  }
}
module.exports = MockVideoProvider;
