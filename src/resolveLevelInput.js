'use strict';
const Level = require('./Level');
const levelLookup = require('./internal/levelLookup');

// Capture and validate one number without allocating a custom Level. Admission
// must not validate one accessor result and compare a later, different result.
module.exports = function resolveLevelInput(input) {
  if (input instanceof Level) {
    const value = input.value;
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  }
  const resolved = levelLookup.resolve(input);
  return typeof resolved === 'number' ? resolved : resolved && resolved.value;
};
