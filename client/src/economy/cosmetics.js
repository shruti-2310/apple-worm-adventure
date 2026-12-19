// Visual specs for cosmetics (mirrors server/config/cosmetics.js; ownership/unlock is decided by the server only).
export const SKIN_SPECS = {
  minty: { h0: 90, h1: 90, s: 72, l: 46 },
  bubblegum: { h0: 355, h1: 355, s: 82, l: 57, pattern: 'stripe', accent: '#ffeccc' },
  galaxy: { h0: 265, h1: 265, s: 68, l: 56, pattern: 'bands', accent: 'hsl(268 72% 36%)' },
  frosty: { h0: 203, h1: 203, s: 90, l: 54, pattern: 'spots', accent: '#8fe0ff' },
  sunset: { h0: 230, h1: 230, s: 9, l: 23, pattern: 'spikes', accent: '#e8332a' },
  bee: { h0: 46, h1: 46, s: 96, l: 54, pattern: 'spots', accent: '#f5920f', tuft: true },
};
// Worlds where each skin is unlocked (used for the "new snake" message).
export const SKIN_UNLOCKS = { 11: ['bubblegum', 'Candy Stripe'], 21: ['galaxy', 'Royal Purple'], 31: ['frosty', 'Ocean Blue'], 41: ['sunset', 'Dino Style'] };
export const BG_WORLD = { garden: 0, sunset: 1, night: 2, snow: 3, lava: 4 };

export function skinSpec(id) {
  return SKIN_SPECS[id] || SKIN_SPECS.minty;
}
export function segmentColor(spec, i, len, head) {
  if (spec.pattern === 'stripe' && !head && i % 2) return spec.accent;
  return `hsl(${spec.h0} ${spec.s}% ${spec.l}%)`;
}
export function skinVars(spec) {
  return { '--skin-a': `hsl(${spec.h0} ${spec.s}% ${Math.min(80, spec.l + 12)}%)`, '--skin-b': `hsl(${spec.h1} ${spec.s}% ${Math.max(20, spec.l - 14)}%)` };
}

// Worlds in level order (10 levels each). Later worlds reuse the five scenery themes.
export const WORLD_NAMES = ['Green Forest', 'Candy Land', 'Crystal Cave', 'Frozen Valley', 'Dark Castle', 'Portal Peaks', 'Switch Works', 'Pressure Caves', 'Arrow Canyon', 'Block Yard', 'Grand Finale', 'Clockwork Grove'];
export const artOfWorld = (w) => w % 5;
export const worldOfLevel = (id) => Math.min(WORLD_NAMES.length - 1, Math.max(0, Math.floor((Number(id) - 1) / 10)));
export const artOfLevel = (id) => artOfWorld(worldOfLevel(id));

// The default worm wears the snake of the world it is in; any other chosen skin always wins.
export const WORLD_SKIN = ['minty', 'bubblegum', 'galaxy', 'frosty', 'sunset'].map((id) => SKIN_SPECS[id]);
