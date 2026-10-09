# Go Logs API reference

[Back to README](../README.md) · [Version {{VERSION}}](../CHANGELOG.md)

Full signatures, parameters, return values, errors, examples and behavioural contracts. See the [README](../README.md) for installation, usage and development.

This reference covers **{{DOCS_TOTAL}} public API items**, including enumerable root exports, Logger instance and static aliases, Level navigation and constants, LogRequest fields, and memory-handler methods. Related aliases share a detailed entry and have separate linked summary rows. The default ES module import exposes the same root API.

`?` marks an optional argument; **—** means no explicit default. Parameters describe accepted JavaScript values, while [TypeScript](#typescript) describes declaration guarantees. `// =>` denotes a result or exception. API examples assume the named exports have been imported from `go-logs`, unless an import is shown.

## Contents

{{TOC}}

## API summary

**Constructors**

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`Logger(options?)`](#loggeroptions) | Creates a synchronous logger with configurable severity, filters, formatting and handlers. An existing instance is reused. | **`Logger`**<br><br>The supplied logger unchanged, or a new logger built from the options. |
| [`new Logger(options?)`](#loggeroptions) | Creates a synchronous logger with configurable severity, filters, formatting and handlers. Copies configuration when given an existing logger. | **`Logger`**<br><br>A new logger; when copying a logger, its configuration arrays are copied independently. |
| [`Level(value, name?)`](#levelvalue-name) | Creates a severity value with a finite numeric level and an optional name. An existing instance is reused. | **`Level`**<br><br>The supplied `Level` unchanged, or a new level with read-only `value` and `name` fields. |
| [`new Level(value, name?)`](#levelvalue-name) | Creates a severity value with a finite numeric level and an optional name. Requires a number or decimal numeric string. | **`Level`**<br><br>A new level with read-only fields storing the finite numeric severity and optional name. |
| [`LogRequest(data?)`](#logrequestdata) | Creates a log record with read-only fields while retaining payload references. An existing instance is reused. | **`LogRequest`**<br><br>The supplied request unchanged, or a new shallow record built from the input. |
| [`new LogRequest(data?)`](#logrequestdata) | Creates a log record with read-only fields while retaining payload references. Always creates a fresh record. | **`LogRequest`**<br><br>A new shallow record; copying retains payload references. |

**Logger configuration**

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`logger.getName()`](#loggergetname) | Returns the optional logger name. | **`string \| null`**<br><br>The logger name, or `null` when no name is set. |
| [`Logger.getName()`](#loggergetname) | Returns the optional logger name. Uses the default logger. | **`string \| null`**<br><br>The logger name, or `null` when no name is set. |
| [`logger.getLevel()`](#loggergetlevel) | Returns the minimum severity accepted by the logger. | **`Level`**<br><br>The resolved threshold as a `Level` instance. |
| [`Logger.getLevel()`](#loggergetlevel) | Returns the minimum severity accepted by the logger. Uses the default logger. | **`Level`**<br><br>The resolved threshold as a `Level` instance. |
| [`logger.getAllFilters()`](#loggergetallfilters) | Returns a snapshot of the registered filters in order. | **`LogFilter[]`**<br><br>A new mutable array containing the registered filter functions. |
| [`Logger.getAllFilters()`](#loggergetallfilters) | Returns a snapshot of the registered filters in order. Uses the default logger. | **`LogFilter[]`**<br><br>A new mutable array containing the registered filter functions. |
| [`logger.getAllHandlers()`](#loggergetallhandlers) | Returns a snapshot of the registered handlers in order. | **`LogHandler[]`**<br><br>A new mutable array containing the registered handler functions. |
| [`Logger.getAllHandlers()`](#loggergetallhandlers) | Returns a snapshot of the registered handlers in order. Uses the default logger. | **`LogHandler[]`**<br><br>A new mutable array containing the registered handler functions. |
| [`logger.getFormatter()`](#loggergetformatter) | Returns the current message formatter. | **`Function \| null`** — `(request) => unknown`<br><br>The current formatter, or `null` when none is configured. |
| [`Logger.getFormatter()`](#loggergetformatter) | Returns the current message formatter. Uses the default logger. | **`Function \| null`** — `(request) => unknown`<br><br>The current formatter, or `null` when none is configured. |
| [`logger.setName(name?)`](#loggersetnamename) | Sets or clears the logger name. | **`this`**<br><br>The same logger instance, for chaining. |
| [`Logger.setName(name?)`](#loggersetnamename) | Sets or clears the logger name. Uses the default logger. | **`Logger`**<br><br>The affected default logger instance, for chaining. |
| [`logger.setLevel(level)`](#loggersetlevellevel) | Sets the minimum severity accepted by the logger. | **`this`**<br><br>The same logger instance, for chaining. |
| [`Logger.setLevel(level)`](#loggersetlevellevel) | Sets the minimum severity accepted by the logger. Uses the default logger. | **`Logger`**<br><br>The affected default logger instance, for chaining. |
| [`logger.addFilter(filter)`](#loggeraddfilterfilter) | Adds a synchronous filter after the existing registrations. | **`this`**<br><br>The same logger instance, for chaining. |
| [`Logger.addFilter(filter)`](#loggeraddfilterfilter) | Adds a synchronous filter after the existing registrations. Uses the default logger. | **`Logger`**<br><br>The affected default logger instance, for chaining. |
| [`logger.removeFilter(filter?)`](#loggerremovefilterfilter) | Removes the first registration matching the supplied filter. | **`this`**<br><br>The same logger instance, for chaining. |
| [`Logger.removeFilter(filter?)`](#loggerremovefilterfilter) | Removes the first registration matching the supplied filter. Uses the default logger. | **`Logger`**<br><br>The affected default logger instance, for chaining. |
| [`logger.clearFilters()`](#loggerclearfilters) | Removes all filter registrations for subsequent calls. | **`this`**<br><br>The same logger instance, for chaining. |
| [`Logger.clearFilters()`](#loggerclearfilters) | Removes all filter registrations for subsequent calls. Uses the default logger. | **`Logger`**<br><br>The affected default logger instance, for chaining. |
| [`logger.addHandler(handler)`](#loggeraddhandlerhandler) | Adds a synchronous handler after the existing registrations. | **`this`**<br><br>The same logger instance, for chaining. |
| [`Logger.addHandler(handler)`](#loggeraddhandlerhandler) | Adds a synchronous handler after the existing registrations. Uses the default logger. | **`Logger`**<br><br>The affected default logger instance, for chaining. |
| [`logger.removeHandler(handler?)`](#loggerremovehandlerhandler) | Removes the first registration matching the supplied handler. | **`this`**<br><br>The same logger instance, for chaining. |
| [`Logger.removeHandler(handler?)`](#loggerremovehandlerhandler) | Removes the first registration matching the supplied handler. Uses the default logger. | **`Logger`**<br><br>The affected default logger instance, for chaining. |
| [`logger.clearHandlers()`](#loggerclearhandlers) | Removes all handler registrations for subsequent calls. | **`this`**<br><br>The same logger instance, for chaining. |
| [`Logger.clearHandlers()`](#loggerclearhandlers) | Removes all handler registrations for subsequent calls. Uses the default logger. | **`Logger`**<br><br>The affected default logger instance, for chaining. |
| [`logger.setFormatter(formatter?)`](#loggersetformatterformatter) | Sets or removes the message formatter. | **`this`**<br><br>The same logger instance, for chaining. |
| [`Logger.setFormatter(formatter?)`](#loggersetformatterformatter) | Sets or removes the message formatter. Uses the default logger. | **`Logger`**<br><br>The affected default logger instance, for chaining. |
| [`logger.withContext(context)`](#loggerwithcontextcontext) | Creates an independently configurable logger with merged context. | **`Logger`**<br><br>A new base `Logger` with copied configuration arrays and merged, shallow-frozen context. |
| [`Logger.withContext(context)`](#loggerwithcontextcontext) | Creates an independently configurable logger with merged context. Uses the default logger. | **`Logger`**<br><br>A new base `Logger` with copied configuration arrays and merged, shallow-frozen context. |
| [`Logger.getDefault()`](#loggergetdefault) | Returns the shared default logger, creating it on first access. | **`Logger`**<br><br>The same default logger instance on every call. |

**Logging**

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`logger.isEnabled(level)`](#loggerisenabledlevel) | Determines whether a severity meets the logger's current threshold. Evaluates severity only. | **`boolean`**<br><br>`true` if a valid, non-`OFF` severity meets an enabled threshold; otherwise `false`. |
| [`Logger.isEnabled(level)`](#loggerisenabledlevel) | Determines whether a severity meets the logger's current threshold. Uses the default logger. Evaluates severity only. | **`boolean`**<br><br>`true` if a valid, non-`OFF` severity meets an enabled threshold; otherwise `false`. |
| [`isEnabled(level)`](#loggerisenabledlevel) | Determines whether a severity meets the logger's current threshold. Uses the default logger. Evaluates severity only. | **`boolean`**<br><br>`true` if a valid, non-`OFF` severity meets an enabled threshold; otherwise `false`. |
| [`logger.log(level, message?, ...params)`](#loggerloglevel-message-params) | Logs a message synchronously through the configured filters, formatter and handlers. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`Logger.log(level, message?, ...params)`](#loggerloglevel-message-params) | Logs a message synchronously through the configured filters, formatter and handlers. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`log(level, message?, ...params)`](#loggerloglevel-message-params) | Logs a message synchronously through the configured filters, formatter and handlers. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`logger.logLazy(level, factory)`](#loggerloglazylevel-factory) | Logs a message synchronously, creating its payload only after the initial logging checks pass. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`Logger.logLazy(level, factory)`](#loggerloglazylevel-factory) | Logs a message synchronously, creating its payload only after the initial logging checks pass. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`logLazy(level, factory)`](#loggerloglazylevel-factory) | Logs a message synchronously, creating its payload only after the initial logging checks pass. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`logger.trace(message?, ...params)`](#loggertracemessage-params) | Logs a message synchronously at `Level.TRACE` severity. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`Logger.trace(message?, ...params)`](#loggertracemessage-params) | Logs a message synchronously at `Level.TRACE` severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`trace(message?, ...params)`](#loggertracemessage-params) | Logs a message synchronously at `Level.TRACE` severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`logger.debug(message?, ...params)`](#loggerdebugmessage-params) | Logs a message synchronously at `Level.DEBUG` severity. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`Logger.debug(message?, ...params)`](#loggerdebugmessage-params) | Logs a message synchronously at `Level.DEBUG` severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`debug(message?, ...params)`](#loggerdebugmessage-params) | Logs a message synchronously at `Level.DEBUG` severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`logger.info(message?, ...params)`](#loggerinfomessage-params) | Logs a message synchronously at `Level.INFO` severity. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`Logger.info(message?, ...params)`](#loggerinfomessage-params) | Logs a message synchronously at `Level.INFO` severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`info(message?, ...params)`](#loggerinfomessage-params) | Logs a message synchronously at `Level.INFO` severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`logger.warn(message?, ...params)`](#loggerwarnmessage-params) | Logs a message synchronously at `Level.WARN` severity. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`Logger.warn(message?, ...params)`](#loggerwarnmessage-params) | Logs a message synchronously at `Level.WARN` severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`warn(message?, ...params)`](#loggerwarnmessage-params) | Logs a message synchronously at `Level.WARN` severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`logger.error(message?, ...params)`](#loggererrormessage-params) | Logs a message synchronously at `Level.ERROR` severity. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`Logger.error(message?, ...params)`](#loggererrormessage-params) | Logs a message synchronously at `Level.ERROR` severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`error(message?, ...params)`](#loggererrormessage-params) | Logs a message synchronously at `Level.ERROR` severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`logger.fatal(message?, ...params)`](#loggerfatalmessage-params) | Logs a message synchronously at `Level.FATAL` severity. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`Logger.fatal(message?, ...params)`](#loggerfatalmessage-params) | Logs a message synchronously at `Level.FATAL` severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`fatal(message?, ...params)`](#loggerfatalmessage-params) | Logs a message synchronously at `Level.FATAL` severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |

**Handlers**

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`consoleHandler(request)`](#consolehandlerrequest) | Writes the message and parameters to the console method for the request's level. | **`void`**<br><br>No result (`undefined`); the console method's return value is ignored. |
| [`createHandler(handler, options?)`](#createhandlerhandler-options) | Creates a handler that applies destination-local severity, filtering and formatting. | **`Function`** — `(request) => void`<br><br>A synchronous handler that forwards accepted requests to the supplied callback. |
| [`createMemoryHandler(options?)`](#creatememoryhandleroptions) | Creates a handler that retains a bounded history of log records. | **`Function`** — `(request) => void`<br><br>A synchronous handler with `getRecords()` and `clear()` methods. |
| [`memory(request)`](#memoryrequest) | Stores a log record in the bounded history. | **`void`**<br><br>No result (`undefined`); the record is retained by reference. |
| [`memory.getRecords()`](#memorygetrecords) | Returns a snapshot of retained log records in insertion order. | **`LoggingRequest[]`**<br><br>A new mutable array of the retained record references. |
| [`memory.clear()`](#memoryclear) | Removes all records from the retained history. | **`void`**<br><br>No result (`undefined`); buffered record references are released. |

**Levels**

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`level.valueOf()`](#levelvalueof) | Returns the finite numeric severity of the level. | **`number`**<br><br>The number stored in the level's `value` field. |
| [`Level.get(input)`](#levelgetinput) | Returns the built-in level matching a name, numeric value or built-in instance. | **`Level \| undefined`**<br><br>The matching built-in level, or `undefined` when no built-in matches. |
| [`Level.above(input)`](#levelaboveinput) | Returns the closest built-in level strictly above the supplied severity. | **`Level \| undefined`**<br><br>The next higher built-in level, or `undefined` for unrecognised input or the upper boundary. |
| [`Level.below(input)`](#levelbelowinput) | Returns the closest built-in level strictly below the supplied severity. | **`Level \| undefined`**<br><br>The next lower built-in level, or `undefined` for unrecognised input or the lower boundary. |

**Properties and constants**

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`Logger.Level`](#loggerlevel) | The static constructor reference; initially identical to the root `Level` export. Value: `LevelConstructor`. | — |
| [`level.value`](#levelvalue) | Readonly finite number for the severity. Value: `number`. | — |
| [`level.name`](#levelname) | Readonly optional string, null, or undefined display name. Value: `string \| null \| undefined`. | — |
| [`Level.values`](#levelvalues) | Readonly, frozen Level[] ordered from OFF to FATAL. Value: `readonly Level[]`. | — |
| [`request.message`](#requestmessage) | Readonly, enumerable own message value; `undefined` when omitted from constructor input. Value: `unknown`. | — |
| [`request.level`](#requestlevel) | Readonly, enumerable own Level, null, or undefined; logger-created records always hold a Level. Value: `Level \| null \| undefined`. | — |
| [`request.params`](#requestparams) | Readonly, enumerable own parameter value; logger-created records always hold an array. Value: `unknown`. | — |
| [`request.timeStamp`](#requesttimestamp) | Readonly, enumerable own epoch-millisecond number or null; logger-created records always use a number. Value: `number \| null`. | — |
| [`request.loggerName`](#requestloggername) | Optional readonly, enumerable own string captured at event creation. Value: `string \| undefined`. | — |
| [`request.context`](#requestcontext) | Optional readonly, enumerable own shallow-frozen object; nested values remain shared. Value: `LogContext \| undefined`. | — |
| [`Level.OFF`](#leveloff) | Built-in Level with protected instance fields, numeric value `0` and name `"off"`. Value: `Level`. | — |
| [`Level.ALL`](#levelall) | Built-in Level with protected instance fields, numeric value `1` and name `"all"`. Value: `Level`. | — |
| [`Level.TRACE`](#leveltrace) | Built-in Level with protected instance fields, numeric value `100` and name `"trace"`. Value: `Level`. | — |
| [`Level.DEBUG`](#leveldebug) | Built-in Level with protected instance fields, numeric value `200` and name `"debug"`. Value: `Level`. | — |
| [`Level.INFO`](#levelinfo) | Built-in Level with protected instance fields, numeric value `300` and name `"info"`. Value: `Level`. | — |
| [`Level.WARN`](#levelwarn) | Built-in Level with protected instance fields, numeric value `400` and name `"warn"`. Value: `Level`. | — |
| [`Level.ERROR`](#levelerror) | Built-in Level with protected instance fields, numeric value `500` and name `"error"`. Value: `Level`. | — |
| [`Level.FATAL`](#levelfatal) | Built-in Level with protected instance fields, numeric value `600` and name `"fatal"`. Value: `Level`. | — |

## Constructors

### `Logger(options?)`

Creates a synchronous logger with configurable severity, filters, formatting and handlers. A factory call with an existing logger reuses it. `new Logger(logger)` copies its configuration arrays independently. Other new loggers start without handlers. Callbacks receive one request with the logger as `this`; a formatter replaces only the message.

**Construction:** `new Logger(options?)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `options?` | Plain object, Logger, or nullish | Defaults | Optional name, level, filters, handlers, formatter, and context. Nullish uses defaults. |
| `options.name?` | `unknown` | `null` | String-converted; nullish clears the name. |
| `options.level?` | Level, finite number, or recognised string | `Level.ALL` | Minimum severity; explicit invalid values including null throw. |
| `options.filters?` | Function[] or nullish | `[]` | Ordered synchronous predicates. |
| `options.handlers?` | Function[] or nullish | `[]` | Ordered synchronous handlers. |
| `options.formatter?` | Function or nullish | `null` | Synchronous request-to-message formatter. |
| `options.context?` | Plain object or nullish | Omitted | Own enumerable string and symbol keys are copied and shallow-frozen. |

**Returns:** `Logger` — The supplied logger unchanged, or a new logger built from the options.

**Errors:** `TypeError` — Invalid options, levels or callback collections. `Error` — Propagates errors from user accessors or name conversion.

**Examples**

<!-- prettier-ignore -->
```javascript
const records = [];
const logger = new Logger({ level: Level.INFO, handlers: [request => records.push(request)] });
logger.info("ready");                  // => true
records[0].message;                    // => "ready"
logger.debug("details");               // => false

new Logger().info("no destination");   // => false; this logger has no handlers
```

**Notes:** Ordinary instances start without handlers; the default logger has one console handler.

---

### `Level(value, name?)`

Creates a severity value with a finite numeric level and an optional name. A factory call with an existing `Level` reuses it. `new Level(existingLevel)` is not supported. Use `Level.get()` to resolve built-in names; this constructor accepts numbers and decimal numeric strings.

**Construction:** `new Level(value, name?)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | Finite number, decimal numeric string, or existing `Level` | — | Numeric severity; an existing `Level` is accepted only by the factory form. Built-in names are resolved by `Level.get`, not this constructor. |
| `name?` | `string`, `null`, or `undefined` | `undefined` | Optional display name. |

**Returns:** `Level` — The supplied `Level` unchanged, or a new level with read-only `value` and `name` fields.

**Errors:** `TypeError` — The numeric value is not finite or decimal, or the optional name is not a string or nullish.

**Examples**

<!-- prettier-ignore -->
```javascript
const NOTICE = Level(350, "notice");
NOTICE.value;                  // => 350
```

**Notes:** Custom levels retain numeric ordering. `0` always means OFF.

---

### `LogRequest(data?)`

Creates a log record with read-only fields while retaining payload references. A factory call with an existing request reuses it; `new` creates a copy. Nested values remain mutable. Direct construction allows omitted fields and arbitrary `params`; logger-created records have a `Level`, parameter array and numeric timestamp.

**Construction:** `new LogRequest(data?)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `data?` | LogRequestData or nullish | Empty record | Optional message, level, params, timeStamp, loggerName, and context. |
| `data.message?` | `unknown` | `undefined` | Preserved by reference. |
| `data.level?` | LevelInput or null | `undefined` | Resolved when supplied; explicit null remains null. |
| `data.params?` | `unknown` | `undefined` | Direct construction preserves the original value. |
| `data.timeStamp?` | Finite number, valid Date/string, or null | `Date.now()` | Milliseconds since epoch; null stays null. |
| `data.loggerName?` | `unknown` | Omitted | String-converted unless nullish. |
| `data.context?` | Plain object or nullish | Omitted | Copied and shallow-frozen. |

**Returns:** `LogRequest` — The supplied request unchanged, or a new shallow record built from the input.

**Errors:** `TypeError` — The data, level, timestamp type or context is invalid. `RangeError` — The timestamp is non-finite or represents an invalid date. `Error` — Propagates errors from accessors and name conversion.

**Examples**

<!-- prettier-ignore -->
```javascript
const request = new LogRequest({ message: "hello", level: "info" });
request.level === Level.INFO;  // => true
```

**Notes:** Logger-created requests have stronger level, params-array, and numeric-timestamp guarantees.

## Logger configuration

### `logger.getName()`

Returns the optional logger name.

**Aliases:** `Logger.getName()`.

**Parameters**

No parameters.

**Returns:** `string | null` — The logger name, or `null` when no name is set.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ name: "checkout" });
logger.getName();              // => "checkout"
new Logger().getName();        // => null
```

---

### `logger.getLevel()`

Returns the minimum severity accepted by the logger.

**Aliases:** `Logger.getLevel()`.

**Parameters**

No parameters.

**Returns:** `Level` — The resolved threshold as a `Level` instance.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger();
logger.getLevel() === Level.ALL;   // => true
```

---

### `logger.getAllFilters()`

Returns a snapshot of the registered filters in order. Changing the returned array does not change registrations; callback functions remain shared.

**Aliases:** `Logger.getAllFilters()`.

**Parameters**

No parameters.

**Returns:** `LogFilter[]` — A new mutable array containing the registered filter functions.

**Examples**

<!-- prettier-ignore -->
```javascript
const filter = request => request.message !== "skip";
const logger = new Logger({ filters: [filter] });
const filters = logger.getAllFilters();
filters[0] === filter;           // => true
filters.length = 0;
logger.getAllFilters().length;   // => 1
```

---

### `logger.getAllHandlers()`

Returns a snapshot of the registered handlers in order. Changing the returned array does not change registrations; callback functions remain shared.

**Aliases:** `Logger.getAllHandlers()`.

**Parameters**

No parameters.

**Returns:** `LogHandler[]` — A new mutable array containing the registered handler functions.

**Examples**

<!-- prettier-ignore -->
```javascript
const handler = () => {};
const logger = new Logger({ handlers: [handler] });
const handlers = logger.getAllHandlers();
handlers[0] === handler;         // => true
handlers.length = 0;
logger.getAllHandlers().length;  // => 1
```

---

### `logger.getFormatter()`

Returns the current message formatter. When called by the logger, the formatter receives one request with the logger as `this` and returns a replacement message.

**Aliases:** `Logger.getFormatter()`.

**Parameters**

No parameters.

**Returns:** `Function | null` — The current formatter, or `null` when none is configured.

**Examples**

<!-- prettier-ignore -->
```javascript
const formatter = request => "[app] " + request.message;
const logger = new Logger({ formatter });
logger.getFormatter() === formatter;   // => true
new Logger().getFormatter();           // => null
```

---

### `logger.setName(name?)`

Sets or clears the logger name. Nullish input clears the name; other values are string-converted.

**Aliases:** `Logger.setName(name?)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `name?` | `unknown` | `null` | String-converted; nullish clears the name. |

**Returns:** `this` — the same logger instance, for chaining. Static aliases return the default `Logger` instance.

**Errors:** `Error` — Propagates errors from string conversion.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger();
logger.setName("checkout").getName();  // => "checkout"
```

---

### `logger.setLevel(level)`

Sets the minimum severity accepted by the logger. `Level.OFF` disables logging. Configuration changes affect subsequent calls.

**Aliases:** `Logger.setLevel(level)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `level` | `LevelInput` | Minimum severity; built-in name, Level, finite number, or decimal numeric string. |

**Returns:** `this` — the same logger instance, for chaining. Static aliases return the default `Logger` instance.

**Errors:** `TypeError` — The level cannot be resolved to a finite severity.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger();
logger.setLevel("warn").getLevel() === Level.WARN;   // => true
```

---

### `logger.addFilter(filter)`

Adds a synchronous filter after the existing registrations. Duplicate registrations are allowed. The callback receives one request with the logger as `this`. Changes affect subsequent calls; callbacks already captured by an active call remain in that call.

**Aliases:** `Logger.addFilter(filter)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `filter` | Synchronous function | Predicate receiving one request. |

**Returns:** `this` — the same logger instance, for chaining. Static aliases return the default `Logger` instance.

**Errors:** `TypeError` — The supplied filter is not a function.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger();
logger.addFilter(() => true).getAllFilters().length;   // => 1
```

---

### `logger.removeFilter(filter?)`

Removes the first registration matching the supplied filter. An absent registration is a no-op. Changes affect subsequent calls.

**Aliases:** `Logger.removeFilter(filter?)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `filter?` | `unknown` | Remove the first identical registration; an absent callback is a no-op. |

**Returns:** `this` — the same logger instance, for chaining. Static aliases return the default `Logger` instance.

**Examples**

<!-- prettier-ignore -->
```javascript
const filter = () => true;
const logger = new Logger({ filters: [filter, filter] });
logger.removeFilter(filter);
logger.getAllFilters().length;   // => 1
```

---

### `logger.clearFilters()`

Removes all filter registrations for subsequent calls. Callbacks already captured by an active call remain in that call.

**Aliases:** `Logger.clearFilters()`.

**Parameters**

No parameters.

**Returns:** `this` — the same logger instance, for chaining. Static aliases return the default `Logger` instance.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ filters: [() => true] });
logger.clearFilters().getAllFilters().length;  // => 0
```

---

### `logger.addHandler(handler)`

Adds a synchronous handler after the existing registrations. Duplicate registrations are allowed. The callback receives one request with the logger as `this`. Changes affect subsequent calls; callbacks already captured by an active call remain in that call.

**Aliases:** `Logger.addHandler(handler)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `handler` | Synchronous function | Callback receiving one request. |

**Returns:** `this` — the same logger instance, for chaining. Static aliases return the default `Logger` instance.

**Errors:** `TypeError` — The supplied handler is not a function.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger();
logger.addHandler(() => {}).getAllHandlers().length;   // => 1
```

---

### `logger.removeHandler(handler?)`

Removes the first registration matching the supplied handler. An absent registration is a no-op. Changes affect subsequent calls.

**Aliases:** `Logger.removeHandler(handler?)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `handler?` | `unknown` | Remove the first identical registration; an absent callback is a no-op. |

**Returns:** `this` — the same logger instance, for chaining. Static aliases return the default `Logger` instance.

**Examples**

<!-- prettier-ignore -->
```javascript
const handler = () => {};
const logger = new Logger({ handlers: [handler, handler] });
logger.removeHandler(handler);
logger.getAllHandlers().length;  // => 1
```

---

### `logger.clearHandlers()`

Removes all handler registrations for subsequent calls. Callbacks already captured by an active call remain in that call.

**Aliases:** `Logger.clearHandlers()`.

**Parameters**

No parameters.

**Returns:** `this` — the same logger instance, for chaining. Static aliases return the default `Logger` instance.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [() => {}] });
logger.clearHandlers().getAllHandlers().length;  // => 0
```

---

### `logger.setFormatter(formatter?)`

Sets or removes the message formatter. Nullish input removes it. The synchronous callback receives one request with the logger as `this`; its result replaces only the message.

**Aliases:** `Logger.setFormatter(formatter?)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `formatter?` | Synchronous function or nullish | `null` | Request-to-message function; nullish removes it. |

**Returns:** `this` — the same logger instance, for chaining. Static aliases return the default `Logger` instance.

**Errors:** `TypeError` — The formatter is neither a function nor nullish.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger();
const formatter = request => "[app] " + request.message;
logger.setFormatter(formatter).getFormatter() === formatter;   // => true
logger.setFormatter(null).getFormatter();                      // => null
```

---

### `logger.withContext(context)`

Creates an independently configurable logger with merged context. Own enumerable string and symbol keys override existing context keys. Nested values and callback functions remain shared. The new logger does not inherit later configuration changes from the original.

**Aliases:** `Logger.withContext(context)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `context` | Plain object | Own enumerable string and symbol keys shallow-merge over current context. |

**Returns:** `Logger` — A new base `Logger` with copied configuration arrays and merged, shallow-frozen context.

**Errors:** `TypeError` — The supplied context is not a plain object. `Error` — Propagates errors from context getters.

**Examples**

<!-- prettier-ignore -->
```javascript
const memory = createMemoryHandler();
const parent = new Logger({ name: "checkout", handlers: [memory] });
const child = parent.withContext({ requestId: "R1" });
child.info("ready");                       // => true
memory.getRecords()[0].context.requestId;  // => "R1"
child.setLevel("warn");
parent.getLevel() === Level.ALL;           // => true
```

---

### `Logger.getDefault()`

Returns the shared default logger, creating it on first access. It starts with one console handler. Clearing its handlers does not reinstall them.

**Parameters**

No parameters.

**Returns:** `Logger` — The same default logger instance on every call.

**Examples**

<!-- prettier-ignore -->
```javascript
Logger.getDefault() === Logger.getDefault();   // => true
```

## Logging

### `logger.isEnabled(level)`

Determines whether a severity meets the logger's current threshold. This checks severity only; it does not evaluate filters, formatting, handlers or payloads, and does not guarantee dispatch.

**Aliases:** `Logger.isEnabled(level)`, `isEnabled(level)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `level` | `unknown` | Candidate severity. |

**Returns:** `boolean` — `true` if a valid, non-`OFF` severity meets an enabled threshold; otherwise `false`.

**Errors:** Unrecognised ordinary inputs return `false`. Errors from accessor-backed or proxy inputs can propagate.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ level: Level.WARN });
logger.isEnabled(Level.ERROR);   // => true
logger.isEnabled(Level.DEBUG);   // => false
logger.isEnabled("unknown");     // => false
```

**Notes:** `true` does not guarantee dispatch.

---

### `logger.log(level, message?, ...params)`

Logs a message synchronously through the configured filters, formatter and handlers. Invalid or rejected per-message severities return `false`. Callbacks and the formatter are captured before dispatch. Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.

**Aliases:** `Logger.log(level, message?, ...params)`, `log(level, message?, ...params)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `level` | `LevelInput` | — | Candidate severity. |
| `message?` | `unknown` | `undefined` | Message, including function values as ordinary data. |
| `...params` | `unknown[]` | `[]` | Additional values retained in the request parameter array. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors:** `TypeError` — A callback returns a promise or thenable. `Error` — Propagates callback exceptions unchanged and stops dispatch.

**Examples**

<!-- prettier-ignore -->
```javascript
const memory = createMemoryHandler();
const logger = new Logger({ handlers: [memory] });
logger.log(Level.INFO, "ready", { attempt: 1 });         // => true
memory.getRecords()[0].message;                          // => "ready"
memory.getRecords()[0].params[0].attempt;                // => 1

logger.addHandler(() => { throw new Error("destination unavailable"); });
logger.info("recorded before the next handler fails");   // => throws Error
memory.getRecords().length;                              // => 2; prior delivery is not rolled back
```

**Related:** [Return values and errors](#return-values-and-errors).

---

### `logger.logLazy(level, factory)`

Logs a message synchronously, creating its payload only after the initial logging checks pass. The factory runs at most once, after severity and empty-pipeline checks but before filters. A configured filter or formatter can cause it to run even without handlers. It receives the logger as `this` and returns a plain object with its own `message` and an optional `params` array. Configuration and metadata are captured before it runs. Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.

**Aliases:** `Logger.logLazy(level, factory)`, `logLazy(level, factory)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `level` | `LevelInput` | Candidate severity. |
| `factory` | Synchronous function | No arguments; called with the logger as `this`; must return a plain object with own `message` and optional params array. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors:** `TypeError` — The factory is not a function (even when disabled), its result is invalid, or any callback returns a thenable. `Error` — Propagates factory and callback exceptions unchanged.

**Examples**

<!-- prettier-ignore -->
```javascript
const memory = createMemoryHandler();
const logger = new Logger({ level: "warn", handlers: [memory] });
let calls = 0;
const factory = () => {
  calls++;
  return { message: "pricing", params: [{ total: 42 }] };
};
logger.logLazy("warn", factory);   // => true
calls;                             // => 1
memory.getRecords()[0].message;    // => "pricing"
logger.logLazy("debug", factory);  // => false
calls;                             // => 1
```

---

### `logger.trace(message?, ...params)`

Logs a message synchronously at `Level.TRACE` severity. Uses the same filters, formatter and handlers as `log()`. Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.

**Aliases:** `Logger.trace(message?, ...params)`, `trace(message?, ...params)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `message?` | `unknown` | `undefined` | Message to log. |
| `...params` | `unknown[]` | `[]` | Additional request parameters. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors:** `TypeError` — A callback returns a promise or thenable. `Error` — Propagates callback exceptions unchanged and stops dispatch.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [() => {}] });
logger.trace("example");       // => true
```

---

### `logger.debug(message?, ...params)`

Logs a message synchronously at `Level.DEBUG` severity. Uses the same filters, formatter and handlers as `log()`. Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.

**Aliases:** `Logger.debug(message?, ...params)`, `debug(message?, ...params)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `message?` | `unknown` | `undefined` | Message to log. |
| `...params` | `unknown[]` | `[]` | Additional request parameters. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors:** `TypeError` — A callback returns a promise or thenable. `Error` — Propagates callback exceptions unchanged and stops dispatch.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [() => {}] });
logger.debug("example");       // => true
```

---

### `logger.info(message?, ...params)`

Logs a message synchronously at `Level.INFO` severity. Uses the same filters, formatter and handlers as `log()`. Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.

**Aliases:** `Logger.info(message?, ...params)`, `info(message?, ...params)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `message?` | `unknown` | `undefined` | Message to log. |
| `...params` | `unknown[]` | `[]` | Additional request parameters. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors:** `TypeError` — A callback returns a promise or thenable. `Error` — Propagates callback exceptions unchanged and stops dispatch.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [() => {}] });
logger.info("example");        // => true
```

---

### `logger.warn(message?, ...params)`

Logs a message synchronously at `Level.WARN` severity. Uses the same filters, formatter and handlers as `log()`. Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.

**Aliases:** `Logger.warn(message?, ...params)`, `warn(message?, ...params)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `message?` | `unknown` | `undefined` | Message to log. |
| `...params` | `unknown[]` | `[]` | Additional request parameters. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors:** `TypeError` — A callback returns a promise or thenable. `Error` — Propagates callback exceptions unchanged and stops dispatch.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [() => {}] });
logger.warn("example");        // => true
```

---

### `logger.error(message?, ...params)`

Logs a message synchronously at `Level.ERROR` severity. Uses the same filters, formatter and handlers as `log()`. Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.

**Aliases:** `Logger.error(message?, ...params)`, `error(message?, ...params)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `message?` | `unknown` | `undefined` | Message to log. |
| `...params` | `unknown[]` | `[]` | Additional request parameters. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors:** `TypeError` — A callback returns a promise or thenable. `Error` — Propagates callback exceptions unchanged and stops dispatch.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [() => {}] });
logger.error("example");       // => true
```

---

### `logger.fatal(message?, ...params)`

Logs a message synchronously at `Level.FATAL` severity. Uses the same filters, formatter and handlers as `log()`. Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event. This method does not terminate the process.

**Aliases:** `Logger.fatal(message?, ...params)`, `fatal(message?, ...params)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `message?` | `unknown` | `undefined` | Message to log. |
| `...params` | `unknown[]` | `[]` | Additional request parameters. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors:** `TypeError` — A callback returns a promise or thenable. `Error` — Propagates callback exceptions unchanged and stops dispatch.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [() => {}] });
logger.fatal("example");       // => true
```

## Handlers

### `consoleHandler(request)`

Writes the message and parameters to the console method for the request's level. It falls back to `console.log` when the selected method is unavailable; `fatal` uses `console.error`. No logger-name or context prefix is added. The console object and its methods are optional: imports succeed without them, and the handler does nothing when no usable output exists.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `request` | `LoggingRequest` | Resolved logger-created record. |

**Returns:** `void` — No result (`undefined`); the console method's return value is ignored.

**Errors:** `Error` — Propagates console access and method exceptions.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [consoleHandler] });
logger.info("ready");          // => true
```

**Notes:** No name or context prefix is added. `fatal` routes to `console.error`.

---

### `createHandler(handler, options?)`

Creates a handler that applies destination-local severity, filtering and formatting. Options are captured at creation. The returned function applies local severity, then the filter, then the formatter. Callbacks use the caller's `this`. A replacement message affects only this destination; other request fields remain unchanged. A registered wrapper counts as an invoked handler even when it rejects the event locally. Global rejection cannot be recovered here.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `handler` | Synchronous function | — | Underlying request handler. |
| `options?` | Plain object or nullish | No local rules | Optional `level`, `filter`, and `formatter`; captured at creation. |
| `options.level?` | `LevelInput` | No threshold | Local minimum; OFF disables this destination. |
| `options.filter?` | Synchronous function or nullish | None | Predicate after local severity. |
| `options.formatter?` | Synchronous function or nullish | None | Request-to-message formatter after local filter. |

**Returns:** `Function` — `(request) => void` — A synchronous handler that forwards accepted requests to the supplied callback.

**Errors:** `TypeError` — The handler or options are invalid; when the returned function runs, thenable callback results also throw. `Error` — Propagates option-accessor errors and, when invoked, callback exceptions.

**Examples**

<!-- prettier-ignore -->
```javascript
const messages = [];
const wrapped = createHandler(request => messages.push(request.message), { level: "warn" });
const logger = new Logger({ handlers: [wrapped] });
logger.warn("retrying");       // => true
messages[0];                   // => "retrying"
logger.info("details");        // => true; the wrapper ran, but did not forward the event
messages.length;               // => 1
```

**Notes:** Global rejection cannot be recovered locally. Local replacement changes only this destination’s message.

---

### `createMemoryHandler(options?)`

Creates a handler that retains a bounded history of log records. Register it with a logger to retain records by reference; the oldest record is replaced when capacity is reached. Capacity limits record count, not bytes. No deep copy, persistence or asynchronous work is performed.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `options?` | Plain object or nullish | Default options | Optional capacity. |
| `options.capacity?` | Integer 1..4294967295 | 100 | Maximum number of retained records, not bytes. |

**Returns:** `Function` — `(request) => void` — A synchronous handler with `getRecords()` and `clear()` methods.

**Errors:** `TypeError` — Options are not a plain object or capacity is not a number. `RangeError` — Capacity is not an integer from 1 to 4294967295. `Error` — Propagates option-accessor errors.

**Examples**

<!-- prettier-ignore -->
```javascript
const memory = createMemoryHandler({ capacity: 2 });
const logger = new Logger({ handlers: [memory] });
logger.info("started");                              // => true
logger.info("saved");                                // => true
logger.info("finished");                             // => true
memory.getRecords().map(record => record.message);   // => ["saved", "finished"]
```

**Notes:** Payload references remain shared; there is no persistence or automatic sensitive-data filtering.

---

### `memory(request)`

Stores a log record in the bounded history. Replaces the oldest record when capacity is reached. Register the function as a handler, or call it directly with a logger-created record.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `request` | `LoggingRequest` | Record to retain. |

**Returns:** `void` — No result (`undefined`); the record is retained by reference.

**Examples**

<!-- prettier-ignore -->
```javascript
const memory = createMemoryHandler();
const request = new LogRequest({ level: Level.INFO, message: "ready", params: [] });
memory(request);                     // => undefined
memory.getRecords()[0] === request;  // => true
```

---

### `memory.getRecords()`

Returns a snapshot of retained log records in insertion order. Changing the array does not change history; record payloads remain shared. Snapshots do not update after later calls, and this method works when destructured.

**Parameters**

No parameters.

**Returns:** `LoggingRequest[]` — A new mutable array of the retained record references.

**Examples**

<!-- prettier-ignore -->
```javascript
const memory = createMemoryHandler();
const logger = new Logger({ handlers: [memory] });
logger.info("ready");          // => true
const records = memory.getRecords();
records[0].message;            // => "ready"
records.length = 0;
memory.getRecords().length;    // => 1
```

---

### `memory.clear()`

Removes all records from the retained history. The handler remains registered and can retain later events. Existing snapshots are unchanged; this method works when destructured.

**Parameters**

No parameters.

**Returns:** `void` — No result (`undefined`); buffered record references are released.

**Examples**

<!-- prettier-ignore -->
```javascript
const memory = createMemoryHandler();
const logger = new Logger({ handlers: [memory] });
logger.info("ready");          // => true
const before = memory.getRecords();
memory.clear();                // => undefined
memory.getRecords().length;    // => 0
before.length;                 // => 1
logger.info("later");          // => true
memory.getRecords().length;    // => 1
```

## Levels

### `level.valueOf()`

Returns the finite numeric severity of the level. Numeric coercion uses the same value.

**Parameters**

No parameters.

**Returns:** `number` — The number stored in the level's `value` field.

**Examples**

<!-- prettier-ignore -->
```javascript
Level.INFO.valueOf();          // => 300
```

---

### `Level.get(input)`

Returns the built-in level matching a name, numeric value or built-in instance. Names must match exactly in lowercase. Decimal numeric strings are accepted; custom level instances do not match by identity.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `input` | `unknown` | Level, built-in name, finite number, or decimal numeric string. |

**Returns:** `Level | undefined` — The matching built-in level, or `undefined` when no built-in matches.

**Errors:** Unrecognised input returns `undefined`.

**Examples**

<!-- prettier-ignore -->
```javascript
Level.get("info") === Level.INFO;  // => true
```

**Notes:** Custom Level objects are not looked up by identity.

---

### `Level.above(input)`

Returns the closest built-in level strictly above the supplied severity. Accepts built-in names and instances, custom level instances, finite numbers and decimal numeric strings.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `input` | `unknown` | Level, built-in name, finite number, or decimal numeric string. |

**Returns:** `Level | undefined` — The next higher built-in level, or `undefined` for unrecognised input or the upper boundary.

**Errors:** Unrecognised input returns `undefined`.

**Examples**

<!-- prettier-ignore -->
```javascript
Level.above(350) === Level.WARN;   // => true
```

---

### `Level.below(input)`

Returns the closest built-in level strictly below the supplied severity. Accepts built-in names and instances, custom level instances, finite numbers and decimal numeric strings.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `input` | `unknown` | Level, built-in name, finite number, or decimal numeric string. |

**Returns:** `Level | undefined` — The next lower built-in level, or `undefined` for unrecognised input or the lower boundary.

**Errors:** Unrecognised input returns `undefined`.

**Examples**

<!-- prettier-ignore -->
```javascript
Level.below(350) === Level.INFO;   // => true
```

## Properties and constants

`Level.values` is a protected property holding a frozen array. The `Level.OFF` through `Level.FATAL` properties and `Logger.Level` are ordinary writable properties; use them as references rather than reassigning them. Reassignment does not rebuild the internal level lookup. Individual level objects have protected `value` and `name` fields.

### `Logger.Level`

The static constructor reference; initially identical to the root `Level` export.

---

### `level.value`

Readonly finite number for the severity. Built-in values appear below.

---

### `level.name`

Readonly optional string, null, or undefined display name.

---

### `Level.values`

Readonly, frozen Level[] ordered from OFF to FATAL. This is not a registry for custom levels.

---

### `request.message`

Readonly, enumerable own message value; `undefined` when omitted from constructor input. Object values remain mutable.

---

### `request.level`

Readonly, enumerable own Level, null, or undefined; logger-created records always hold a Level.

---

### `request.params`

Readonly, enumerable own parameter value; logger-created records always hold an array. The array contents remain mutable.

---

### `request.timeStamp`

Readonly, enumerable own epoch-millisecond number or null; logger-created records always use a number.

---

### `request.loggerName`

Optional readonly, enumerable own string captured at event creation.

---

### `request.context`

Optional readonly, enumerable own shallow-frozen object; nested values remain shared.

---

### `Level.OFF`

Built-in Level with protected instance fields, numeric value `0` and name `"off"`. OFF disables dispatch.

---

### `Level.ALL`

Built-in Level with protected instance fields, numeric value `1` and name `"all"`.

---

### `Level.TRACE`

Built-in Level with protected instance fields, numeric value `100` and name `"trace"`.

---

### `Level.DEBUG`

Built-in Level with protected instance fields, numeric value `200` and name `"debug"`.

---

### `Level.INFO`

Built-in Level with protected instance fields, numeric value `300` and name `"info"`.

---

### `Level.WARN`

Built-in Level with protected instance fields, numeric value `400` and name `"warn"`.

---

### `Level.ERROR`

Built-in Level with protected instance fields, numeric value `500` and name `"error"`.

---

### `Level.FATAL`

Built-in Level with protected instance fields, numeric value `600` and name `"fatal"`.

Built-in console routing follows each level's name. Unknown custom names and unavailable console methods fall back to `console.log`; `FATAL` uses `console.error`. Methods are looked up at call time with the console as receiver. If no callable output method exists, console output is a no-op.

## Behaviour

### Default logger

The default logger is created lazily and has one console handler. Ordinary new logger instances start without handlers.

<!-- prettier-ignore-start -->

<!-- example:default-logger -->
```javascript
const { Logger, Level } = require("go-logs");

Logger.setLevel(Level.INFO);
Logger.debug("hidden");                // => false; below the threshold
Logger.info("hello", { userId: 42 });  // => true; console.info receives both values
Logger.warn("check configuration");    // => true; console.warn
```

<!-- prettier-ignore-end -->

The top-level logging functions use the same default logger and work when destructured:

<!-- prettier-ignore-start -->

<!-- example:top-level -->
```javascript
const { info, debug, warn, error, fatal, trace, log, Level } = require("go-logs");

info("hello");
debug("debug details", 42);
warn("warning");
error(new Error("example error"));
fatal("fatal condition");      // => true; console.error, no process termination
trace("trace details");        // => true; console.trace
log(Level.INFO, "explicit severity");
```

<!-- prettier-ignore-end -->

### Custom logger, filters, and handlers

<!-- prettier-ignore-start -->

<!-- example:custom-logger -->
```javascript
const { Logger, Level } = require("go-logs");

const logger = new Logger({ name: "application", level: Level.INFO });

logger.addFilter(request => typeof request.message === "string");
logger.addHandler(request => {
  console.log(request.level.name, request.message, ...request.params);
});

logger.debug("hidden");        // => false; severity rejected
logger.info(123);              // => false; filter rejected
logger.info("hello", 42);      // => true; prints "info", "hello", 42
```

<!-- prettier-ignore-end -->

All callbacks receive exactly one request. Regular callback functions have `this` bound to their logger; arrow functions retain their normal lexical `this` behaviour.

### Message formatting

A formatter receives the unformatted request and returns a replacement **message**. The level, timestamp, and original parameters are preserved. Own string and symbol annotations retain their property descriptors, including nonenumerable properties; annotation getters are copied without being invoked. Annotation values remain shared. An object returned by a formatter is an object message, not a special replacement-record envelope.

<!-- prettier-ignore-start -->

<!-- example:formatter -->
```javascript
const { Logger } = require("go-logs");

const logger = new Logger({ name: "checkout" });
logger.setFormatter(function (request) {
  return `[${this.getName()}] ${request.level.name}: ${String(request.message)}`;
});
logger.addHandler(request => console.log(request.message, ...request.params));

logger.warn("retrying", { attempt: 2 });   // => true
// The handler prints the formatted message followed by the original parameters.

logger.setFormatter(null);                 // remove the formatter
```

<!-- prettier-ignore-end -->

Filters see the original request. If formatting changes the message, handlers see a separate request with the same timestamp and parameter array. An identity formatter reuses the original request, including for `NaN`; changing `0` to `-0` is treated as a real change.

If the formatter embeds all parameters into its message, choose a handler that outputs only `request.message` to avoid printing those parameters twice. Formatting does not silently discard parameters.

### Avoiding expensive payload construction

<!-- example:is-enabled -->

```javascript
const { Logger, Level, isEnabled, debug } = require('go-logs');

const logger = new Logger({ level: Level.WARN });
if (logger.isEnabled(Level.DEBUG)) {
  logger.debug({ diagnostic: 'only construct expensive data inside this block' });
}

Logger.setLevel(Level.WARN);
if (isEnabled(Level.DEBUG)) {
  debug({ diagnostic: 'also skipped for the default logger' });
}
```

`isEnabled(level)` checks **only severity**. It does not call filters, formatters, or handlers and does not guarantee delivery. It can return `true` for a logger with no handlers. Function-valued messages are logged as data; the logger never invokes them as implicit lazy factories.

### Lazy logging

Use `logLazy(level, factory)` for one entry whose message or parameters are
expensive to construct. Keep `isEnabled()` for several entries sharing diagnostic
preparation. Cheap messages and already-available values should use ordinary
logging methods.

<!-- prettier-ignore-start -->

<!-- example:lazy -->
```javascript
const { Logger, consoleHandler } = require("go-logs");

const logger = new Logger({ level: "info", handlers: [consoleHandler] });
const order = { prices: [12, 30] };
let calculations = 0;
function calculatePricingBreakdown(order) {
  calculations++;
  return { total: order.prices.reduce((sum, price) => sum + price, 0) };
}
const factory = () => ({
  message: "Order pricing breakdown",
  params: [calculatePricingBreakdown(order)]
});

logger.logLazy("debug", factory);  // => false; factory is not evaluated
logger.setLevel("debug");
logger.logLazy("debug", factory);  // => true; calculates and logs once
calculations;                      // => 1
```

<!-- prettier-ignore-end -->

The same operation is available as `Logger.logLazy()` and the package-level
`logLazy` export. A factory receives no arguments and has the logger as `this`.
It must return a plain object with its **own `message` property** (even for an
undefined message) and optional `params` array. The array is retained by reference;
an omitted/undefined array creates a fresh empty array. Null/non-array parameters
are errors. Other result properties do not replace severity, timestamp, or context.

A non-function factory throws even when logging is disabled. A valid factory is
not invoked for a disabled/invalid severity or a completely empty pipeline.
Otherwise it executes **synchronously, at most once**, before content filters.
A filter can still reject the constructed entry. Configured filters or a formatter
continue to run even when there are no handlers; the call then returns false.
Configuration and logger metadata are captured before factory execution, so
reentrant calls see changes while the outer event keeps its original snapshot.
The timestamp is sampled when constructing the record, after the factory returns.
`logLazy()` is a separate entry point sharing the base pipeline, not a call to a
possibly overridden `log()`. Subclasses changing emission behaviour must override
both entry points; configured filters/formatters/handlers apply to both.

Factory/getter exceptions propagate, and Promise/thenable factory results are
rejected under the synchronous callback policy. This is not deferred background
work. Function-valued ordinary messages remain data, not implicit factories.

### Reusing console output

<!-- example:console-handler -->

```javascript
const { Logger, consoleHandler } = require('go-logs');

const logger = new Logger({
  name: 'checkout',
  level: 'warn',
  handlers: [consoleHandler]
});
logger.warn('Payment retry required', { orderId: 'ORD-1042' });
```

`consoleHandler` is the same function used by the default logger. Independent
loggers do not acquire console output automatically. The handler forwards the
message and parameters without adding name/context prefixes; use a formatter or
another handler to display metadata. No factory or per-console configuration is
required.

### Binding context to related messages

<!-- example:context -->

```javascript
const { Logger } = require('go-logs');

const logger = new Logger({
  name: 'checkout',
  context: { application: 'storefront' },
  handlers: [
    (request) => {
      console.log(request.loggerName, request.context.requestId, request.message);
    }
  ]
});
const orderLogger = logger.withContext({
  requestId: 'REQ-218',
  orderId: 'ORD-1042'
});

orderLogger.info('Validation completed');
orderLogger.info('Payment authorised');
orderLogger.info('Order confirmed');
```

`withContext(context)` returns a **new base `Logger` with independently copied
configuration**, not a live child or necessarily the same subclass. Changes to
the original logger's name, level, filters, handlers or formatter do not propagate.
Callback functions and their captured state remain shared. The existing copy
constructor also preserves context. There is no `clone()` method or mutable global
request-context facility.

A context must be a plain object. Its own enumerable string and symbol keys are
shallow-merged; supplied values override existing keys, including explicit
undefined values. Metadata keys stay inside `request.context`, so names such as
`level` cannot overwrite event severity. Own `__proto__` keys are safe data keys.
Getters are read once when binding. The resulting container is copied and
shallow-frozen, then reused across that logger's records; nested application
objects are still shared. There is no deep clone or deep freeze.

Named loggers capture `request.loggerName` at event creation. Explicitly bound
contexts (including `{}`) appear as `request.context`. Unnamed/unbound loggers keep
the original four-field record shape; both metadata fields are optional.
Formatters and handlers can use these fields, but the console handler deliberately
does not serialise them automatically. Avoid placing secrets in diagnostic context.

### Per-destination filtering and formatting

<!-- prettier-ignore-start -->

<!-- example:local-handler -->
```javascript
const { Logger, consoleHandler, createHandler, createMemoryHandler } = require("go-logs");

const errors = createMemoryHandler({ capacity: 20 });
const logger = new Logger({
  level: "debug",
  handlers: [
    createHandler(consoleHandler, {
      level: "warn",
      formatter: request => `[${request.level.name}] ${String(request.message)}`
    }),
    createHandler(errors, { level: "error" })
  ]
});

logger.info("hidden from both destinations");
logger.warn("Retrying payment");
logger.error("Payment failed");
console.log(errors.getRecords().map(request => request.message));  // => ["Payment failed"]
// Console formatting did not change the stored message.
```

<!-- prettier-ignore-end -->

`createHandler(handler, options?)` returns an ordinary handler. Options:

<!-- prettier-ignore -->
| Option | Behaviour |
| --- | --- |
| `level` | Optional minimum severity, resolved at creation; omitted means no local threshold. `OFF` disables this destination. |
| `filter` | Optional synchronous request predicate, applied after local severity. Nullish means none. |
| `formatter` | Optional synchronous request-to-message formatter, applied after the local filter. Nullish means none. |

Order: global severity → global filters → global formatter → each destination's
severity → local filter → local formatter → underlying handler. A destination
cannot recover an entry rejected globally. Config options are snapshotted when
the wrapper is created; changing the options object later has no effect.

Local message replacement uses a separate record, preserving severity, timestamp,
parameter references, bound metadata and own annotation descriptors. Other destinations still receive the
original record; identity formatting reuses it. This is **not deep isolation**:
mutating shared parameters or nested payloads remains observable. Callbacks keep
the logger receiver, are synchronous, and propagate errors. Handler return values
are ignored and their thenable check runs once. A wrapper that rejects an entry is
still an invoked registered handler, so `log()` may return true without output.

### Bounded diagnostic history

<!-- prettier-ignore-start -->

<!-- example:memory -->
```javascript
const { Logger, createMemoryHandler } = require("go-logs");

const history = createMemoryHandler({ capacity: 3 });
const logger = new Logger({ handlers: [history] });
for (const message of ["started", "validated", "saved", "finished"]) {
  logger.info(message);
}
console.log(history.getRecords().map(request => request.message));   // => ["validated", "saved", "finished"]
history.clear();
```

<!-- prettier-ignore-end -->

The returned function is directly usable as a handler. `getRecords()` returns a
new array in insertion order (not sorted by timestamp); `clear()` releases the
buffer's record references without unregistering the handler. Both methods also
work when destructured. Previously returned arrays remain unchanged.

Capacity defaults to **100** and must be a numeric integer from 1 to 4294967295.
Storage grows on demand and overwrites the oldest record when full. This bounds
**record count, not bytes**: records retain their original message/parameter/context
references, and large application objects can keep substantial memory alive.
Snapshots are shallow, so later payload mutation is visible. There is no automatic
persistence, network upload, sensitive-data filtering, or byte-size accounting.
Use an appropriate capacity and clear history when its diagnostic scope ends.

### Custom levels and navigation

<!-- prettier-ignore-start -->

<!-- example:levels -->
```javascript
const { Logger, Level } = require("go-logs");

const NOTICE = Level(350, "notice");
const logger = new Logger({ level: NOTICE, handlers: [request => console.log(request.message)] });
logger.info("hidden");
logger.log(NOTICE, "a notice");

Level.get("info");             // => Level.INFO
Level.get("300");              // => Level.INFO; decimal numeric strings are normalised
Level.get("unknown");          // => undefined
Level.get(NOTICE);             // => undefined; get searches only built-in levels
Level.above(NOTICE);           // => Level.WARN
Level.below(NOTICE);           // => Level.INFO
Level.above("unknown");        // => undefined
Level.below(Level.OFF);        // => undefined
Level("unknown");              // => throws TypeError
```

<!-- prettier-ignore-end -->

Known names are exact, lowercase names. Decimal numeric strings may include surrounding whitespace, a sign, a decimal point, or scientific notation. Empty strings, hexadecimal strings, booleans, arbitrary objects, `NaN`, and infinities are not severities. Custom finite numeric levels retain their numeric ordering; `0` always means OFF. ALL is the built-in threshold `1`, so custom severities below `1` require a lower nonzero threshold.

The built-in `Level.values` enumeration is readonly and is not a custom-level registry. Pass custom levels directly to loggers instead of appending them to that array.

### Adding, removing, and copying configuration

<!-- prettier-ignore-start -->

<!-- example:configuration -->
```javascript
const { Logger, Level } = require("go-logs");

const logger = new Logger();
const filter = request => typeof request.message === "string";
const handler = request => console.log(request.message);

logger.setName("original").addFilter(filter).addHandler(handler);
const filters = logger.getAllFilters();    // defensive copy
const handlers = logger.getAllHandlers();  // defensive copy
const formatter = logger.getFormatter();   // => null
const name = logger.getName();             // => "original"
const level = logger.getLevel();           // => Level.ALL

const copy = new Logger(logger);           // independent configuration arrays
const same = Logger(logger);               // original instance
copy.setName("copy").setLevel("warn");

logger.removeFilter(filter).removeHandler(handler);
logger.clearFilters().clearHandlers();
Logger.getDefault();                       // same lazy singleton on every call
```

<!-- prettier-ignore-end -->

Registering the same callback twice invokes it twice. Removing a callback removes only its first registration; removing an absent callback is a no-op. Getters and constructor input arrays cannot be used to mutate internal registrations. A copy retains callback references, not deep copies of closures or application data.

### Stable callback dispatch

<!-- prettier-ignore-start -->

<!-- example:self-removal -->
```javascript
const { Logger } = require("go-logs");

const logger = new Logger();
function once(request) {
  logger.removeHandler(once);
  console.log("once:", request.message);
}
logger.addHandler(once);
logger.addHandler(request => console.log("always:", request.message));

logger.info("first");          // => true; both handlers run
logger.info("second");         // => true; only the second handler runs
```

<!-- prettier-ignore-end -->

Each log call captures its filters, formatter, and handlers before running callbacks. Additions, removals, clearing, or formatter replacement affect subsequent calls—not the current event. A reentrant call is a new call and sees the updated configuration; the outer call keeps its original registrations. Unguarded recursive logging from callbacks is the caller's responsibility.

### LogRequest

<!-- prettier-ignore-start -->

<!-- example:request -->
```javascript
const { LogRequest, Level } = require("go-logs");

const request = new LogRequest({
  message: "hello",
  level: "info",
  params: [42],
  timeStamp: "2026-09-18T00:00:00.000Z"
});

request.level === Level.INFO;          // => true
LogRequest(request) === request;       // => true; callable conversion
new LogRequest(request) === request;   // => false; copy construction
```

<!-- prettier-ignore-end -->

The four core own fields are enumerable, nonwritable, and nonconfigurable.
Optional `loggerName` and `context` fields have the same descriptors when present.
Direct construction accepts `loggerName` (string-converted unless nullish) and a
plain-object `context` (copied and shallow-frozen unless nullish). Nullish metadata
is omitted. These field names are reserved; do not use them for unrelated annotations. This is **shallow field protection**, not deep immutability. Object messages and parameter values are neither cloned nor deep-frozen. A callback that mutates the parameter array changes what later callbacks observe.

Logger-created records always contain a resolved `Level`, an array of parameters (possibly empty), and a numeric timestamp. Directly constructed requests may omit `message`, `level`, or `params`; a direct `params` value is preserved even when it is not an array. An explicit null level remains null. Timestamp input can be a finite number, valid `Date`, valid date string, or null; omitted timestamps use `Date.now()`. Invalid dates and nonfinite numbers throw `RangeError`; unsupported timestamp types throw `TypeError`.

### Configuration contracts

`new Logger(options?)` creates a logger. Options are a plain object containing optional `name`, `level`, `filters`, `handlers`, `formatter`, and `context`; nullish constructor arguments use defaults. Null-prototype and cross-realm plain objects are supported. Callback collections must be arrays of functions (nullish means empty); unsupported collections and invalid members throw `TypeError`. An omitted or undefined constructor level defaults to ALL; an explicitly invalid level, including null, throws. Calling `setLevel()` without a valid argument also throws.

Every instance method below has a same-named static delegate on `Logger`. Static delegates act on `Logger.getDefault()` and are safe to destructure. Mutating static calls return the default **instance**, not the constructor. Instance methods require their owning receiver. `Logger.withContext()` returns a new contextual logger, not the singleton.

`Logger.getDefault()` returns the lazy singleton. It installs its console handler once. Clearing the default logger's handlers is respected and does not silently reinstall output. `Logger.Level` is the same exported `Level` constructor.

### Console routing

<!-- prettier-ignore -->
| Built-in | Value | Name | Default console method |
| --- | ---: | --- | --- |
| `Level.OFF` | 0 | `off` | No dispatch. |
| `Level.ALL` | 1 | `all` | `log` |
| `Level.TRACE` | 100 | `trace` | `trace` |
| `Level.DEBUG` | 200 | `debug` | `debug` |
| `Level.INFO` | 300 | `info` | `info` |
| `Level.WARN` | 400 | `warn` | `warn` |
| `Level.ERROR` | 500 | `error` | `error` |
| `Level.FATAL` | 600 | `fatal` | `error` |

Console routing uses the level's name, including named custom levels. Unknown custom names fall back to `console.log`; a missing/noncallable target method also falls back to `console.log`. Methods are looked up at call time and invoked with the selected console as receiver, including when a method accessor replaces the global console. A console supplied after import is used on subsequent calls.

An absent or null console, or the absence of a callable output method, makes the handler a no-op. The global console is checked for availability and then captured; a nullish captured value also disables output. Method lookup and invocation use that captured object. Without output, it does not inspect the message or parameter values. A logging call can still return `true` because the handler ran. Exceptions from console accessors or methods propagate unchanged and stop later handlers. See [Runtime support](../README.md#runtime-support) for the native dependency inventory and optional UMD globals.

### Record fields

These readonly, enumerable fields describe one event. Optional metadata fields appear only when supplied. Direct constructor inputs and logger-created records have the distinctions described in [LogRequest](#logrequest).

### Memory handler contracts

The function returned by `createMemoryHandler(options?)` is an ordinary synchronous handler. Capacity defaults to 100 records and must be an integer from 1 to 4294967295.

Both attached methods are safe to destructure. Capacity limits records, not the bytes held by their payloads.

### Return values and errors

A logging call returns `true` when at least one captured handler is invoked and synchronous dispatch completes. It returns `false` when severity or a filter rejects the request, or no handlers were captured. It does not promise that an external sink persisted anything. A handler's return value does not veto delivery.

Invalid per-message levels and normal filter rejection return false. Invalid logger configuration throws `TypeError`. Exceptions from invoked callbacks propagate unchanged and stop later callbacks. A handler failure can occur after an earlier handler has already run; there is no transactional rollback.

Callbacks must be synchronous. Promise/thenable results from lazy factories, filters, formatters, or handlers throw `TypeError`; the returned result is observed to prevent an additional unhandled rejection. This includes browser host objects such as `document.all` with a callable `then` member, despite their legacy `typeof` result. Ordinary nonthenable host values retain their identity and filter truthiness. Primitive results do not trigger prototype `then` lookups. Fulfillment payloads are discarded without inspecting nested thenables. Its asynchronous result is not awaited or used, asynchronous side effects are not cancelled, and independent promises created by user callbacks remain their responsibility. There is no asynchronous delivery queue, retry or flush API. The optional memory handler retains already-delivered records; it is not a delivery buffer. TypeScript catches common signature mistakes but does not prove that every callback is synchronous.

For compatibility, a logger without handlers still runs its filters and formatter after severity acceptance, then returns false. A severity-rejected call runs no callbacks.

## TypeScript

Declarations are included for the root package, three main source modules, and console, wrapper, and memory-handler source entry points. `LoggingRequest` describes stronger guarantees for logger-created records; manually constructed `LogRequest` fields may be omitted. Complete inferred constructor inputs also preserve those guarantees for handlers, while partial, nullable, widened or explicitly generic inputs retain conservative field types. Inferred request-input unions preserve each branch's message and parameter types, including differently shaped object messages. No TypeScript runtime dependency is required. Callback types catch common signature mistakes but cannot prove synchronous execution.

`createHandler` preserves the receiver requirements of its handler, filter and formatter. A wrapper around predeclared receiver-free or bound callbacks can be called directly, including `createHandler(createMemoryHandler())`. Receiver-dependent wrappers must be called with an appropriate receiver; optional or union-valued callbacks retain any possible requirement. `LogHandler<Receiver>`, `LogFilter<Receiver>`, `LogFormatter<Receiver>` and `HandlerOptions<Receiver>` support explicit custom receivers and default to `Logger`.

Inline callbacks retain the contextual `Logger` receiver used by existing logging examples, even when their bodies do not use `this`. For a directly called wrapper, use predeclared receiver-free callbacks or annotate inline callbacks with `this: void`. An explicit `this: undefined` remains distinct: use `.call(undefined, request)`. Widening a callback or its options to a logger-dependent type intentionally loses receiver-free precision; the declarations cannot recover requirements erased by a caller's annotation.

When mapping input data, use `inputs.map(data => LogRequest(data))` to preserve payload inference. Passing the callable/constructable `LogRequest` directly to `map` produces `LogRequest<unknown, unknown>[]`; TypeScript does not contextually infer the hybrid factory and constructor. Both forms validate the request input fields.

```typescript
import { LogRequest } from 'go-logs';
const records = [{ message: 'ready', params: [1] }].map((data) => LogRequest(data));
const message: string | undefined = records[0]?.message;
const params: number[] | undefined = records[0]?.params;
```

Focused source entries use CommonJS `export =` declarations for their constructor or handler. In native ESM, use a default import and destructure attached static properties. Synthetic named imports of those properties are unsupported even if TypeScript accepts them. Root default and named imports remain supported; see the [runtime import examples](../README.md#es-modules).

```typescript
import Logger from 'go-logs/src/Logger.js';
const { Level, info } = Logger;
Logger.setLevel(Level.INFO);
info('ready');
```

## Performance

Severity checks avoid allocating custom Level objects for rejected calls. Empty pipelines return before allocating a record or sampling the clock, while configured filters and formatters still run without handlers. Registration arrays use copy-on-write snapshots so reentrant logging observes a consistent pipeline.

Name/context metadata adds record fields; context containers are copied and frozen when bound. Local formatting allocates a replacement record only when the message changes. Memory insertion is constant-time; snapshots copy retained references in insertion order. Capacity bounds records, not bytes held by their payloads. Already ordered histories use native array copying; wrapped histories copy two spans.

Repeatable synthetic benchmarks cover core logging, lazy factories, context, local handlers and memory snapshots. Run them separately from tests and coverage, and write results outside the checkout:

```sh
npm run benchmark
npm run benchmark -- --baseline /path/to/previous/go-logs --output /path/to/temporary/results.json
npm run benchmark:api
```

See the [benchmark guide](https://github.com/koyote130708/go-logs/blob/master/benchmarks/README.md) for comparison settings and limitations. Measurements exclude real console, file and network I/O and are not application-throughput guarantees. Use matching source or bundle entry points for comparisons.

Keep configuration changes outside hot loops, reuse explicit custom Level objects when practical, and use `isEnabled(level)` or `logLazy(level, factory)` for expensive payloads. Lazy logging is not promised to outperform an explicit guard. Neither `isEnabled()` nor a logger with no handlers guarantees delivery.
