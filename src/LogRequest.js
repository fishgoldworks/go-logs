/*
 * Copyright (c) 2022 Michael Ko
 * Licensed under MIT; see LICENSE.md.
 */
'use strict';

const resolveLevel = require('./resolveLevel');
const initializeRequest = require('./internal/initializeRequest');
const rejectRetiredTimestamp = require('./internal/rejectRetiredTimestamp');

/**
 * Creates a log record with read-only fields while retaining payload references.
 * A factory call with an existing request reuses it; `new` creates a copy. Nested values remain mutable.
 * Direct construction allows omitted fields and arbitrary `params`; logger-created records have a `LogLevel`, parameter array and numeric timestamp.
 *
 * @param {Object|LogRequest|null} [data] Optional message, level, params, timestamp, loggerName, and context.
 * @param {*} [data.message] Preserved by reference.
 * @param {LogLevel|number|string|null} [data.level] Resolved when supplied; explicit null remains null.
 * @param {*} [data.params] Direct construction preserves the original value.
 * @param {number|Date|string|null} [data.timestamp] Milliseconds since epoch; defaults to `Date.now()`, while `null` stays `null`.
 * @param {*} [data.loggerName] String-converted unless nullish.
 * @param {Object|null} [data.context] Copied and shallow-frozen.
 * @returns {LogRequest} The supplied request unchanged, or a new shallow record built from the input.
 * @throws {TypeError} The data, level, timestamp type or context is invalid.
 * @throws {RangeError} The timestamp is non-finite or represents an invalid date.
 * @throws {Error} Propagates errors from accessors and name conversion.
 * @example
 * const request = new LogRequest({ message: "hello", level: "info" });
 * request.level === LogLevel.INFO;  // => true
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#logrequestdata
 */
function LogRequest(data) {
  if (!(this instanceof LogRequest)) return data instanceof LogRequest ? data : new LogRequest(data);
  if (data != null && (typeof data !== 'object' || Array.isArray(data))) {
    throw new TypeError('LogRequest data must be an object or nullish.');
  }

  const source = data == null ? {} : data;

  rejectRetiredTimestamp(source);
  const inputLevel = source.level;
  const level = inputLevel == null ? inputLevel : resolveLevel(inputLevel);

  if (inputLevel != null && level === undefined) throw new TypeError('Invalid log request level.');
  initializeRequest(this, source, level, !new.target);
}

module.exports = LogRequest;
