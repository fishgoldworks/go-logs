'use strict';

const LogLevel = require('./LogLevel');
const levelLookup = require('./internal/levelLookup');

// Capture and validate one number without allocating a custom LogLevel. Admission
// must not validate one accessor result and compare a later, different result.
module.exports = function resolveLevelInput(input) {
  if (input instanceof LogLevel) {
    const value = input.value;

    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  }

  const resolved = levelLookup.resolve(input);

  return typeof resolved === 'number' ? resolved : resolved && resolved.value;
};
