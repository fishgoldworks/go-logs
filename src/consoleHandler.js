'use strict';

const consoleMethods = Object.assign(Object.create(null), {
  all: 'log',
  trace: 'trace',
  debug: 'debug',
  info: 'info',
  warn: 'warn',
  error: 'error',
  fatal: 'error'
});

/**
 * Writes the message and parameters to the console method for the request's level.
 * It falls back to `console.log` when the selected method is unavailable; `fatal` uses `console.error`.
 * No logger-name or context prefix is added. If no usable console method exists, it does nothing.
 *
 * @param {LogRequest} request Resolved logger-created record.
 * @returns {void} No result (`undefined`); the console method's return value is ignored.
 * @throws {Error} Propagates console access and method exceptions.
 * @example
 * const logger = new Logger({ handlers: [consoleHandler] });
 * logger.info("ready");          // => true
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#consolehandlerrequest
 */
function consoleHandler(request) {
  // Resolve at call time so importing is safe without a console and later
  // console replacements/instrumentation are respected.
  if (typeof console === 'undefined') return;
  const target = console;

  // A global accessor may change the console after the availability check.
  if (target == null) return;
  const method = consoleMethods[request.level.name] || 'log';
  // Accessors may return a different value or replace the global console.
  // Keep the selected function and its original receiver together.
  const selected = target[method];
  const output = typeof selected === 'function' || method === 'log' ? selected : target.log;

  if (typeof output === 'function') {
    // Logger parameters are indexed arguments. Array concat/spread hooks
    // must not reshape a valid lazy-entry parameter array.
    const params = request.params;
    const length = params.length;
    const args = new Array(length + 1);

    args[0] = request.message;
    for (let i = 0; i < length; i++) args[i + 1] = params[i];
    Reflect.apply(output, target, args);
  }
}

module.exports = consoleHandler;
