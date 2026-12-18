// Loads the isomorphic game core (same files the browser runs) via require(esm).
const engine = require('../shared/engine.js');
const scoring = require('../shared/scoring.js');
const solver = require('../shared/solver.js');
const levels = require('../shared/levels.js');
module.exports = { ...engine, ...scoring, ...solver, ...levels };
