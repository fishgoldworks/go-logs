/*
 * Copyright (c) 2022 Michael Ko
 * Licensed under MIT; see LICENSE.md.
 */
'use strict';

const LogLevel = require('./LogLevel');
const LogRequest = require('./LogRequest');
const resolveLevel = require('./resolveLevel');
const resolveLevelInput = require('./resolveLevelInput');
const materializeLevel = require('./internal/materializeLevel');
const initializeRequest = require('./internal/initializeRequest');

const { expectFunction, callbacks, isPlainObject, synchronous } = require('./internal/callbacks');
const copyContext = require('./internal/context');
const replaceMessage = require('./internal/replaceMessage');
const transformRecord = require('./internal/transformRecord');

// Ordinary and lazy logging share the exact filter/format/dispatch contract.
function dispatch(logger, request, transformers, filters, handlers, formatter) {
  request = transformRecord(request, transformers, logger);
  for (let i = 0; i < filters.length; i++) {
    if (!synchronous(Reflect.apply(filters[i], logger, [request]), 'filter')) return false;
  }

  if (formatter !== null) {
    const formatted = synchronous(Reflect.apply(formatter, logger, [request]), 'formatter');

    if (!Object.is(formatted, request.message)) request = replaceMessage(request, formatted);
  }

  for (let i = 0; i < handlers.length; i++) synchronous(Reflect.apply(handlers[i], logger, [request]), 'handler');

  return handlers.length > 0;
}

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
 * @example
 * const records = [];
 * const logger = new Logger({ level: LogLevel.INFO, handlers: [request => records.push(request)] });
 * logger.info("ready");                  // => true
 * records[0].message;                    // => "ready"
 * logger.debug("details");               // => false
 *
 * new Logger().info("no destination");   // => false; this logger has no handlers
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeroptions
 */
function Logger(options) {
  if (!(this instanceof Logger)) return options instanceof Logger ? options : new Logger(options);
  if (options instanceof Logger) {
    this._name = options.getName();
    this._level = options.getLevel();
    this._transformers = options.getAllTransformers();
    this._filters = options.getAllFilters();
    this._handlers = options.getAllHandlers();
    this._formatter = options.getFormatter();
    this._context = options._context;

    return;
  }

  if (options == null) options = {};
  if (!isPlainObject(options)) throw new TypeError('Logger options must be a plain object or Logger instance.');
  this._name = null;
  this._level = LogLevel.ALL;
  this._transformers = callbacks(options.transformers, 'transformers');
  this._filters = callbacks(options.filters, 'filters');
  this._handlers = callbacks(options.handlers, 'handlers');
  this._formatter = null;
  const context = options.context;

  this._context = context == null ? undefined : copyContext(context);
  // Read accessor-backed options once, matching the handler factories.
  const name = options.name;

  if (name != null) this.setName(name);
  const level = options.level;

  if (level !== undefined) this.setLevel(level);
  const formatter = options.formatter;

  if (formatter != null) this.setFormatter(formatter);
}

Object.assign(Logger.prototype, {
  /**
   * Returns the optional logger name.
   *
   * @returns {string | null} The logger name, or `null` when no name is set.
   * @example
   * const logger = new Logger({ name: "checkout" });
   * logger.getName();              // => "checkout"
   * new Logger().getName();        // => null
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggergetname
   */
  getName: function () {
    return this._name;
  },

  /**
   * Sets or clears the logger name.
   * Nullish input clears the name; other values are string-converted.
   *
   * @param {*} [name] String-converted; nullish clears the name.
   * @returns {this} The same logger instance, for chaining.
   * @throws {Error} Propagates errors from string conversion.
   * @example
   * const logger = new Logger();
   * logger.setName("checkout").getName();  // => "checkout"
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggersetnamename
   */
  setName: function (name) {
    this._name = name == null ? null : String(name);

    return this;
  },

  /**
   * Creates an independently configurable logger with merged context.
   * Own enumerable string and symbol keys override existing context keys. Nested values and callback functions remain shared.
   * The new logger does not inherit later configuration changes from the original.
   *
   * @param {Object} context Own enumerable string and symbol keys shallow-merge over current context.
   * @returns {Logger} A new base `Logger` with copied configuration arrays and merged, shallow-frozen context.
   * @throws {TypeError} The supplied context is not a plain object.
   * @throws {Error} Propagates errors from context getters.
   * @example
   * const memory = createMemoryHandler();
   * const parent = new Logger({ name: "checkout", handlers: [memory] });
   * const child = parent.withContext({ requestId: "R1" });
   * child.info("ready");                       // => true
   * memory.getRecords()[0].context.requestId;  // => "R1"
   * child.setLevel("warn");
   * parent.getLevel() === LogLevel.ALL;           // => true
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerwithcontextcontext
   */
  withContext: function (context) {
    const logger = new Logger(this);

    logger._context = copyContext(context, logger._context);

    return logger;
  },

  /**
   * Returns the minimum severity accepted by the logger.
   *
   * @returns {LogLevel} The resolved threshold as a `LogLevel` instance.
   * @example
   * const logger = new Logger();
   * logger.getLevel() === LogLevel.ALL;   // => true
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggergetlevel
   */
  getLevel: function () {
    return this._level;
  },

  /**
   * Sets the minimum severity accepted by the logger.
   * `LogLevel.OFF` disables logging. Configuration changes affect subsequent calls.
   *
   * @param {LogLevel|number|string} level Minimum severity; built-in name, LogLevel, finite number, or decimal numeric string.
   * @returns {this} The same logger instance, for chaining.
   * @throws {TypeError} The level cannot be resolved to a finite severity.
   * @example
   * const logger = new Logger();
   * logger.setLevel("warn").getLevel() === LogLevel.WARN;   // => true
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggersetlevellevel
   */
  setLevel: function (level) {
    const resolved = resolveLevel(level);

    if (!resolved)
      throw new TypeError(
        'level must be a LogLevel, built-in name, or finite number (decimal numeric strings are accepted).'
      );
    this._level = resolved;

    return this;
  },

  /**
   * Determines whether a severity meets the logger's current threshold.
   * This checks severity only; it does not evaluate filters, formatting, handlers or payloads, and does not guarantee dispatch.
   *
   * @param {*} level Candidate severity.
   * @returns {boolean} `true` if a valid, non-`OFF` severity meets an enabled threshold; otherwise `false`.
   * @example
   * const logger = new Logger({ level: LogLevel.WARN });
   * logger.isLevelEnabled(LogLevel.ERROR);  // => true
   * logger.isLevelEnabled(LogLevel.DEBUG);  // => false
   * logger.isLevelEnabled("unknown");       // => false
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerislevelenabledlevel
   */
  isLevelEnabled: function (level) {
    const minimum = resolveLevelInput(this._level);

    if (minimum === undefined || minimum === 0) return false;
    const value = resolveLevelInput(level);

    return value !== undefined && value !== 0 && value >= minimum;
  },

  /**
   * Returns a snapshot of the registered transformers in order.
   * Changing the returned array does not change registrations; callback functions remain shared.
   *
   * @returns {LogTransformer[]} A new mutable array containing the registered transformer functions.
   * @example
   * const transformer = request => request;
   * const logger = new Logger({ transformers: [transformer] });
   * const transformers = logger.getAllTransformers();
   * transformers[0] === transformer;           // => true
   * transformers.length = 0;
   * logger.getAllTransformers().length;   // => 1
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggergetalltransformers
   */
  getAllTransformers: function () {
    return this._transformers.slice();
  },

  /**
   * Adds a synchronous transformer after the existing registrations.
   * Duplicate registrations are allowed. The callback receives one request with the logger as `this`.
   * Changes affect subsequent calls; callbacks already captured by an active call remain in that call.
   *
   * @param {Function} transformer Returns the same record or complete replacement input; runs before filters.
   * @returns {this} The same logger instance, for chaining.
   * @throws {TypeError} The supplied transformer is not a function.
   * @example
   * const logger = new Logger();
   * logger.addTransformer(request => request).getAllTransformers().length;   // => 1
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeraddtransformertransformer
   */
  addTransformer: function (transformer) {
    const next = this._transformers.slice();

    next.push(expectFunction(transformer, 'transformer'));
    this._transformers = next;

    return this;
  },

  /**
   * Removes the first registration matching the supplied transformer.
   * An absent registration is a no-op. Changes affect subsequent calls.
   *
   * @param {*} [transformer] Remove the first identical registration; an absent callback is a no-op.
   * @returns {this} The same logger instance, for chaining.
   * @example
   * const transformer = request => request;
   * const logger = new Logger({ transformers: [transformer, transformer] });
   * logger.removeTransformer(transformer);
   * logger.getAllTransformers().length;   // => 1
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerremovetransformertransformer
   */
  removeTransformer: function (transformer) {
    const index = this._transformers.indexOf(transformer);

    if (index >= 0) {
      const copy = this._transformers.slice();

      copy.splice(index, 1);
      this._transformers = copy;
    }

    return this;
  },

  /**
   * Removes all transformer registrations for subsequent calls.
   * Callbacks already captured by an active call remain in that call.
   *
   * @returns {this} The same logger instance, for chaining.
   * @example
   * const logger = new Logger({ transformers: [request => request] });
   * logger.clearTransformers().getAllTransformers().length;  // => 0
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggercleartransformers
   */
  clearTransformers: function () {
    this._transformers = [];

    return this;
  },

  /**
   * Returns a snapshot of the registered filters in order.
   * Changing the returned array does not change registrations; callback functions remain shared.
   *
   * @returns {LogFilter[]} A new mutable array containing the registered filter functions.
   * @example
   * const filter = request => request.message !== "skip";
   * const logger = new Logger({ filters: [filter] });
   * const filters = logger.getAllFilters();
   * filters[0] === filter;           // => true
   * filters.length = 0;
   * logger.getAllFilters().length;   // => 1
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggergetallfilters
   */
  getAllFilters: function () {
    return this._filters.slice();
  },

  /**
   * Adds a synchronous filter after the existing registrations.
   * Duplicate registrations are allowed. The callback receives one request with the logger as `this`.
   * Changes affect subsequent calls; callbacks already captured by an active call remain in that call.
   *
   * @param {Function} filter Predicate receiving one request.
   * @returns {this} The same logger instance, for chaining.
   * @throws {TypeError} The supplied filter is not a function.
   * @example
   * const logger = new Logger();
   * logger.addFilter(() => true).getAllFilters().length;   // => 1
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeraddfilterfilter
   */
  addFilter: function (filter) {
    const next = this._filters.slice();

    next.push(expectFunction(filter, 'filter'));
    this._filters = next;

    return this;
  },

  /**
   * Removes the first registration matching the supplied filter.
   * An absent registration is a no-op. Changes affect subsequent calls.
   *
   * @param {*} [filter] Remove the first identical registration; an absent callback is a no-op.
   * @returns {this} The same logger instance, for chaining.
   * @example
   * const filter = () => true;
   * const logger = new Logger({ filters: [filter, filter] });
   * logger.removeFilter(filter);
   * logger.getAllFilters().length;   // => 1
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerremovefilterfilter
   */
  removeFilter: function (filter) {
    const index = this._filters.indexOf(filter);

    if (index >= 0) {
      const copy = this._filters.slice();

      copy.splice(index, 1);
      this._filters = copy;
    }

    return this;
  },

  /**
   * Removes all filter registrations for subsequent calls.
   * Callbacks already captured by an active call remain in that call.
   *
   * @returns {this} The same logger instance, for chaining.
   * @example
   * const logger = new Logger({ filters: [() => true] });
   * logger.clearFilters().getAllFilters().length;  // => 0
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerclearfilters
   */
  clearFilters: function () {
    this._filters = [];

    return this;
  },

  /**
   * Returns a snapshot of the registered handlers in order.
   * Changing the returned array does not change registrations; callback functions remain shared.
   *
   * @returns {LogHandler[]} A new mutable array containing the registered handler functions.
   * @example
   * const handler = () => {};
   * const logger = new Logger({ handlers: [handler] });
   * const handlers = logger.getAllHandlers();
   * handlers[0] === handler;         // => true
   * handlers.length = 0;
   * logger.getAllHandlers().length;  // => 1
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggergetallhandlers
   */
  getAllHandlers: function () {
    return this._handlers.slice();
  },

  /**
   * Adds a synchronous handler after the existing registrations.
   * Duplicate registrations are allowed. The callback receives one request with the logger as `this`.
   * Changes affect subsequent calls; callbacks already captured by an active call remain in that call.
   *
   * @param {Function} handler Callback receiving one request.
   * @returns {this} The same logger instance, for chaining.
   * @throws {TypeError} The supplied handler is not a function.
   * @example
   * const logger = new Logger();
   * logger.addHandler(() => {}).getAllHandlers().length;   // => 1
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeraddhandlerhandler
   */
  addHandler: function (handler) {
    const next = this._handlers.slice();

    next.push(expectFunction(handler, 'handler'));
    this._handlers = next;

    return this;
  },

  /**
   * Removes the first registration matching the supplied handler.
   * An absent registration is a no-op. Changes affect subsequent calls.
   *
   * @param {*} [handler] Remove the first identical registration; an absent callback is a no-op.
   * @returns {this} The same logger instance, for chaining.
   * @example
   * const handler = () => {};
   * const logger = new Logger({ handlers: [handler, handler] });
   * logger.removeHandler(handler);
   * logger.getAllHandlers().length;  // => 1
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerremovehandlerhandler
   */
  removeHandler: function (handler) {
    const index = this._handlers.indexOf(handler);

    if (index >= 0) {
      const copy = this._handlers.slice();

      copy.splice(index, 1);
      this._handlers = copy;
    }

    return this;
  },

  /**
   * Removes all handler registrations for subsequent calls.
   * Callbacks already captured by an active call remain in that call.
   *
   * @returns {this} The same logger instance, for chaining.
   * @example
   * const logger = new Logger({ handlers: [() => {}] });
   * logger.clearHandlers().getAllHandlers().length;  // => 0
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerclearhandlers
   */
  clearHandlers: function () {
    this._handlers = [];

    return this;
  },

  /**
   * Returns the current message formatter.
   * When called by the logger, the formatter receives one request with the logger as `this` and returns a replacement message.
   *
   * @returns {Function | null} The current formatter, or `null` when none is configured.
   * @example
   * const formatter = request => "[app] " + request.message;
   * const logger = new Logger({ formatter });
   * logger.getFormatter() === formatter;   // => true
   * new Logger().getFormatter();           // => null
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggergetformatter
   */
  getFormatter: function () {
    return this._formatter;
  },

  /**
   * Sets or removes the message formatter.
   * Nullish input removes it. The synchronous callback receives one request with the logger as `this`; its result replaces only the message.
   *
   * @param {Function|null} [formatter] Request-to-message function; nullish removes it.
   * @returns {this} The same logger instance, for chaining.
   * @throws {TypeError} The formatter is neither a function nor nullish.
   * @example
   * const logger = new Logger();
   * const formatter = request => "[app] " + request.message;
   * logger.setFormatter(formatter).getFormatter() === formatter;   // => true
   * logger.setFormatter(null).getFormatter();                      // => null
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggersetformatterformatter
   */
  setFormatter: function (formatter) {
    this._formatter = formatter == null ? null : expectFunction(formatter, 'formatter');

    return this;
  },

  /**
   * Logs a message synchronously through the configured filters, formatter and handlers.
   * Invalid or rejected per-message severities return `false`. Callbacks and the formatter are captured before dispatch.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   *
   * @param {LogLevel|number|string} level Candidate severity.
   * @param {*} [message] Message, including function values as ordinary data.
   * @param {...*} params Additional values retained in the request parameter array.
   * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @example
   * const memory = createMemoryHandler();
   * const logger = new Logger({ handlers: [memory] });
   * logger.log(LogLevel.INFO, "ready", { attempt: 1 });   // => true
   * memory.getRecords()[0].message;                    // => "ready"
   * memory.getRecords()[0].params[0].attempt;          // => 1
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerloglevel-message-params
   */
  log: function (level, message, ...params) {
    const minimum = resolveLevelInput(this._level);

    if (minimum === undefined || minimum === 0) return false;
    const value = resolveLevelInput(level);

    if (value === undefined || value === 0 || value < minimum) return false;

    // Copy-on-write registration keeps these snapshots stable without
    // cloning callback arrays on the frequent logging path.
    const transformers = this._transformers;
    const filters = this._filters;
    const handlers = this._handlers;
    const formatter = this._formatter;

    // An entirely empty pipeline has no observer. Do not allocate a record
    // or sample the clock, but never skip configured filters/formatters.
    if (transformers.length === 0 && filters.length === 0 && handlers.length === 0 && formatter === null) return false;
    const requestLevel = materializeLevel(level, value);
    const request = initializeRequest(
      Object.create(LogRequest.prototype),
      {
        message,
        params,
        loggerName: this._name,
        context: this._context
      },
      requestLevel
    );

    return dispatch(this, request, transformers, filters, handlers, formatter);
  },

  /**
   * Logs a message synchronously, creating its payload only after the initial logging checks pass.
   * The factory runs at most once, after severity and empty-pipeline checks but before filters. A configured filter or formatter can cause it to run even without handlers.
   * It receives the logger as `this` and returns a plain object with its own `message` and an optional `params` array. Configuration and metadata are captured before it runs.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   *
   * @param {LogLevel|number|string} level Candidate severity.
   * @param {Function} factory No arguments; called with the logger as `this`; must return a plain object with own `message` and optional params array.
   * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} The factory is not a function (even when disabled), its result is invalid, or any callback returns a thenable.
   * @throws {Error} Propagates factory and callback exceptions unchanged.
   * @example
   * const memory = createMemoryHandler();
   * const logger = new Logger({ level: "warn", handlers: [memory] });
   * let calls = 0;
   * const factory = () => {
   *   calls++;
   *   return { message: "pricing", params: [{ total: 42 }] };
   * };
   * logger.logLazy("warn", factory);   // => true
   * calls;                             // => 1
   * memory.getRecords()[0].message;    // => "pricing"
   * logger.logLazy("debug", factory);  // => false
   * calls;                             // => 1
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerloglazylevel-factory
   */
  logLazy: function (level, factory) {
    expectFunction(factory, 'factory');
    const minimum = resolveLevelInput(this._level);

    if (minimum === undefined || minimum === 0) return false;
    const value = resolveLevelInput(level);

    if (value === undefined || value === 0 || value < minimum) return false;
    const transformers = this._transformers;
    const filters = this._filters;
    const handlers = this._handlers;
    const formatter = this._formatter;

    if (transformers.length === 0 && filters.length === 0 && handlers.length === 0 && formatter === null) return false;
    const loggerName = this._name;
    const context = this._context;
    const requestLevel = materializeLevel(level, value);
    const result = synchronous(Reflect.apply(factory, this, []), 'factory');

    if (!isPlainObject(result) || !Object.prototype.hasOwnProperty.call(result, 'message')) {
      throw new TypeError(
        'factory must return a plain object with its own message property and optional params array.'
      );
    }

    const message = result.message;
    const inputParams = result.params;

    if (inputParams !== undefined && !Array.isArray(inputParams))
      throw new TypeError('factory params must be an array or undefined.');
    const params = inputParams === undefined ? [] : inputParams;
    const request = initializeRequest(
      Object.create(LogRequest.prototype),
      { message, params, loggerName, context },
      requestLevel
    );

    return dispatch(this, request, transformers, filters, handlers, formatter);
  },

  /**
   * Logs a message synchronously at `LogLevel.TRACE` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   *
   * @param {*} [message] Message to log.
   * @param {...*} params Additional request parameters.
   * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @example
   * const logger = new Logger({ handlers: [() => {}] });
   * logger.trace("example");       // => true
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggertracemessage-params
   */
  trace: function (message, ...params) {
    return this.log(LogLevel.TRACE, message, ...params);
  },

  /**
   * Logs a message synchronously at `LogLevel.DEBUG` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   *
   * @param {*} [message] Message to log.
   * @param {...*} params Additional request parameters.
   * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @example
   * const logger = new Logger({ handlers: [() => {}] });
   * logger.debug("example");       // => true
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerdebugmessage-params
   */
  debug: function (message, ...params) {
    return this.log(LogLevel.DEBUG, message, ...params);
  },

  /**
   * Logs a message synchronously at `LogLevel.INFO` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   *
   * @param {*} [message] Message to log.
   * @param {...*} params Additional request parameters.
   * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @example
   * const logger = new Logger({ handlers: [() => {}] });
   * logger.info("example");        // => true
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerinfomessage-params
   */
  info: function (message, ...params) {
    return this.log(LogLevel.INFO, message, ...params);
  },

  /**
   * Logs a message synchronously at `LogLevel.WARN` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   *
   * @param {*} [message] Message to log.
   * @param {...*} params Additional request parameters.
   * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @example
   * const logger = new Logger({ handlers: [() => {}] });
   * logger.warn("example");        // => true
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerwarnmessage-params
   */
  warn: function (message, ...params) {
    return this.log(LogLevel.WARN, message, ...params);
  },

  /**
   * Logs a message synchronously at `LogLevel.ERROR` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   *
   * @param {*} [message] Message to log.
   * @param {...*} params Additional request parameters.
   * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @example
   * const logger = new Logger({ handlers: [() => {}] });
   * logger.error("example");       // => true
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggererrormessage-params
   */
  error: function (message, ...params) {
    return this.log(LogLevel.ERROR, message, ...params);
  },

  /**
   * Logs a message synchronously at `LogLevel.FATAL` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   * This method does not terminate the process.
   *
   * @param {*} [message] Message to log.
   * @param {...*} params Additional request parameters.
   * @returns {boolean} `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @example
   * const logger = new Logger({ handlers: [() => {}] });
   * logger.fatal("example");       // => true
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerfatalmessage-params
   */
  fatal: function (message, ...params) {
    return this.log(LogLevel.FATAL, message, ...params);
  }
});

module.exports = Logger;
