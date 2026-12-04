'use strict';

const Logger = require('./src/Logger');
const defaultLogging = require('./src/internal/defaultLogging');

/**
 * Creates a synchronous logger with configurable severity, filters, formatting and handlers.
 * A factory call with an existing logger reuses it. `new Logger(logger)` copies its configuration arrays independently.
 * Other new loggers start without handlers. Callbacks receive one request with the logger as `this`; a formatter replaces only the message.
 *
 * @param {Object|Logger|null} [options] Optional name, level, transformers, filters, handlers, formatter, and context. Nullish uses defaults.
 * @param {*} [options.name] String-converted; nullish clears the name.
 * @param {LogLevel|number|string} [options.level] Minimum severity; defaults to `LogLevel.ALL`. Explicit invalid values including `null` throw.
 * @param {Function[]|null} [options.transformers] Ordered synchronous record transformations before global filters.
 * @param {Function[]|null} [options.filters] Ordered synchronous predicates; defaults to an empty array.
 * @param {Function[]|null} [options.handlers] Ordered synchronous handlers; defaults to an empty array.
 * @param {Function|null} [options.formatter] Synchronous request-to-message formatter.
 * @param {Object|null} [options.context] Own enumerable string and symbol keys are copied and shallow-frozen.
 * @returns {Logger} The supplied logger unchanged, or a new logger built from the options.
 * @throws {TypeError} Invalid options, levels or callback collections.
 * @throws {Error} Propagates errors from user accessors or name conversion.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeroptions
 */
module.exports.Logger = Logger;

/**
 * The shared default logger, initialized when the root or instance entry is loaded.
 * Named logging functions use this same live instance; cleared handlers stay cleared.
 * Each separately loaded library copy or standalone bundle owns its own default.
 *
 * @type {Logger}
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#defaultlogger
 */
module.exports.defaultLogger = require('./src/defaultLogger');

/**
 * Creates a severity value with a finite numeric level and an optional name.
 * A factory call with an existing `LogLevel` reuses it. `new LogLevel(existingLevel)` is not supported.
 * Use `LogLevel.get()` to resolve built-in names; this constructor accepts numbers and decimal numeric strings.
 *
 * @param {number|string|LogLevel} value Numeric severity; an existing `LogLevel` is accepted only by the factory form. Built-in names are resolved by `LogLevel.get`, not this constructor.
 * @param {string|null} [name] Optional display name.
 * @returns {LogLevel} The supplied `LogLevel` unchanged, or a new level with read-only `value` and `name` fields.
 * @throws {TypeError} The numeric value is not finite or decimal, or the optional name is not a string or nullish.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelvalue-name
 */
module.exports.LogLevel = require('./src/LogLevel');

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
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#logrequestdata
 */
module.exports.LogRequest = require('./src/LogRequest');

/**
 * Determines whether a severity meets the logger's current threshold.
 * This checks severity only; it does not evaluate filters, formatting, handlers or payloads, and does not guarantee dispatch.
 * Alias of `logger.isLevelEnabled()` on the default logger; it stays bound when destructured.
 *
 * @param {*} level Candidate severity.
 * @returns {boolean} `true` if a valid, non-`OFF` severity meets an enabled threshold; otherwise `false`.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerislevelenabledlevel
 */
module.exports.isLevelEnabled = defaultLogging.isLevelEnabled;

/**
 * Logs a message synchronously through the configured filters, formatter and handlers.
 * Invalid or rejected per-message severities return `false`. Callbacks and the formatter are captured before dispatch.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.log()` on the default logger; it stays bound when destructured.
 *
 * @param {LogLevel|number|string} level Candidate severity.
 * @param {*} [message] Message, including function values as ordinary data.
 * @param {...*} params Additional values retained in the request parameter array.
 * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} A callback returns a promise or thenable.
 * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerloglevel-message-params
 */
module.exports.log = defaultLogging.log;

/**
 * Logs a message synchronously at `LogLevel.TRACE` severity.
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
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggertracemessage-params
 */
module.exports.trace = defaultLogging.trace;

/**
 * Logs a message synchronously at `LogLevel.DEBUG` severity.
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
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerdebugmessage-params
 */
module.exports.debug = defaultLogging.debug;

/**
 * Logs a message synchronously at `LogLevel.INFO` severity.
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
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerinfomessage-params
 */
module.exports.info = defaultLogging.info;

/**
 * Logs a message synchronously at `LogLevel.WARN` severity.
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
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerwarnmessage-params
 */
module.exports.warn = defaultLogging.warn;

/**
 * Logs a message synchronously at `LogLevel.ERROR` severity.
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
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggererrormessage-params
 */
module.exports.error = defaultLogging.error;

/**
 * Logs a message synchronously at `LogLevel.FATAL` severity.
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
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerfatalmessage-params
 */
module.exports.fatal = defaultLogging.fatal;

/**
 * Logs a message synchronously, creating its payload only after the initial logging checks pass.
 * The factory runs at most once, after severity and empty-pipeline checks but before filters. A configured filter or formatter can cause it to run even without handlers.
 * It receives the logger as `this` and returns a plain object with its own `message` and an optional `params` array. Configuration and metadata are captured before it runs.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.logLazy()` on the default logger; it stays bound when destructured.
 *
 * @param {LogLevel|number|string} level Candidate severity.
 * @param {Function} factory No arguments; called with the logger as `this`; must return a plain object with own `message` and optional params array.
 * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} The factory is not a function (even when disabled), its result is invalid, or any callback returns a thenable.
 * @throws {Error} Propagates factory and callback exceptions unchanged.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerloglazylevel-factory
 */
module.exports.logLazy = defaultLogging.logLazy;

/**
 * Writes the message and parameters to the console method for the request's level.
 * It falls back to `console.log` when the selected method is unavailable; `fatal` uses `console.error`.
 * No logger-name or context prefix is added. If no usable console method exists, it does nothing.
 *
 * @param {LogRequest} request Resolved logger-created record.
 * @returns {void} No result (`undefined`); the console method's return value is ignored.
 * @throws {Error} Propagates console access and method exceptions.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#consolehandlerrequest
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
 * @param {LogLevel|number|string} [options.level] Local minimum; omitted forwards all globally accepted severities, and `LogLevel.OFF` disables this destination.
 * @param {Function|null} [options.filter] Predicate after local severity.
 * @param {Function|null} [options.formatter] Request-to-message formatter after local filter.
 * @returns {Function} A synchronous handler that forwards accepted requests to the supplied callback.
 * @throws {TypeError} The handler or options are invalid; when the returned function runs, thenable callback results also throw.
 * @throws {Error} Propagates option-accessor errors and, when invoked, callback exceptions.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#createhandlerhandler-options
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
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#creatememoryhandleroptions
 */
module.exports.createMemoryHandler = require('./src/createMemoryHandler');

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
module.exports.createOutputHandler = require('./src/createOutputHandler');

/**
 * Creates a bounded asynchronous output-delivery adapter with synchronous admission.
 * Sends are deferred and serial; drain and close fulfill cumulative failure reports.
 *
 * @param {Function} send Output sender whose result is awaited.
 * @param {Object|null} [options] Optional capacity, defaulting to 100 including active output.
 * @returns {Object} Detached consume, drain and close methods.
 * @throws {TypeError} Invalid options or unavailable Promise capabilities.
 * @throws {RangeError} Invalid capacity.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#createasyncdeliverysend-options
 */
module.exports.createAsyncDelivery = require('./src/createAsyncDelivery');

// Keep default-import interop without changing the enumerable named API.
Object.defineProperty(module.exports, 'default', { value: module.exports });
