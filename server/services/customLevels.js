const mongoose = require('mongoose');
const CustomLevel = require('../models/CustomLevel');
const { HttpError } = require('../middleware/errors');
const core = require('./core');

const TILES = /^[.#IJ^oLPCSTXDQEO<>@aGBMKR]+$/;
const OBJECTIVES = ['classic', 'collection', 'length', 'rescue', 'key_gate', 'limited_moves', 'perfect_route'];

/** Shape of a stored level as the engine expects it. */
const toLevel = (d) => ({
  id: 0, name: d.name, difficulty: 'custom', rows: d.map.length, cols: d.map[0].length, map: [...d.map],
  wormDir: 'R', wormLen: 3, objective: { ...d.objective }, moveLimit: d.moveLimit || null, movers: [], par: d.par,
});

/** Checks the editor's input and proves it solvable. Returns the fields to store. */
function validate(body) {
  const bad = (m) => { throw new HttpError(400, m); };
  const name = String(body?.name || '').trim();
  if (name.length < 2 || name.length > 40) bad('Name must be 2-40 characters');
  const map = body.map;
  if (!Array.isArray(map) || map.length < 5 || map.length > 10) bad('A level needs 5 to 10 rows');
  const cols = String(map[0]).length;
  if (cols < 6 || cols > 14 || map.some((r) => typeof r !== 'string' || r.length !== cols || !TILES.test(r))) bad('Rows must be 6 to 14 known tiles of equal width');
  const all = map.join('');
  const count = (chars) => [...all].filter((c) => chars.includes(c)).length;
  if (count('@') !== 1) bad('Place exactly one worm');
  if (count('P') !== 1) bad('Place exactly one portal');
  if (![0, 2].includes(count('T'))) bad('Teleporters come in pairs');
  if (count('aGBMKR') > 20) bad('At most 20 collectibles');
  if (count('O') > 3) bad('At most 3 pushable blocks');
  if (count('C') > 20) bad('At most 20 leaf tiles');
  const row = map.findIndex((r) => r.includes('@'));
  const head = map[row].indexOf('@');
  if (head < 2 || map[row].slice(head - 2, head) !== '..') bad('The worm needs two empty cells to its left for its body');
  const type = body.objective?.type;
  if (!OBJECTIVES.includes(type)) bad('Unknown objective');
  const objective = { type };
  if (['collection', 'length', 'rescue'].includes(type)) {
    const target = Number(body.objective.target);
    if (!Number.isInteger(target) || target < 1 || target > 20) bad('Target must be between 1 and 20');
    objective.target = target;
  }
  const moveLimit = type === 'limited_moves' ? Number(body.moveLimit) : null;
  if (type === 'limited_moves' && (!Number.isInteger(moveLimit) || moveLimit < 1 || moveLimit > 200)) bad('Move limit must be between 1 and 200');
  const res = core.solve(toLevel({ name, map, objective, moveLimit, par: 0 }), null, { maxNodes: 150000 });
  if (!res.solvable) bad('The solver found no way to finish this level');
  return { name, map, objective, moveLimit, par: res.path.length };
}

async function byId(id) {
  const doc = mongoose.isValidObjectId(id) ? await CustomLevel.findById(id).lean() : null;
  if (!doc) throw new HttpError(404, 'Unknown custom level');
  return doc;
}

const listView = (d) => ({ id: String(d._id), name: d.name, par: d.par, published: d.published });

module.exports = { validate, byId, toLevel, listView };
