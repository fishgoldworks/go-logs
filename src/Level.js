/*
 * Copyright (c) 2022 Michael Ko
 * Licensed under MIT; see LICENSE.md.
 */
'use strict';

const Constant = require('go-constant');
const levelNumber = require('./levelNumber');
const levelLookup = require('./internal/levelLookup');

/**
 * Creates a severity value with a finite numeric level and an optional name.
 * A factory call with an existing `Level` reuses it. `new Level(existingLevel)` is not supported.
 * Use `Level.get()` to resolve built-in names; this constructor accepts numbers and decimal numeric strings.
 *
 * @param {number|string|Level} value Numeric severity; an existing `Level` is accepted only by the factory form. Built-in names are resolved by `Level.get`, not this constructor.
 * @param {string|null} [name] Optional display name.
 * @returns {Level} The supplied `Level` unchanged, or a new level with read-only `value` and `name` fields.
 * @throws {TypeError} The numeric value is not finite or decimal, or the optional name is not a string or nullish.
 * @example
 * const NOTICE = Level(350, "notice");
 * NOTICE.value;                  // => 350
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#levelvalue-name
 */
const Level = Constant.newType('Level', ['value', 'name'], {
  valueOf: 'value',
  validate: function (value, name) {
    const number = levelNumber(value);
    if (number === undefined) throw new TypeError('Level value must be a finite number or decimal numeric string.');
    if (name != null && typeof name !== 'string') throw new TypeError('Level name must be a string or nullish.');
    return [number, name];
  }
});

/**
 * Built-in Level with protected instance fields, numeric value `0` and name `"off"`. OFF disables dispatch.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#leveloff
 */
Level.OFF = Level(0, 'off');
/**
 * Built-in Level with protected instance fields, numeric value `1` and name `"all"`.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#levelall
 */
Level.ALL = Level(1, 'all');
/**
 * Built-in Level with protected instance fields, numeric value `100` and name `"trace"`.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#leveltrace
 */
Level.TRACE = Level(100, 'trace');
/**
 * Built-in Level with protected instance fields, numeric value `200` and name `"debug"`.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#leveldebug
 */
Level.DEBUG = Level(200, 'debug');
/**
 * Built-in Level with protected instance fields, numeric value `300` and name `"info"`.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#levelinfo
 */
Level.INFO = Level(300, 'info');
/**
 * Built-in Level with protected instance fields, numeric value `400` and name `"warn"`.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#levelwarn
 */
Level.WARN = Level(400, 'warn');
/**
 * Built-in Level with protected instance fields, numeric value `500` and name `"error"`.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#levelerror
 */
Level.ERROR = Level(500, 'error');
/**
 * Built-in Level with protected instance fields, numeric value `600` and name `"fatal"`.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#levelfatal
 */
Level.FATAL = Level(600, 'fatal');

// This is an enumeration, not a mutable custom-level registry. Custom levels
// are passed directly to a logger instead of modifying the built-in table.
Object.defineProperty(Level, 'values', {
  value: Object.freeze([
    Level.OFF,
    Level.ALL,
    Level.TRACE,
    Level.DEBUG,
    Level.INFO,
    Level.WARN,
    Level.ERROR,
    Level.FATAL
  ]),
  enumerable: true
});

// Index built-ins only; accepted custom numeric levels retain fresh identities.
for (const entry of Level.values) levelLookup.register(entry);

/**
 * Returns the built-in level matching a name, numeric value or built-in instance.
 * Names must match exactly in lowercase. Decimal numeric strings are accepted; custom level instances do not match by identity.
 *
 * @param {*} input Level, built-in name, finite number, or decimal numeric string.
 * @returns {Level | undefined} The matching built-in level, or `undefined` when no built-in matches.
 * @example
 * Level.get("info") === Level.INFO;  // => true
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#levelgetinput
 */
Level.get = levelLookup.get;

function valueOf(input) {
  if (input instanceof Level) {
    const value = input.value;
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  }
  const found = Level.get(input);
  return found ? found.value : levelNumber(input);
}

/**
 * Returns the closest built-in level strictly below the supplied severity.
 * Accepts built-in names and instances, custom level instances, finite numbers and decimal numeric strings.
 *
 * @param {*} input Level, built-in name, finite number, or decimal numeric string.
 * @returns {Level | undefined} The next lower built-in level, or `undefined` for unrecognised input or the lower boundary.
 * @example
 * Level.below(350) === Level.INFO;   // => true
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#levelbelowinput
 */
Level.below = function (input) {
  const value = valueOf(input);
  if (value !== undefined) {
    for (let i = Level.values.length - 1; i >= 0; i--) {
      if (Level.values[i].value < value) return Level.values[i];
    }
  }
  return undefined;
};

/**
 * Returns the closest built-in level strictly above the supplied severity.
 * Accepts built-in names and instances, custom level instances, finite numbers and decimal numeric strings.
 *
 * @param {*} input Level, built-in name, finite number, or decimal numeric string.
 * @returns {Level | undefined} The next higher built-in level, or `undefined` for unrecognised input or the upper boundary.
 * @example
 * Level.above(350) === Level.WARN;   // => true
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#levelaboveinput
 */
Level.above = function (input) {
  const value = valueOf(input);
  if (value !== undefined) {
    for (const entry of Level.values) {
      if (entry.value > value) return entry;
    }
  }
  return undefined;
};

/**
 * Returns the finite numeric severity of the level.
 * Numeric coercion uses the same value.
 *
 * @returns {number} The number stored in the level's `value` field.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#levelvalueof
 * @name Level#valueOf
 * @function
 */
module.exports = Level;
