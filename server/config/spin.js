// Spin & Win: one free spin per UTC day. The prize is chosen on the SERVER (crypto RNG); the wheel in
// the browser only animates to the index the server returns. Expected value is ~16 coins (< daily reward).
const SEGMENTS = [
  { coins: 10, weight: 24 }, { coins: 20, weight: 18 }, { coins: 15, weight: 22 }, { coins: 30, weight: 10 },
  { coins: 10, weight: 24 }, { coins: 25, weight: 14 }, { coins: 50, weight: 6 }, { coins: 100, weight: 2 },
];
module.exports = { SEGMENTS, TOTAL_WEIGHT: SEGMENTS.reduce((a, s) => a + s.weight, 0) };
