'use strict';

const LogLevel = require('../LogLevel');
const levelLookup = require('./levelLookup');

// Called only with an input and number already accepted by resolveLevelInput.
// Preserve LogLevel identity without another accessor or prototype lookup.
module.exports = function materializeLevel(input, value) {
  if (typeof input !== 'number' && typeof input !== 'string') return input;

  return levelLookup.get(value) || new LogLevel(value);
};
