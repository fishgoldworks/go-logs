'use strict';

const levelNumber = require('../levelNumber');

// Private, bounded index initialised by LogLevel. This is not a custom-level cache.
const builtins = new Map();

function register(level) {
  builtins.set(level, level);
  builtins.set(level.name, level);
  builtins.set(level.value, level);
  builtins.set(String(level.value), level);
}

function get(input) {
  const found = builtins.get(input);

  if (found !== undefined) return found;
  // Only a string can normalize to a different key after the exact lookup.
  if (typeof input !== 'string') return undefined;
  const number = levelNumber(input);

  return number === undefined ? undefined : builtins.get(number);
}

// Logging resolution shares the same index, but also accepts custom numbers.
// Each string is parsed at most once; rejected severities allocate no LogLevel.
function resolve(input) {
  const found = builtins.get(input);

  if (found !== undefined) return found;
  if (typeof input === 'number') return Number.isFinite(input) ? input : undefined;
  const number = levelNumber(input);

  return number === undefined ? undefined : builtins.get(number) || number;
}

module.exports = { register, get, resolve };
