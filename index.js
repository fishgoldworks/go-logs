'use strict';
const Logger = require('./src/Logger');

/**
 * Creates a synchronous logger with configurable severity, filters, formatting and handlers.
 * A factory call with an existing logger reuses it. `new Logger(logger)` copies its configuration arrays independently.
 * Other new loggers start without handlers. Callbacks receive one request with the logger as `this`; a formatter replaces only the message.
 *
 * @param {Object|Logger|null} [options] Optional name, level, filters, handlers, formatter, and context. Nullish uses defaults.
 * @param {*} [options.name] String-converted; nullish clears the name.
 * @param {Level|number|string} [options.level] Minimum severity; defaults to `Level.ALL`. Explicit invalid values including `null` throw.
 * @param {Function[]|null} [options.filters] Ordered synchronous predicates; defaults to an empty array.
 * @param {Function[]|null} [options.handlers] Ordered synchronous handlers; defaults to an empty array.
 * @param {Function|null} [options.formatter] Synchronous request-to-message formatter.
 * @param {Object|null} [options.context] Own enumerable string and symbol keys are copied and shallow-frozen.
 * @returns {Logger} The supplied logger unchanged, or a new logger built from the options.
 * @throws {TypeError} Invalid options, levels or callback collections.
 * @throws {Error} Propagates errors from user accessors or name conversion.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#loggeroptions
 */
module.exports.Logger = Logger;
/**
 * Creates a severity value with a finite numeric level and an optional name.
 * A factory call with an existing `Level` reuses it. `new Level(existingLevel)` is not supported.
 * Use `Level.get()` to resolve built-in names; this constructor accepts numbers and decimal numeric strings.
 *
 * @param {number|string|Level} value Numeric severity; an existing `Level` is accepted only by the factory form. Built-in names are resolved by `Level.get`, not this constructor.
 * @param {string|null} [name] Optional display name.
 * @returns {Level} The supplied `Level` unchanged, or a new level with read-only `value` and `name` fields.
 * @throws {TypeError} The numeric value is not finite or decimal, or the optional name is not a string or nullish.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#levelvalue-name
 */
module.exports.Level = require('./src/Level');
/**
 * Creates a log record with read-only fields while retaining payload references.
 * A factory call with an existing request reuses it; `new` creates a copy. Nested values remain mutable.
 * Direct construction allows omitted fields and arbitrary `params`; logger-created records have a `Level`, parameter array and numeric timestamp.
 *
 * @param {Object|LogRequest|null} [data] Optional message, level, params, timeStamp, loggerName, and context.
 * @param {*} [data.message] Preserved by reference.
 * @param {Level|number|string|null} [data.level] Resolved when supplied; explicit null remains null.
 * @param {*} [data.params] Direct construction preserves the original value.
 * @param {number|Date|string|null} [data.timeStamp] Milliseconds since epoch; defaults to `Date.now()`, while `null` stays `null`.
 * @param {*} [data.loggerName] String-converted unless nullish.
 * @param {Object|null} [data.context] Copied and shallow-frozen.
 * @returns {LogRequest} The supplied request unchanged, or a new shallow record built from the input.
 * @throws {TypeError} The data, level, timestamp type or context is invalid.
 * @throws {RangeError} The timestamp is non-finite or represents an invalid date.
 * @throws {Error} Propagates errors from accessors and name conversion.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#logrequestdata
 */
module.exports.LogRequest = require('./src/LogRequest');
/**
 * Determines whether a severity meets the logger's current threshold.
 * This checks severity only; it does not evaluate filters, formatting, handlers or payloads, and does not guarantee dispatch.
 * Alias of `logger.isEnabled()` on the default logger; it stays bound when destructured.
 *
 * @param {*} level Candidate severity.
 * @returns {boolean} `true` if a valid, non-`OFF` severity meets an enabled threshold; otherwise `false`.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#loggerisenabledlevel
 */
module.exports.isEnabled = Logger.isEnabled;
/**
 * Logs a message synchronously through the configured filters, formatter and handlers.
 * Invalid or rejected per-message severities return `false`. Callbacks and the formatter are captured before dispatch.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.log()` on the default logger; it stays bound when destructured.
 *
 * @param {Level|number|string} level Candidate severity.
 * @param {*} [message] Message, including function values as ordinary data.
 * @param {...*} params Additional values retained in the request parameter array.
 * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} A callback returns a promise or thenable.
 * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#loggerloglevel-message-params
 */
module.exports.log = Logger.log;
/**
 * Logs a message synchronously at `Level.TRACE` severity.
 * Uses the same filters, formatter and handlers as `log()`.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.trace()` on the default logger; it stays bound when destructured.
 *
 * @param {*} [message] Message to log.
 * @param {...*} params Additional request parameters.
 * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} A callback returns a promise or thenable.
 * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#loggertracemessage-params
 */
module.exports.trace = Logger.trace;
/**
 * Logs a message synchronously at `Level.DEBUG` severity.
 * Uses the same filters, formatter and handlers as `log()`.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.debug()` on the default logger; it stays bound when destructured.
 *
 * @param {*} [message] Message to log.
 * @param {...*} params Additional request parameters.
 * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} A callback returns a promise or thenable.
 * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#loggerdebugmessage-params
 */
module.exports.debug = Logger.debug;
/**
 * Logs a message synchronously at `Level.INFO` severity.
 * Uses the same filters, formatter and handlers as `log()`.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.info()` on the default logger; it stays bound when destructured.
 *
 * @param {*} [message] Message to log.
 * @param {...*} params Additional request parameters.
 * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} A callback returns a promise or thenable.
 * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#loggerinfomessage-params
 */
module.exports.info = Logger.info;
/**
 * Logs a message synchronously at `Level.WARN` severity.
 * Uses the same filters, formatter and handlers as `log()`.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.warn()` on the default logger; it stays bound when destructured.
 *
 * @param {*} [message] Message to log.
 * @param {...*} params Additional request parameters.
 * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} A callback returns a promise or thenable.
 * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#loggerwarnmessage-params
 */
module.exports.warn = Logger.warn;
/**
 * Logs a message synchronously at `Level.ERROR` severity.
 * Uses the same filters, formatter and handlers as `log()`.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.error()` on the default logger; it stays bound when destructured.
 *
 * @param {*} [message] Message to log.
 * @param {...*} params Additional request parameters.
 * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} A callback returns a promise or thenable.
 * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#loggererrormessage-params
 */
module.exports.error = Logger.error;
/**
 * Logs a message synchronously at `Level.FATAL` severity.
 * Uses the same filters, formatter and handlers as `log()`.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * This method does not terminate the process.
 * Alias of `logger.fatal()` on the default logger; it stays bound when destructured.
 *
 * @param {*} [message] Message to log.
 * @param {...*} params Additional request parameters.
 * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} A callback returns a promise or thenable.
 * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#loggerfatalmessage-params
 */
module.exports.fatal = Logger.fatal;
/**
 * Logs a message synchronously, creating its payload only after the initial logging checks pass.
 * The factory runs at most once, after severity and empty-pipeline checks but before filters. A configured filter or formatter can cause it to run even without handlers.
 * It receives the logger as `this` and returns a plain object with its own `message` and an optional `params` array. Configuration and metadata are captured before it runs.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.logLazy()` on the default logger; it stays bound when destructured.
 *
 * @param {Level|number|string} level Candidate severity.
 * @param {Function} factory No arguments; called with the logger as `this`; must return a plain object with own `message` and optional params array.
 * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} The factory is not a function (even when disabled), its result is invalid, or any callback returns a thenable.
 * @throws {Error} Propagates factory and callback exceptions unchanged.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#loggerloglazylevel-factory
 */
module.exports.logLazy = Logger.logLazy;
/**
 * Writes the message and parameters to the console method for the request's level.
 * It falls back to `console.log` when the selected method is unavailable; `fatal` uses `console.error`.
 * No logger-name or context prefix is added. If no usable console method exists, it does nothing.
 *
 * @param {LogRequest} request Resolved logger-created record.
 * @returns {void} No result (`undefined`); the console method's return value is ignored.
 * @throws {Error} Propagates console access and method exceptions.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#consolehandlerrequest
 */
module.exports.consoleHandler = require('./src/consoleHandler');
/**
 * Creates a handler that applies destination-local severity, filtering and formatting.
 * Options are captured at creation. The returned function applies local severity, then the filter, then the formatter.
 * Callbacks use the caller's `this`. A replacement message affects only this destination; other request fields remain unchanged.
 * A registered wrapper counts as an invoked handler even when it rejects the event locally. Global rejection cannot be recovered here.
 *
 * @param {Function} handler Underlying request handler.
 * @param {Object|null} [options] Optional `level`, `filter`, and `formatter`; captured at creation.
 * @param {Level|number|string} [options.level] Local minimum; omitted forwards all globally accepted severities, and `Level.OFF` disables this destination.
 * @param {Function|null} [options.filter] Predicate after local severity.
 * @param {Function|null} [options.formatter] Request-to-message formatter after local filter.
 * @returns {Function} A synchronous handler that forwards accepted requests to the supplied callback.
 * @throws {TypeError} The handler or options are invalid; when the returned function runs, thenable callback results also throw.
 * @throws {Error} Propagates option-accessor errors and, when invoked, callback exceptions.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#createhandlerhandler-options
 */
module.exports.createHandler = require('./src/createHandler');
/**
 * Creates a handler that retains a bounded history of log records.
 * Register it with a logger to retain records by reference; the oldest record is replaced when capacity is reached.
 * Capacity limits record count, not bytes. No deep copy, persistence or asynchronous work is performed.
 *
 * @param {Object|null} [options] Optional capacity.
 * @param {number} [options.capacity] Maximum number of retained records, not bytes: an integer from `1` to `4294967295`, defaulting to `100`.
 * @returns {Function} A synchronous handler with `getRecords()` and `clear()` methods.
 * @throws {TypeError} Options are not a plain object or capacity is not a number.
 * @throws {RangeError} Capacity is not an integer from 1 to 4294967295.
 * @throws {Error} Propagates option-accessor errors.
 * @see https://github.com/koyote130708/go-logs/blob/master/docs/API.md#creatememoryhandleroptions
 */
module.exports.createMemoryHandler = require('./src/createMemoryHandler');

// Keep default-import interop without changing the enumerable named API.
Object.defineProperty(module.exports, 'default', { value: module.exports });
