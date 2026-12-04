'use strict';

const resolveLevelInput = require('./resolveLevelInput');
const replaceMessage = require('./internal/replaceMessage');
const { expectFunction, isPlainObject, synchronous } = require('./internal/callbacks');

/**
 * Creates a handler that applies destination-local severity, filtering and formatting.
 * Options are captured at creation. The returned function applies local severity, then the filter, then the formatter.
 * Callbacks use the caller's `this`. A replacement message affects only this destination; other request fields remain unchanged.
 * A registered wrapper counts as an invoked handler even when it rejects the event locally. Global rejection cannot be recovered here.
 *
 * @param {Function} handler Underlying request handler.
 * @param {Object|null} [options] Optional `level`, `filter`, and `formatter`; captured at creation.
 * @param {LogLevel|number|string} [options.level] Local minimum; omitted forwards all globally accepted severities, and `LogLevel.OFF` disables this destination.
 * @param {Function|null} [options.filter] Predicate after local severity.
 * @param {Function|null} [options.formatter] Request-to-message formatter after local filter.
 * @returns {Function} A synchronous handler that forwards accepted requests to the supplied callback.
 * @throws {TypeError} The handler or options are invalid; when the returned function runs, thenable callback results also throw.
 * @throws {Error} Propagates option-accessor errors and, when invoked, callback exceptions.
 * @example
 * const messages = [];
 * const wrapped = createHandler(request => messages.push(request.message), { level: "warn" });
 * const logger = new Logger({ handlers: [wrapped] });
 * logger.warn("retrying");       // => true
 * messages[0];                   // => "retrying"
 * logger.info("details");        // => true; the wrapper ran, but did not forward the event
 * messages.length;               // => 1
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#createhandlerhandler-options
 */
function createHandler(handler, options) {
  expectFunction(handler, 'handler');
  if (options == null) options = {};
  if (!isPlainObject(options)) throw new TypeError('handler options must be a plain object.');
  const inputLevel = options.level;
  const minimum = inputLevel === undefined ? undefined : resolveLevelInput(inputLevel);

  if (inputLevel !== undefined && minimum === undefined) throw new TypeError('Invalid handler level.');
  const inputFilter = options.filter;
  const filter = inputFilter == null ? null : expectFunction(inputFilter, 'filter');
  const inputFormatter = options.formatter;
  const formatter = inputFormatter == null ? null : expectFunction(inputFormatter, 'formatter');

  return function controlledHandler(request) {
    if (minimum !== undefined) {
      if (minimum === 0) return;
      const value = resolveLevelInput(request.level);

      if (value === undefined || value === 0 || value < minimum) return;
    }

    if (filter !== null && !synchronous(Reflect.apply(filter, this, [request]), 'filter')) return;
    if (formatter !== null) {
      const message = synchronous(Reflect.apply(formatter, this, [request]), 'formatter');

      if (!Object.is(message, request.message)) request = replaceMessage(request, message);
    }

    // Handler return values are ignored. Consume the sync check here once,
    // rather than exposing the value for the outer logger to inspect again.
    synchronous(Reflect.apply(handler, this, [request]), 'handler');
  };
}

module.exports = createHandler;
