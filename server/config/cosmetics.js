// Cosmetic catalog (worm skins, hats, sky backgrounds). Unlock rules are checked on the SERVER only.
//   free | level (reach level N) | stars (total stars) | ad (rewarded ad, verified server-side)
const SKINS = [
  { id: 'minty', name: 'Classic Green', unlock: { type: 'free' } },
  { id: 'bubblegum', name: 'Candy Stripe', unlock: { type: 'level', value: 11 } },
  { id: 'galaxy', name: 'Royal Purple', unlock: { type: 'level', value: 21 } },
  { id: 'frosty', name: 'Ocean Blue', unlock: { type: 'level', value: 31 } },
  { id: 'sunset', name: 'Dino Style', unlock: { type: 'level', value: 41 } },
  { id: 'bee', name: 'Sunny Yellow', unlock: { type: 'ad' } },
];
const HATS = [
  { id: 'none', name: 'No hat', unlock: { type: 'free' } },
  { id: 'cap', name: 'Cool Cap', unlock: { type: 'level', value: 3 } },
  { id: 'bow', name: 'Pretty Bow', unlock: { type: 'level', value: 8 } },
  { id: 'flower', name: 'Flower', unlock: { type: 'stars', value: 12 } },
  { id: 'wizard', name: 'Wizard Hat', unlock: { type: 'ad' } },
  { id: 'party', name: 'Party Hat', unlock: { type: 'level', value: 30 } },
  { id: 'crown', name: 'Golden Crown', unlock: { type: 'stars', value: 60 } },
];
const ACCESSORIES = [
  { id: 'none', name: 'Nothing', unlock: { type: 'free' } },
  { id: 'glasses', name: 'Round Glasses', unlock: { type: 'free' } },
  { id: 'scarf', name: 'Leaf Scarf', unlock: { type: 'level', value: 5 } },
  { id: 'bowtie', name: 'Bow Tie', unlock: { type: 'stars', value: 9 } },
  { id: 'headphones', name: 'Headphones', unlock: { type: 'level', value: 15 } },
  { id: 'shades', name: 'Cool Shades', unlock: { type: 'ad' } },
];
const BACKGROUNDS = [
  { id: 'auto', name: 'Follow the world', unlock: { type: 'free' }, world: null },
  { id: 'garden', name: 'Green Forest', unlock: { type: 'free' }, world: 0 },
  { id: 'sunset', name: 'Candy Land', unlock: { type: 'level', value: 11 }, world: 1 },
  { id: 'night', name: 'Crystal Cave', unlock: { type: 'level', value: 21 }, world: 2 },
  { id: 'snow', name: 'Frozen Valley', unlock: { type: 'ad' }, world: 3 },
  { id: 'lava', name: 'Dark Castle', unlock: { type: 'level', value: 41 }, world: 4 },
];
const PREFIX = { skin: 'skin:', hat: 'hat:', accessory: 'acc:', background: 'bg:', bg: 'bg:' };
const LISTS = { skin: SKINS, hat: HATS, accessory: ACCESSORIES, background: BACKGROUNDS };
const itemKey = (kind, id) => (PREFIX[kind] || 'bg:') + id;
const find = (kind, id) => (LISTS[kind] || []).find((x) => x.id === id) || null;
const findByKey = (key) => {
  const [p, id] = String(key || '').split(':');
  const kind = p === 'skin' ? 'skin' : p === 'hat' ? 'hat' : p === 'acc' ? 'accessory' : p === 'bg' ? 'background' : null;
  if (!kind) return null;
  const item = find(kind, id);
  return item ? { kind, item } : null;
};
function owned(user, kind, item) {
  const u = item.unlock;
  if (u.type === 'free') return true;
  if (u.type === 'level') return user.currentLevel >= u.value;
  if (u.type === 'stars') return user.totalStars >= u.value;
  if (u.type === 'ad') return (user.cosmetics?.adUnlocked || []).includes(itemKey(kind, item.id));
  return false;
}
module.exports = { SKINS, HATS, ACCESSORIES, BACKGROUNDS, itemKey, find, findByKey, owned };
