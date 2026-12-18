const router = require('express').Router();
const { protect } = require('../middleware/auth');
const { HttpError } = require('../middleware/errors');
const User = require('../models/User');
const { getConfig } = require('../services/economyService');
const { debit } = require('../services/walletService');
const { track } = require('../services/analytics');
const { SKINS, HATS, ACCESSORIES, BACKGROUNDS, itemKey, find, owned } = require('../config/cosmetics');

router.use(protect);

const DEFAULTS = { skin: 'minty', hat: 'none', accessory: 'none', background: 'auto' };
const equippedId = (user, kind) => user.cosmetics?.[kind] || DEFAULTS[kind];

const view = (user, kind, list) =>
  list.map((it) => ({
    ...it,
    key: itemKey(kind, it.id),
    owned: owned(user, kind, it),
    equipped: equippedId(user, kind) === it.id,
  }));

router.get('/', async (req, res) => {
  const cfg = await getConfig();
  res.json({
    price: cfg.costs.cosmetic,
    skins: view(req.user, 'skin', SKINS),
    hats: view(req.user, 'hat', HATS),
    accessories: view(req.user, 'accessory', ACCESSORIES),
    backgrounds: view(req.user, 'background', BACKGROUNDS),
    stars: req.user.totalStars,
    currentLevel: req.user.currentLevel,
  });
});

router.post('/equip', async (req, res) => {
  const { kind, itemId } = req.body || {};
  if (!['skin', 'hat', 'accessory', 'background'].includes(kind)) throw new HttpError(400, 'Unknown cosmetic type');
  const item = find(kind, itemId);
  if (!item) throw new HttpError(404, 'Unknown item');
  if (!owned(req.user, kind, item)) throw new HttpError(403, 'This item is still locked');
  const u = await User.findByIdAndUpdate(req.user._id, { $set: { [`cosmetics.${kind}`]: item.id } }, { returnDocument: 'after' });
  res.json({ user: u.toPublic() });
});

// Coin shop: any item that can be unlocked with an ad can also be bought with coins.
router.post('/buy', async (req, res) => {
  const { kind, itemId } = req.body || {};
  if (!['skin', 'hat', 'accessory', 'background'].includes(kind)) throw new HttpError(400, 'Unknown cosmetic type');
  const item = find(kind, itemId);
  if (!item) throw new HttpError(404, 'Unknown item');
  if (item.unlock.type !== 'ad') throw new HttpError(400, 'This item unlocks another way');
  if (owned(req.user, kind, item)) throw new HttpError(409, 'Already unlocked');
  const cfg = await getConfig();
  const key = itemKey(kind, item.id);
  // Reserve the item first (atomic), so two clicks can never charge twice.
  const reserved = await User.findOneAndUpdate({ _id: req.user._id, 'cosmetics.adUnlocked': { $ne: key } }, { $push: { 'cosmetics.adUnlocked': key } });
  if (!reserved) throw new HttpError(409, 'Already unlocked');
  let u;
  try {
    u = await debit(req.user._id, cfg.costs.cosmetic, { source: 'COSMETIC', referenceId: `cosmetic:${key}`, description: `Cosmetic: ${item.name || item.id}` });
  } catch (e) {
    await User.updateOne({ _id: req.user._id }, { $pull: { 'cosmetics.adUnlocked': key } });
    throw e;
  }
  await track(req.user._id, 'cosmetic_bought', { key, coins: cfg.costs.cosmetic });
  res.json({ balance: u.coins });
});

module.exports = router;
