'use strict';

const resolveLevelInput = require('./resolveLevelInput');
const materializeLevel = require('./internal/materializeLevel');

// Configuration and public records need a LogLevel object after validation.
module.exports = function resolveLevel(input) {
  const value = resolveLevelInput(input);

  return value === undefined ? undefined : materializeLevel(input, value);
};
