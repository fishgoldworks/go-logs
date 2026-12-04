/*
 * Copyright (c) 2022 Michael Ko
 * Licensed under MIT; see LICENSE.md.
 */
'use strict';

const levelNumber = require('./levelNumber');
const levelLookup = require('./internal/levelLookup');

/**
 * Creates a severity value with a finite numeric level and an optional name.
 * A factory call with an existing `LogLevel` reuses it. `new LogLevel(existingLevel)` is not supported.
 * Use `LogLevel.get()` to resolve built-in names; this constructor accepts numbers and decimal numeric strings.
 *
 * @param {number|string|LogLevel} value Numeric severity; an existing `LogLevel` is accepted only by the factory form. Built-in names are resolved by `LogLevel.get`, not this constructor.
 * @param {string|null} [name] Optional display name.
 * @returns {LogLevel} The supplied `LogLevel` unchanged, or a new level with read-only `value` and `name` fields.
 * @throws {TypeError} The numeric value is not finite or decimal, or the optional name is not a string or nullish.
 * @example
 * const NOTICE = LogLevel(350, "notice");
 * NOTICE.value;                  // => 350
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelvalue-name
 */
function LogLevel(value, name = undefined) {
  if (!(this instanceof LogLevel)) {
    return value instanceof LogLevel ? value : new LogLevel(value, name);
  }

  const number = levelNumber(value);

  if (number === undefined) throw new TypeError('LogLevel value must be a finite number or decimal numeric string.');
  if (name != null && typeof name !== 'string') throw new TypeError('LogLevel name must be a string or nullish.');

  Object.defineProperties(this, {
    value: { value: number, enumerable: true, writable: false, configurable: false },
    name: { value: name, enumerable: true, writable: false, configurable: false }
  });
}

Object.defineProperty(LogLevel, 'name', { configurable: false });

/**
 * Built-in LogLevel with protected instance fields, numeric value `0` and name `"off"`. OFF disables dispatch.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#leveloff
 */
LogLevel.OFF = LogLevel(0, 'off');

/**
 * Built-in LogLevel with protected instance fields, numeric value `1` and name `"all"`.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelall
 */
LogLevel.ALL = LogLevel(1, 'all');

/**
 * Built-in LogLevel with protected instance fields, numeric value `100` and name `"trace"`.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#leveltrace
 */
LogLevel.TRACE = LogLevel(100, 'trace');

/**
 * Built-in LogLevel with protected instance fields, numeric value `200` and name `"debug"`.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#leveldebug
 */
LogLevel.DEBUG = LogLevel(200, 'debug');

/**
 * Built-in LogLevel with protected instance fields, numeric value `300` and name `"info"`.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelinfo
 */
LogLevel.INFO = LogLevel(300, 'info');

/**
 * Built-in LogLevel with protected instance fields, numeric value `400` and name `"warn"`.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelwarn
 */
LogLevel.WARN = LogLevel(400, 'warn');

/**
 * Built-in LogLevel with protected instance fields, numeric value `500` and name `"error"`.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelerror
 */
LogLevel.ERROR = LogLevel(500, 'error');

/**
 * Built-in LogLevel with protected instance fields, numeric value `600` and name `"fatal"`.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelfatal
 */
LogLevel.FATAL = LogLevel(600, 'fatal');

// This is an enumeration, not a mutable custom-level registry. Custom levels
// are passed directly to a logger instead of modifying the built-in table.
Object.defineProperty(LogLevel, 'values', {
  value: Object.freeze([
    LogLevel.OFF,
    LogLevel.ALL,
    LogLevel.TRACE,
    LogLevel.DEBUG,
    LogLevel.INFO,
    LogLevel.WARN,
    LogLevel.ERROR,
    LogLevel.FATAL
  ]),
  enumerable: true
});

// Index built-ins only; accepted custom numeric levels retain fresh identities.
for (const entry of LogLevel.values) levelLookup.register(entry);

/**
 * Returns the built-in level matching a name, numeric value or built-in instance.
 * Names must match exactly in lowercase. Decimal numeric strings are accepted; custom level instances do not match by identity.
 *
 * @param {*} input LogLevel, built-in name, finite number, or decimal numeric string.
 * @returns {LogLevel | undefined} The matching built-in level, or `undefined` when no built-in matches.
 * @example
 * LogLevel.get("info") === LogLevel.INFO;  // => true
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelgetinput
 */
LogLevel.get = levelLookup.get;

function valueOf(input) {
  if (input instanceof LogLevel) {
    const value = input.value;

    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  }

  const found = LogLevel.get(input);

  return found ? found.value : levelNumber(input);
}

/**
 * Returns the closest built-in level strictly below the supplied severity.
 * Accepts built-in names and instances, custom level instances, finite numbers and decimal numeric strings.
 *
 * @param {*} input LogLevel, built-in name, finite number, or decimal numeric string.
 * @returns {LogLevel | undefined} The next lower built-in level, or `undefined` for unrecognised input or the lower boundary.
 * @example
 * LogLevel.below(350) === LogLevel.INFO;   // => true
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelbelowinput
 */
LogLevel.below = function (input) {
  const value = valueOf(input);

  if (value !== undefined) {
    for (let i = LogLevel.values.length - 1; i >= 0; i--) {
      if (LogLevel.values[i].value < value) return LogLevel.values[i];
    }
  }

  return undefined;
};

/**
 * Returns the closest built-in level strictly above the supplied severity.
 * Accepts built-in names and instances, custom level instances, finite numbers and decimal numeric strings.
 *
 * @param {*} input LogLevel, built-in name, finite number, or decimal numeric string.
 * @returns {LogLevel | undefined} The next higher built-in level, or `undefined` for unrecognised input or the upper boundary.
 * @example
 * LogLevel.above(350) === LogLevel.WARN;   // => true
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelaboveinput
 */
LogLevel.above = function (input) {
  const value = valueOf(input);

  if (value !== undefined) {
    for (const entry of LogLevel.values) {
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
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelvalueof
 * @name LogLevel#valueOf
 * @function
 */
LogLevel.prototype.valueOf = function () {
  return this.value;
};

module.exports = LogLevel;
