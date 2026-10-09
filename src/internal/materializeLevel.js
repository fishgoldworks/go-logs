'use strict';
const Level = require('../Level');
const levelLookup = require('./levelLookup');

// Called only with an input and number already accepted by resolveLevelInput.
// Preserve Level identity without another accessor or prototype lookup.
module.exports = function materializeLevel(input, value) {
  if (typeof input !== 'number' && typeof input !== 'string') return input;
  return levelLookup.get(value) || new Level(value);
};
