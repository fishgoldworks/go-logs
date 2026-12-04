'use strict';

const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

// Parse only explicit, finite decimal numbers. Do not coerce arbitrary objects,
// booleans, blank strings, hexadecimal strings, or infinities into severities.
module.exports = function levelNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string') return undefined;
  const text = value.trim();

  if (!decimal.test(text)) return undefined;
  const number = Number(text);

  return Number.isFinite(number) ? number : undefined;
};
