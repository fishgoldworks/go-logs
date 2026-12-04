'use strict';

const resolveLevelInput = require('./resolveLevelInput');
const transformRecord = require('./internal/transformRecord');
const { expectFunction, callbacks, isPlainObject, synchronous } = require('./internal/callbacks');

/**
 * Creates a handler with local record transformations, filtering, output formatting and consumption.
 * Captures options at creation. Applies local severity, transformers, filter, output formatter, then output consumer.
 * The output consumer receives the formatted value and final local record; ordinary returns are ignored.
 * Consumption is an application-defined synchronous action and does not require I/O or imply ownership transfer or delivery acknowledgement.
 * Callbacks preserve the caller's `this`. Local replacements do not change records supplied to other handlers.
 *
 * @param {Function} formatter Required record-to-output formatter; its result never replaces the message.
 * @param {Object} options Local controls and required output consumer.
 * @param {LogLevel|number|string} [options.level] Local threshold; omitted forwards globally accepted severities; OFF disables this destination.
 * @param {Function[]|null} [options.transformers] Ordered record transformations before the local filter; copied at creation.
 * @param {Function|null} [options.filter] Synchronous predicate after local transformations.
 * @param {Function} options.consume Receives `(output, finalLocalRecord)`; ordinary return values are ignored.
 * @returns {Function} A synchronous record handler for registration or direct invocation with valid records.
 * @throws {TypeError} Invalid options/callbacks/levels; invalid replacements or thenable stage results when invoked.
 * @throws {Error} Propagates option-accessor and callback exceptions unchanged.
 * @example
 * const lines = [];
 * const output = createOutputHandler(request => String(request.message), { consume: text => { lines.push(text); } });
 * const logger = new Logger({ handlers: [output] });
 * logger.info("ready");  // => true
 * lines[0];              // => "ready"
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#createoutputhandlerformatter-options
 */
function createOutputHandler(formatter, options) {
  expectFunction(formatter, 'output formatter');
  if (options == null) options = {};
  if (!isPlainObject(options)) throw new TypeError('output handler options must be a plain object.');
  const inputLevel = options.level;
  const minimum = inputLevel === undefined ? undefined : resolveLevelInput(inputLevel);

  if (inputLevel !== undefined && minimum === undefined) throw new TypeError('Invalid output handler level.');
  const transformers = callbacks(options.transformers, 'transformers');
  const inputFilter = options.filter;
  const filter = inputFilter == null ? null : expectFunction(inputFilter, 'filter');
  const consume = expectFunction(options.consume, 'consume');

  return function outputHandler(request) {
    if (minimum !== undefined) {
      if (minimum === 0) return;
      const value = resolveLevelInput(request.level);

      if (value === undefined || value === 0 || value < minimum) return;
    }

    request = transformRecord(request, transformers, this);
    if (filter !== null && !synchronous(Reflect.apply(filter, this, [request]), 'filter')) return;
    const output = synchronous(Reflect.apply(formatter, this, [request]), 'output formatter');

    synchronous(Reflect.apply(consume, this, [output, request]), 'consume');
  };
}

module.exports = createOutputHandler;
