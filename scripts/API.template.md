# Go Logs API

[← Back to README](../README.md)

Full API documentation for [{{NAME}} {{VERSION}}](../CHANGELOG.md).

[Runtime support](../README.md#runtime-support)

Full signatures, parameters, return values, errors, examples and behavioural contracts. See the [README](../README.md) for installation, usage and development.

This reference covers **{{DOCS_TOTAL}} public API items**, including enumerable root exports, [`Logger`](#loggeroptions) instance methods, [`LogLevel`](#levelvalue-name) navigation and constants, [`LogRequest`](#logrequestdata) fields, memory-handler methods, and async-delivery methods. Related aliases share a detailed entry and have separate linked summary rows. The default ES module import exposes the same root API.

`?` marks an optional argument; **—** means no explicit default. Parameters describe accepted JavaScript values, while [TypeScript](#typescript) describes declaration guarantees. `// =>` denotes a result or exception. API examples assume the named exports have been imported from `go-logs`, unless an import is shown.

## Contents

{{TOC}}

## API summary

**Constructors**

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`Logger(options?)`](#loggeroptions) | Creates a synchronous logger with configurable severity, transformers, filters, message formatting and handlers. An existing instance is reused. | **`Logger`**<br><br>The supplied logger unchanged, or a new logger built from the options. |
| [`new Logger(options?)`](#loggeroptions) | Creates a synchronous logger with configurable severity, transformers, filters, message formatting and handlers. Copies configuration when given an existing logger. | **`Logger`**<br><br>A new logger; when copying a logger, its configuration arrays are copied independently. |
| [`LogLevel(value, name?)`](#levelvalue-name) | Creates a severity value with a finite numeric level and an optional name. An existing instance is reused. | **`LogLevel`**<br><br>The supplied [`LogLevel`](#levelvalue-name) unchanged, or a new level with read-only [`value`](#levelvalue) and [`name`](#levelname) fields. |
| [`new LogLevel(value, name?)`](#levelvalue-name) | Creates a severity value with a finite numeric level and an optional name. Requires a number or decimal numeric string. | **`LogLevel`**<br><br>A new level with read-only fields storing the finite numeric severity and optional name. |
| [`LogRequest(data?)`](#logrequestdata) | Creates a log record with read-only fields while retaining payload references. An existing instance is reused. | **`LogRequest`**<br><br>The supplied request unchanged, or a new shallow record built from the input. |
| [`new LogRequest(data?)`](#logrequestdata) | Creates a log record with read-only fields while retaining payload references. Always creates a fresh record. | **`LogRequest`**<br><br>A new shallow record; copying retains payload references. |

**Logger instance methods**

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`getName()`](#loggergetname) | Returns the optional logger name. | **`string \| null`**<br><br>The logger name, or `null` when no name is set. |
| [`setName(name?)`](#loggersetnamename) | Sets or clears the logger name. | **`this`**<br><br>The same logger instance, for chaining. |
| [`getLevel()`](#loggergetlevel) | Returns the minimum severity accepted by the logger. | **`LogLevel`**<br><br>The resolved threshold as a [`LogLevel`](#levelvalue-name) instance. |
| [`setLevel(level)`](#loggersetlevellevel) | Sets the minimum severity accepted by the logger. | **`this`**<br><br>The same logger instance, for chaining. |
| [`isLevelEnabled(level)`](#loggerislevelenabledlevel) | Determines whether a severity meets the logger's current threshold. Evaluates severity only. | **`boolean`**<br><br>`true` if a valid, non-[`OFF`](#leveloff) severity meets an enabled threshold; otherwise `false`. |
| [`getAllTransformers()`](#loggergetalltransformers) | Returns a snapshot of the registered transformers in order. | **[`LogTransformer[]`](#record-transformations-and-output-consumption)**<br><br>A new mutable array containing the registered transformer functions. |
| [`addTransformer(transformer)`](#loggeraddtransformertransformer) | Adds a synchronous transformer after the existing registrations. | **`this`**<br><br>The same logger instance, for chaining. |
| [`removeTransformer(transformer?)`](#loggerremovetransformertransformer) | Removes the first registration matching the supplied transformer. | **`this`**<br><br>The same logger instance, for chaining. |
| [`clearTransformers()`](#loggercleartransformers) | Removes all transformer registrations for subsequent calls. | **`this`**<br><br>The same logger instance, for chaining. |
| [`getAllFilters()`](#loggergetallfilters) | Returns a snapshot of the registered filters in order. | **[`LogFilter[]`](#typescript)**<br><br>A new mutable array containing the registered filter functions. |
| [`addFilter(filter)`](#loggeraddfilterfilter) | Adds a synchronous filter after the existing registrations. | **`this`**<br><br>The same logger instance, for chaining. |
| [`removeFilter(filter?)`](#loggerremovefilterfilter) | Removes the first registration matching the supplied filter. | **`this`**<br><br>The same logger instance, for chaining. |
| [`clearFilters()`](#loggerclearfilters) | Removes all filter registrations for subsequent calls. | **`this`**<br><br>The same logger instance, for chaining. |
| [`getFormatter()`](#loggergetformatter) | Returns the current message formatter. | **`Function \| null`** — `(request) => unknown`<br><br>The current formatter, or `null` when none is configured. |
| [`setFormatter(formatter?)`](#loggersetformatterformatter) | Sets or removes the message formatter. | **`this`**<br><br>The same logger instance, for chaining. |
| [`getAllHandlers()`](#loggergetallhandlers) | Returns a snapshot of the registered handlers in order. | **[`LogHandler[]`](#typescript)**<br><br>A new mutable array containing the registered handler functions. |
| [`addHandler(handler)`](#loggeraddhandlerhandler) | Adds a synchronous handler after the existing registrations. | **`this`**<br><br>The same logger instance, for chaining. |
| [`removeHandler(handler?)`](#loggerremovehandlerhandler) | Removes the first registration matching the supplied handler. | **`this`**<br><br>The same logger instance, for chaining. |
| [`clearHandlers()`](#loggerclearhandlers) | Removes all handler registrations for subsequent calls. | **`this`**<br><br>The same logger instance, for chaining. |
| [`withContext(context)`](#loggerwithcontextcontext) | Creates an independently configurable logger with merged context. | **`Logger`**<br><br>A new base [`Logger`](#loggeroptions) with copied configuration arrays and merged, shallow-frozen context. |
| [`log(level, message?, ...params)`](#loggerloglevel-message-params) | Logs a message synchronously through the configured transformers, filters, message formatter and handlers. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`logLazy(level, factory)`](#loggerloglazylevel-factory) | Logs a message synchronously, creating its payload only after the initial logging checks pass. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`trace(message?, ...params)`](#loggertracemessage-params) | Logs a message synchronously at [`LogLevel.TRACE`](#leveltrace) severity. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`debug(message?, ...params)`](#loggerdebugmessage-params) | Logs a message synchronously at [`LogLevel.DEBUG`](#leveldebug) severity. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`info(message?, ...params)`](#loggerinfomessage-params) | Logs a message synchronously at [`LogLevel.INFO`](#levelinfo) severity. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`warn(message?, ...params)`](#loggerwarnmessage-params) | Logs a message synchronously at [`LogLevel.WARN`](#levelwarn) severity. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`error(message?, ...params)`](#loggererrormessage-params) | Logs a message synchronously at [`LogLevel.ERROR`](#levelerror) severity. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`fatal(message?, ...params)`](#loggerfatalmessage-params) | Logs a message synchronously at [`LogLevel.FATAL`](#levelfatal) severity. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |

Call on a [`Logger`](#loggeroptions) instance, for example `logger.getName()`. Instance methods require their owning receiver.

**Package values**

<!-- prettier-ignore -->
| API | Description |
| --- | --- |
| [`defaultLogger`](#defaultlogger) | The shared default [`Logger`](#loggeroptions) instance used by named logging functions. Initialized when the root or instance entry is loaded. |

**Package functions**

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`consoleHandler(request)`](#consolehandlerrequest) | Writes the message and parameters to the console method for the request's level. | **`void`**<br><br>No result (`undefined`); the console method's return value is ignored. |
| [`createHandler(handler, options?)`](#createhandlerhandler-options) | Creates a handler that applies destination-local severity, filtering and message formatting. | **`Function`** — `(request) => void`<br><br>A synchronous handler that forwards accepted requests to the supplied callback. |
| [`createOutputHandler(formatter, options)`](#createoutputhandlerformatter-options) | Creates a handler with local record transformations, filtering, output formatting and consumption. | **`Function`** — `(request) => void`<br><br>A synchronous record handler. |
| [`createAsyncDelivery(send, options?)`](#createasyncdeliverysend-options) | Creates an optional bounded FIFO adapter for asynchronous output delivery. | **`AsyncDelivery<Output>`**<br><br>Detached consume, drain and close methods. |
| [`createMemoryHandler(options?)`](#creatememoryhandleroptions) | Creates a handler that retains a bounded history of log records. | **`Function`** — `(request) => void`<br><br>A synchronous handler with [`getRecords()`](#memorygetrecords) and [`clear()`](#memoryclear) methods. |
| [`isLevelEnabled(level)`](#loggerislevelenabledlevel) | Determines whether a severity meets the logger's current threshold. Uses the default logger. Evaluates severity only. | **`boolean`**<br><br>`true` if a valid, non-[`OFF`](#leveloff) severity meets an enabled threshold; otherwise `false`. |
| [`log(level, message?, ...params)`](#loggerloglevel-message-params) | Logs a message synchronously through the configured transformers, filters, message formatter and handlers. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`logLazy(level, factory)`](#loggerloglazylevel-factory) | Logs a message synchronously, creating its payload only after the initial logging checks pass. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`trace(message?, ...params)`](#loggertracemessage-params) | Logs a message synchronously at [`LogLevel.TRACE`](#leveltrace) severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`debug(message?, ...params)`](#loggerdebugmessage-params) | Logs a message synchronously at [`LogLevel.DEBUG`](#leveldebug) severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`info(message?, ...params)`](#loggerinfomessage-params) | Logs a message synchronously at [`LogLevel.INFO`](#levelinfo) severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`warn(message?, ...params)`](#loggerwarnmessage-params) | Logs a message synchronously at [`LogLevel.WARN`](#levelwarn) severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`error(message?, ...params)`](#loggererrormessage-params) | Logs a message synchronously at [`LogLevel.ERROR`](#levelerror) severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |
| [`fatal(message?, ...params)`](#loggerfatalmessage-params) | Logs a message synchronously at [`LogLevel.FATAL`](#levelfatal) severity. Uses the default logger. | **`boolean`**<br><br>`true` if at least one registered handler is invoked and dispatch completes; otherwise `false`. |

Import these functions from `go-logs`. The logging functions use the [default logger](#loggergetdefault); handler factories configure independent destinations.

**LogLevel static members**

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`values`](#levelvalues) | Readonly, frozen array of [`LogLevel`](#levelvalue-name) values ordered from [`OFF`](#leveloff) to [`FATAL`](#levelfatal). Value: `readonly LogLevel[]`. | — |
| [`OFF`](#leveloff) | Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `0` and name `"off"`. Value: [`LogLevel`](#levelvalue-name). | — |
| [`ALL`](#levelall) | Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `1` and name `"all"`. Value: [`LogLevel`](#levelvalue-name). | — |
| [`TRACE`](#leveltrace) | Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `100` and name `"trace"`. Value: [`LogLevel`](#levelvalue-name). | — |
| [`DEBUG`](#leveldebug) | Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `200` and name `"debug"`. Value: [`LogLevel`](#levelvalue-name). | — |
| [`INFO`](#levelinfo) | Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `300` and name `"info"`. Value: [`LogLevel`](#levelvalue-name). | — |
| [`WARN`](#levelwarn) | Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `400` and name `"warn"`. Value: [`LogLevel`](#levelvalue-name). | — |
| [`ERROR`](#levelerror) | Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `500` and name `"error"`. Value: [`LogLevel`](#levelvalue-name). | — |
| [`FATAL`](#levelfatal) | Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `600` and name `"fatal"`. Value: [`LogLevel`](#levelvalue-name). | — |
| [`get(input)`](#levelgetinput) | Returns the built-in level matching a name, numeric value or built-in instance. | **`LogLevel \| undefined`**<br><br>The matching built-in level, or `undefined` when no built-in matches. |
| [`above(input)`](#levelaboveinput) | Returns the closest built-in level strictly above the supplied severity. | **`LogLevel \| undefined`**<br><br>The next higher built-in level, or `undefined` for unrecognised input or the upper boundary. |
| [`below(input)`](#levelbelowinput) | Returns the closest built-in level strictly below the supplied severity. | **`LogLevel \| undefined`**<br><br>The next lower built-in level, or `undefined` for unrecognised input or the lower boundary. |

Access through [`LogLevel`](#levelvalue-name), for example [`LogLevel.INFO`](#levelinfo) or `LogLevel.get("info")`.

**LogLevel instance members**

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`valueOf()`](#levelvalueof) | Returns the finite numeric severity of the level. | **`number`**<br><br>The number stored in the level's [`value`](#levelvalue) field. |
| [`value`](#levelvalue) | Readonly finite number for the severity. Value: `number`. | — |
| [`name`](#levelname) | Readonly optional string, null, or undefined display name. Value: `string \| null \| undefined`. | — |

Access on a [`LogLevel`](#levelvalue-name) value, for example `level.value` or `level.valueOf()`.

**LogRequest fields**

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`message`](#requestmessage) | Readonly, enumerable own message value; `undefined` when omitted from constructor input. Value: `unknown`. | — |
| [`level`](#requestlevel) | Readonly, enumerable own [`LogLevel`](#levelvalue-name), null, or undefined; logger-created records always hold a [`LogLevel`](#levelvalue-name). Value: `LogLevel \| null \| undefined`. | — |
| [`params`](#requestparams) | Readonly, enumerable own parameter value; logger-created records always hold an array. Value: `unknown`. | — |
| [`timestamp`](#requesttimestamp) | Readonly, enumerable own epoch-millisecond number or null; logger-created records always use a number. Value: `number \| null`. | — |
| [`loggerName`](#requestloggername) | Optional readonly, enumerable own string on this record. Initially copied from the logger; transformers may replace or remove it without changing logger configuration. Value: `string \| undefined`. | — |
| [`context`](#requestcontext) | Optional readonly, enumerable own shallow-frozen object; nested values remain shared. Value: `LogContext \| undefined`. | — |

Read from a [`LogRequest`](#logrequestdata), for example `request.message`. Field guarantees depend on how the record was constructed.

**Memory handler members**

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`memory(request)`](#memoryrequest) | Stores a log record in the bounded history. | **`void`**<br><br>No result (`undefined`); the record is retained by reference. |
| [`getRecords()`](#memorygetrecords) | Returns a snapshot of retained log records in insertion order. | **[`LoggingRequest[]`](#typescript)**<br><br>A new mutable array of the retained record references. |
| [`clear()`](#memoryclear) | Removes all records from the retained history. | **`void`**<br><br>No result (`undefined`); buffered record references are released. |

Use the function returned by [`createMemoryHandler()`](#creatememoryhandleroptions), for example `memory.getRecords()`. Invoke the returned handler directly; for example `memory(request)`.

**Async delivery members**

<!-- prettier-ignore -->
| API | Description | Returns |
| --- | --- | --- |
| [`consume(output)`](#deliveryconsumeoutput) | Admits an output synchronously; throws if closed or full. | **`void`**<br><br>No result (`undefined`); admission is not delivery acknowledgement. |
| [`drain()`](#deliverydrain) | Waits for the captured accepted prefix and reports cumulative results. | **`Promise<AsyncDeliveryReport>`**<br><br>Frozen counts and optional latest failure; destination failures fulfill reports. |
| [`close()`](#deliveryclose) | Stops admission immediately; waits for the final prefix. | **[`Promise<AsyncDeliveryReport>`](#deliverydrain)**<br><br>The same final report Promise on every call. |

Use the object returned by [`createAsyncDelivery()`](#createasyncdeliverysend-options), for example `delivery.consume(output)`.

## Constructors

### `Logger(options?)`

Creates a synchronous logger with configurable severity, transformers, filters, message formatting and handlers. A factory call with an existing logger reuses it. `new Logger(logger)` copies its configuration arrays independently. Other new loggers start without handlers. Logger-level record callbacks receive one request with the logger as `this`; the global message formatter replaces only the message.

**Construction:** `new Logger(options?)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `options?` | Plain object, Logger, or nullish | Defaults | Optional name, level, transformers, filters, handlers, formatter, and context. Nullish uses defaults. |
| `options.name?` | `unknown` | `null` | String-converted; nullish clears the name. |
| `options.level?` | [`LogLevel`](#levelvalue-name), finite number, or recognised string | [`LogLevel.ALL`](#levelall) | Minimum severity; explicit invalid values including null throw. |
| `options.transformers?` | Readonly [`LogTransformer[]`](#record-transformations-and-output-consumption) or nullish | Empty array | Ordered record transformations before global filters. |
| `options.filters?` | Function[] or nullish | `[]` | Ordered synchronous predicates. |
| `options.handlers?` | Function[] or nullish | `[]` | Ordered synchronous handlers. |
| `options.formatter?` | Function or nullish | `null` | Synchronous request-to-message formatter. |
| `options.context?` | Plain object or nullish | Omitted | Own enumerable string and symbol keys are copied and shallow-frozen. |

**Returns:** `Logger` — The supplied logger unchanged, or a new logger built from the options.

**Errors**

- `TypeError` — Invalid options, levels or callback collections.
- `Error` — Propagates errors from user accessors or name conversion.

**Examples**

<!-- prettier-ignore -->
```javascript
const records = [];
const logger = new Logger({ level: LogLevel.INFO, handlers: [request => records.push(request)] });
logger.info("ready");                 // => true
records[0].message;                   // => "ready"
logger.debug("details");              // => false

new Logger().info("no destination");  // => false; this logger has no handlers
```

**Notes:** Ordinary instances start without handlers; the default logger has one console handler.

---

<a name="loggerlevel"></a>

<a name="levelvalue-name"></a>

### `LogLevel(value, name?)`

Creates a severity value with a finite numeric level and an optional name. A factory call with an existing `LogLevel` reuses it. `new LogLevel(existingLevel)` is not supported. Use [`LogLevel.get()`](#levelgetinput) to resolve built-in names; this constructor accepts numbers and decimal numeric strings.

**Construction:** `new LogLevel(value, name?)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | Finite number, decimal numeric string, or existing `LogLevel` | — | Numeric severity; an existing `LogLevel` is accepted only by the factory form. Built-in names are resolved by [`LogLevel.get`](#levelgetinput), not this constructor. |
| `name?` | `string`, `null`, or `undefined` | `undefined` | Optional display name. |

**Returns:** `LogLevel` — The supplied `LogLevel` unchanged, or a new level with read-only [`value`](#levelvalue) and [`name`](#levelname) fields.

**Errors**

- `TypeError` — The numeric value is not finite or decimal, or the optional name is not a string or nullish.

**Examples**

<!-- prettier-ignore -->
```javascript
const NOTICE = LogLevel(350, "notice");
NOTICE.value;  // => 350
```

**Notes:** Custom levels retain numeric ordering. `0` always means OFF.

---

### `LogRequest(data?)`

Creates a log record with read-only fields while retaining payload references. A factory call with an existing request reuses it; `new` creates a copy. Nested values remain mutable. Direct construction allows omitted fields and arbitrary [`params`](#requestparams); logger-created records have a [`LogLevel`](#levelvalue-name), parameter array and numeric timestamp.

**Construction:** `new LogRequest(data?)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `data?` | `LogRequestData` or nullish | Empty record | Optional [`message`](#requestmessage), [`level`](#requestlevel), [`params`](#requestparams), [`timestamp`](#requesttimestamp), [`loggerName`](#requestloggername), and [`context`](#requestcontext). |
| `data.message?` | `unknown` | `undefined` | Preserved by reference. |
| `data.level?` | [`LogLevelInput`](#loggersetlevellevel) or null | `undefined` | Resolved when supplied; explicit null remains null. |
| `data.params?` | `unknown` | `undefined` | Direct construction preserves the original value. |
| `data.timestamp?` | Finite number, valid Date/string, or null | `Date.now()` | Milliseconds since epoch; null stays null. |
| `data.loggerName?` | `unknown` | Omitted | String-converted unless nullish. |
| `data.context?` | Plain object or nullish | Omitted | Copied and shallow-frozen. |

**Returns:** `LogRequest` — The supplied request unchanged, or a new shallow record built from the input.

**Errors**

- `TypeError` — The data, level, timestamp type or context is invalid.
- `RangeError` — The timestamp is non-finite or represents an invalid date.
- `Error` — Propagates errors from accessors and name conversion.

**Examples**

<!-- prettier-ignore -->
```javascript
const request = new LogRequest({ message: "hello", level: "info" });
request.level === LogLevel.INFO;  // => true
```

**Notes:** Logger-created requests have stronger level, params-array, and numeric-timestamp guarantees.

<a name="logger-configuration"></a>

<a name="logging"></a>

## Logger instance methods

Call on a [`Logger`](#loggeroptions) instance, for example `logger.getName()`. Instance methods require their owning receiver.

<a name="loggergetname"></a>

### `getName()`

Returns the optional logger name.

**Parameters**

No parameters.

**Returns:** `string | null` — The logger name, or `null` when no name is set.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ name: "checkout" });
logger.getName();        // => "checkout"
new Logger().getName();  // => null
```

---

<a name="loggersetnamename"></a>

### `setName(name?)`

Sets or clears the logger name. Nullish input clears the name; other values are string-converted.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `name?` | `unknown` | `null` | String-converted; nullish clears the name. |

**Returns:** `this` — the same logger instance, for chaining.

**Errors**

- `Error` — Propagates errors from string conversion.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger();
logger.setName("checkout").getName();  // => "checkout"
```

---

<a name="loggergetlevel"></a>

### `getLevel()`

Returns the minimum severity accepted by the logger.

**Parameters**

No parameters.

**Returns:** [`LogLevel`](#levelvalue-name) — The resolved threshold as a [`LogLevel`](#levelvalue-name) instance.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger();
logger.getLevel() === LogLevel.ALL;  // => true
```

---

<a name="loggersetlevellevel"></a>

### `setLevel(level)`

Sets the minimum severity accepted by the logger. [`LogLevel.OFF`](#leveloff) disables logging. Configuration changes affect subsequent calls.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `level` | `LogLevelInput` | Minimum severity; built-in name, [`LogLevel`](#levelvalue-name), finite number, or decimal numeric string. |

**Returns:** `this` — the same logger instance, for chaining.

**Errors**

- `TypeError` — The level cannot be resolved to a finite severity.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger();
logger.setLevel("warn").getLevel() === LogLevel.WARN;  // => true
```

---

<a name="loggerisenabledlevel"></a>
<a name="loggerislevelenabledlevel"></a>

### `isLevelEnabled(level)`

Determines whether a severity meets the logger's current threshold. This checks severity only; it does not evaluate transformers, filters, message formatting, handlers or payloads, and does not guarantee dispatch.

**Aliases:** `isLevelEnabled(level)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `level` | `unknown` | Candidate severity. |

**Returns:** `boolean` — `true` if a valid, non-[`OFF`](#leveloff) severity meets an enabled threshold; otherwise `false`.

**Errors**

- Exceptions from accessor-backed or proxy inputs propagate unchanged.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ level: LogLevel.WARN });
logger.isLevelEnabled(LogLevel.ERROR);   // => true
logger.isLevelEnabled(LogLevel.DEBUG);   // => false
logger.isLevelEnabled("unknown");        // => false
```

**Notes:** `true` does not guarantee dispatch.

---

<a name="loggergetalltransformers"></a>

### `getAllTransformers()`

Returns a snapshot of the registered transformers in order. Changing the returned array does not change registrations; callback functions remain shared.

**Parameters**

No parameters.

**Returns:** [`LogTransformer[]`](#record-transformations-and-output-consumption) — A new mutable array containing the registered transformer functions.

**Examples**

<!-- prettier-ignore -->
```javascript
const transformer = request => request;
const logger = new Logger({ transformers: [transformer] });
const transformers = logger.getAllTransformers();
transformers[0] === transformer;     // => true
transformers.length = 0;
logger.getAllTransformers().length;  // => 1
```

---

<a name="loggeraddtransformertransformer"></a>

### `addTransformer(transformer)`

Adds a synchronous transformer after the existing registrations. Duplicate registrations are allowed. The callback receives one request with the logger as `this`. Changes affect subsequent calls; callbacks already captured by an active call remain in that call.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `transformer` | Synchronous function | Returns the same record or complete replacement data; runs before filters. |

**Returns:** `this` — the same logger instance, for chaining.

**Errors**

- `TypeError` — The supplied transformer is not a function.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger();
logger.addTransformer(request => request).getAllTransformers().length;  // => 1
```

---

<a name="loggerremovetransformertransformer"></a>

### `removeTransformer(transformer?)`

Removes the first registration matching the supplied transformer. An absent registration is a no-op. Changes affect subsequent calls.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `transformer?` | `unknown` | Remove the first identical registration; an absent callback is a no-op. |

**Returns:** `this` — the same logger instance, for chaining.

**Examples**

<!-- prettier-ignore -->
```javascript
const transformer = request => request;
const logger = new Logger({ transformers: [transformer, transformer] });
logger.removeTransformer(transformer);
logger.getAllTransformers().length;  // => 1
```

---

<a name="loggercleartransformers"></a>

### `clearTransformers()`

Removes all transformer registrations for subsequent calls. Callbacks already captured by an active call remain in that call.

**Parameters**

No parameters.

**Returns:** `this` — the same logger instance, for chaining.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ transformers: [request => request] });
logger.clearTransformers().getAllTransformers().length;  // => 0
```

---

<a name="loggergetallfilters"></a>

### `getAllFilters()`

Returns a snapshot of the registered filters in order. Changing the returned array does not change registrations; callback functions remain shared.

**Parameters**

No parameters.

**Returns:** [`LogFilter[]`](#typescript) — A new mutable array containing the registered filter functions.

**Examples**

<!-- prettier-ignore -->
```javascript
const filter = request => request.message !== "skip";
const logger = new Logger({ filters: [filter] });
const filters = logger.getAllFilters();
filters[0] === filter;          // => true
filters.length = 0;
logger.getAllFilters().length;  // => 1
```

---

<a name="loggeraddfilterfilter"></a>

### `addFilter(filter)`

Adds a synchronous filter after the existing registrations. Duplicate registrations are allowed. The callback receives one request with the logger as `this`. Changes affect subsequent calls; callbacks already captured by an active call remain in that call.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `filter` | Synchronous function | Predicate receiving one request. |

**Returns:** `this` — the same logger instance, for chaining.

**Errors**

- `TypeError` — The supplied filter is not a function.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger();
logger.addFilter(() => true).getAllFilters().length;  // => 1
```

---

<a name="loggerremovefilterfilter"></a>

### `removeFilter(filter?)`

Removes the first registration matching the supplied filter. An absent registration is a no-op. Changes affect subsequent calls.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `filter?` | `unknown` | Remove the first identical registration; an absent callback is a no-op. |

**Returns:** `this` — the same logger instance, for chaining.

**Examples**

<!-- prettier-ignore -->
```javascript
const filter = () => true;
const logger = new Logger({ filters: [filter, filter] });
logger.removeFilter(filter);
logger.getAllFilters().length;  // => 1
```

---

<a name="loggerclearfilters"></a>

### `clearFilters()`

Removes all filter registrations for subsequent calls. Callbacks already captured by an active call remain in that call.

**Parameters**

No parameters.

**Returns:** `this` — the same logger instance, for chaining.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ filters: [() => true] });
logger.clearFilters().getAllFilters().length;  // => 0
```

---

<a name="loggergetformatter"></a>

### `getFormatter()`

Returns the current message formatter. When called by the logger, the formatter receives one request with the logger as `this` and returns a replacement message.

**Parameters**

No parameters.

**Returns:** `Function | null` — The current formatter, or `null` when none is configured.

**Examples**

<!-- prettier-ignore -->
```javascript
const formatter = request => "[app] " + request.message;
const logger = new Logger({ formatter });
logger.getFormatter() === formatter;  // => true
new Logger().getFormatter();          // => null
```

---

<a name="loggersetformatterformatter"></a>

### `setFormatter(formatter?)`

Sets or removes the message formatter. Nullish input removes it. The synchronous callback receives one request with the logger as `this`; its result replaces only the message.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `formatter?` | Synchronous function or nullish | `null` | Request-to-message function; nullish removes it. |

**Returns:** `this` — the same logger instance, for chaining.

**Errors**

- `TypeError` — The formatter is neither a function nor nullish.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger();
const formatter = request => "[app] " + request.message;
logger.setFormatter(formatter).getFormatter() === formatter;  // => true
logger.setFormatter(null).getFormatter();                     // => null
```

---

<a name="loggergetallhandlers"></a>

### `getAllHandlers()`

Returns a snapshot of the registered handlers in order. Changing the returned array does not change registrations; callback functions remain shared.

**Parameters**

No parameters.

**Returns:** [`LogHandler[]`](#typescript) — A new mutable array containing the registered handler functions.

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

<a name="loggeraddhandlerhandler"></a>

### `addHandler(handler)`

Adds a synchronous handler after the existing registrations. Duplicate registrations are allowed. The callback receives one request with the logger as `this`. Changes affect subsequent calls; callbacks already captured by an active call remain in that call.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `handler` | Synchronous function | Callback receiving one request. |

**Returns:** `this` — the same logger instance, for chaining.

**Errors**

- `TypeError` — The supplied handler is not a function.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger();
logger.addHandler(() => {}).getAllHandlers().length;  // => 1
```

---

<a name="loggerremovehandlerhandler"></a>

### `removeHandler(handler?)`

Removes the first registration matching the supplied handler. An absent registration is a no-op. Changes affect subsequent calls.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `handler?` | `unknown` | Remove the first identical registration; an absent callback is a no-op. |

**Returns:** `this` — the same logger instance, for chaining.

**Examples**

<!-- prettier-ignore -->
```javascript
const handler = () => {};
const logger = new Logger({ handlers: [handler, handler] });
logger.removeHandler(handler);
logger.getAllHandlers().length;  // => 1
```

---

<a name="loggerclearhandlers"></a>

### `clearHandlers()`

Removes all handler registrations for subsequent calls. Callbacks already captured by an active call remain in that call.

**Parameters**

No parameters.

**Returns:** `this` — the same logger instance, for chaining.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [() => {}] });
logger.clearHandlers().getAllHandlers().length;  // => 0
```

---

<a name="loggerwithcontextcontext"></a>

### `withContext(context)`

Creates an independently configurable logger with merged context. Own enumerable string and symbol keys override existing context keys. Nested values and callback functions remain shared. The new logger does not inherit later configuration changes from the original.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `context` | Plain object | Own enumerable string and symbol keys shallow-merge over current context. |

**Returns:** [`Logger`](#loggeroptions) — A new base [`Logger`](#loggeroptions) with copied configuration arrays and merged, shallow-frozen context.

**Errors**

- `TypeError` — The supplied context is not a plain object.
- `Error` — Propagates errors from context getters.

**Examples**

<!-- prettier-ignore -->
```javascript
const memory = createMemoryHandler();
const parent = new Logger({ name: "checkout", handlers: [memory] });
const child = parent.withContext({ requestId: "R1" });
child.info("ready");                       // => true
memory.getRecords()[0].context.requestId;  // => "R1"
child.setLevel("warn");
parent.getLevel() === LogLevel.ALL;           // => true
```

---

<a name="loggerloglevel-message-params"></a>

### `log(level, message?, ...params)`

Logs a message synchronously through the configured transformers, filters, message formatter and handlers. Invalid or rejected per-message severities return `false`. Callbacks and the formatter are captured before dispatch. Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.

**Aliases:** `log(level, message?, ...params)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `level` | [`LogLevelInput`](#loggersetlevellevel) | — | Candidate severity. |
| `message?` | `unknown` | `undefined` | Message, including function values as ordinary data. |
| `...params` | `unknown[]` | `[]` | Additional values retained in the request parameter array. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors**

- `TypeError` — A callback returns a promise or thenable.
- `Error` — Propagates callback exceptions unchanged and stops dispatch.

**Examples**

<!-- prettier-ignore -->
```javascript
const memory = createMemoryHandler();
const logger = new Logger({ handlers: [memory] });
logger.log(LogLevel.INFO, "ready", { attempt: 1 });        // => true
memory.getRecords()[0].message;                         // => "ready"
memory.getRecords()[0].params[0].attempt;               // => 1

logger.addHandler(() => { throw new Error("destination unavailable"); });
logger.info("recorded before the next handler fails");  // => throws Error
memory.getRecords().length;                             // => 2; prior delivery is not rolled back
```

**Related:** [Return values and errors](#return-values-and-errors).

---

<a name="loggerloglazylevel-factory"></a>

### `logLazy(level, factory)`

Logs a message synchronously, creating its payload only after the initial logging checks pass. The factory runs at most once, after severity and empty-pipeline checks but before filters. A configured filter or formatter can cause it to run even without handlers. It receives the logger as `this` and returns a plain object with its own `message` and an optional `params` array. Configuration and metadata are captured before it runs. Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.

**Aliases:** `logLazy(level, factory)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `level` | [`LogLevelInput`](#loggersetlevellevel) | Candidate severity. |
| `factory` | Synchronous function | No arguments; called with the logger as `this`; must return a plain object with own `message` and optional params array. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors**

- `TypeError` — The factory is not a function (even when disabled), its result is invalid, or any callback returns a thenable.
- `Error` — Propagates factory and callback exceptions unchanged.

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

<a name="loggertracemessage-params"></a>

### `trace(message?, ...params)`

Logs a message synchronously at [`LogLevel.TRACE`](#leveltrace) severity. Uses the same filters, formatter and handlers as [`log()`](#loggerloglevel-message-params). Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.

**Aliases:** `trace(message?, ...params)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `message?` | `unknown` | `undefined` | Message to log. |
| `...params` | `unknown[]` | `[]` | Additional request parameters. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors**

- `TypeError` — A callback returns a promise or thenable.
- `Error` — Propagates callback exceptions unchanged and stops dispatch.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [() => {}] });
logger.trace("example");  // => true
```

---

<a name="loggerdebugmessage-params"></a>

### `debug(message?, ...params)`

Logs a message synchronously at [`LogLevel.DEBUG`](#leveldebug) severity. Uses the same filters, formatter and handlers as [`log()`](#loggerloglevel-message-params). Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.

**Aliases:** `debug(message?, ...params)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `message?` | `unknown` | `undefined` | Message to log. |
| `...params` | `unknown[]` | `[]` | Additional request parameters. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors**

- `TypeError` — A callback returns a promise or thenable.
- `Error` — Propagates callback exceptions unchanged and stops dispatch.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [() => {}] });
logger.debug("example");  // => true
```

---

<a name="loggerinfomessage-params"></a>

### `info(message?, ...params)`

Logs a message synchronously at [`LogLevel.INFO`](#levelinfo) severity. Uses the same filters, formatter and handlers as [`log()`](#loggerloglevel-message-params). Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.

**Aliases:** `info(message?, ...params)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `message?` | `unknown` | `undefined` | Message to log. |
| `...params` | `unknown[]` | `[]` | Additional request parameters. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors**

- `TypeError` — A callback returns a promise or thenable.
- `Error` — Propagates callback exceptions unchanged and stops dispatch.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [() => {}] });
logger.info("example");  // => true
```

---

<a name="loggerwarnmessage-params"></a>

### `warn(message?, ...params)`

Logs a message synchronously at [`LogLevel.WARN`](#levelwarn) severity. Uses the same filters, formatter and handlers as [`log()`](#loggerloglevel-message-params). Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.

**Aliases:** `warn(message?, ...params)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `message?` | `unknown` | `undefined` | Message to log. |
| `...params` | `unknown[]` | `[]` | Additional request parameters. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors**

- `TypeError` — A callback returns a promise or thenable.
- `Error` — Propagates callback exceptions unchanged and stops dispatch.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [() => {}] });
logger.warn("example");  // => true
```

---

<a name="loggererrormessage-params"></a>

### `error(message?, ...params)`

Logs a message synchronously at [`LogLevel.ERROR`](#levelerror) severity. Uses the same filters, formatter and handlers as [`log()`](#loggerloglevel-message-params). Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.

**Aliases:** `error(message?, ...params)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `message?` | `unknown` | `undefined` | Message to log. |
| `...params` | `unknown[]` | `[]` | Additional request parameters. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors**

- `TypeError` — A callback returns a promise or thenable.
- `Error` — Propagates callback exceptions unchanged and stops dispatch.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [() => {}] });
logger.error("example");  // => true
```

---

<a name="loggerfatalmessage-params"></a>

### `fatal(message?, ...params)`

Logs a message synchronously at [`LogLevel.FATAL`](#levelfatal) severity. Uses the same filters, formatter and handlers as [`log()`](#loggerloglevel-message-params). Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch. `true` does not confirm external persistence or that a destination-local wrapper forwarded the event. This method does not terminate the process.

**Aliases:** `fatal(message?, ...params)`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `message?` | `unknown` | `undefined` | Message to log. |
| `...params` | `unknown[]` | `[]` | Additional request parameters. |

**Returns:** `boolean` — `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.

**Errors**

- `TypeError` — A callback returns a promise or thenable.
- `Error` — Propagates callback exceptions unchanged and stops dispatch.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [() => {}] });
logger.fatal("example");  // => true
```

## Package values

<a name="loggergetdefault"></a>

### `defaultLogger`

The shared default [`Logger`](#loggeroptions) instance used by named logging functions. The package root and focused `go-logs/defaultLogger` entry expose the same real instance, initialized by the end of their evaluation. Each separately loaded package copy or standalone bundle owns its own default.

It initially has the name `default`, threshold [`LogLevel.ALL`](#levelall), and one console handler. Configuration changes affect subsequent named calls. Clearing handlers remains effective; later access does not reinstall them. Independent [`Logger`](#loggeroptions) instances keep their own configuration.

**Type:** [`Logger`](#loggeroptions). Configure this instance through its methods; assigning another object to a CommonJS export does not replace the internal default.

**Examples**

<!-- prettier-ignore -->
```javascript
const { defaultLogger, Logger, LogLevel, info } = require("go-logs");

defaultLogger.setLevel(LogLevel.INFO);
defaultLogger instanceof Logger;  // => true
info("Application started");      // => true
```

Application code owns shared-default configuration. Reusable components can accept or construct explicit logger instances for isolation. Named logging functions ignore their caller's `this`, invoke callbacks with the default logger as receiver, and consult the current [`Logger`](#loggeroptions) prototype method at invocation. They retain the former default delegates' behavior: an own method override on the default instance does not replace the corresponding named function's prototype dispatch; internal instance-method calls retain their usual lookup rules.

The constructor has no default-instance delegates or `getDefault()` method. See [upgrading default logger access](migration.md#explicit-default-logger-access) for replacements.

Focused logging functions may create the same default lazily on first use. Independent `go-logs/Logger` and `go-logs/LogLevel` imports do not construct it. Default construction initializes in-memory fields and handler registrations without reading or writing the console. Errors during that initialization now surface while loading the root or instance entry. See [runtime support](../README.md#runtime-support) for required native APIs.

<a name="handlers"></a>

## Package functions

Import these functions from `go-logs`. The logging functions use the [default logger](#loggergetdefault); handler factories configure independent destinations.

### `consoleHandler(request)`

Writes the message and parameters to the console method for the request's level. It falls back to `console.log` when the selected method is unavailable. [`LogLevel.FATAL`](#levelfatal) uses `console.error`. No logger-name or context prefix is added. The console object and its methods are optional: imports succeed without them, and the handler does nothing when no usable output exists.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `request` | [`LoggingRequest`](#typescript) | Resolved logger-created record. |

**Returns:** `void` — No result (`undefined`); the console method's return value is ignored.

**Errors**

- `Error` — Propagates console access and method exceptions.

**Examples**

<!-- prettier-ignore -->
```javascript
const logger = new Logger({ handlers: [consoleHandler] });
logger.info("ready");  // => true
```

**Notes:** No name or context prefix is added. [`LogLevel.FATAL`](#levelfatal) routes to `console.error`.

---

### `createHandler(handler, options?)`

Creates a handler that applies destination-local severity, filtering and message formatting. Options are captured at creation. The returned function applies local severity, then the filter, then the formatter. Callbacks use the caller's `this`. A replacement message affects only this destination; other request fields remain unchanged. A registered wrapper counts as an invoked handler even when it rejects the event locally. Global rejection cannot be recovered here.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `handler` | Synchronous function | — | Underlying request handler. |
| `options?` | Plain object or nullish | No local rules | Optional `level`, `filter`, and `formatter`; captured at creation. |
| `options.level?` | [`LogLevelInput`](#loggersetlevellevel) | No threshold | Local minimum; OFF disables this destination. |
| `options.filter?` | Synchronous function or nullish | None | Predicate after local severity. |
| `options.formatter?` | Synchronous function or nullish | None | Request-to-message formatter after local filter. |

**Returns:** `Function` — `(request) => void` — A synchronous handler that forwards accepted requests to the supplied callback.

**Errors**

- `TypeError` — The handler or options are invalid; when the returned function runs, thenable callback results also throw.
- `Error` — Propagates option-accessor errors and, when invoked, callback exceptions.

**Examples**

<!-- prettier-ignore -->
```javascript
const messages = [];
const wrapped = createHandler(request => messages.push(request.message), { level: "warn" });
const logger = new Logger({ handlers: [wrapped] });
logger.warn("retrying");  // => true
messages[0];              // => "retrying"
logger.info("details");   // => true; the wrapper ran, but did not forward the event
messages.length;          // => 1
```

**Notes:** Global rejection cannot be recovered locally. Local replacement changes only this destination’s message.

---

### `createOutputHandler(formatter, options)`

Creates a handler with local record transformations, filtering, output formatting and consumption. The returned handler applies local severity, transformers, a local filter, the output formatter and the output consumer, in that order. Options and the transformer array are captured at creation. Callbacks preserve the caller's `this`.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `formatter` | `LogOutputFormatter<Output>` | — | Required record-to-output callback; its return never replaces the message. |
| `options` | Plain object | — | Local controls and required output consumer. |
| `options.level?` | [`LogLevelInput`](#loggersetlevellevel) | No threshold | Destination severity; OFF skips the entire local pipeline. |
| `options.transformers?` | Readonly [`LogTransformer[]`](#record-transformations-and-output-consumption) or nullish | None | Ordered record transformations before the local filter. |
| `options.filter?` | [`LogFilter`](#typescript) or nullish | None | Predicate after local transformations. |
| `options.consume` | `LogConsumer<Output>` | — | Receives `(output, finalLocalRecord)` and performs an application-defined synchronous action. |

**Returns:** `Function` — `(request) => void` — An ordinary handler registered with the logger or invoked directly with a complete valid record.

**Errors**

- `TypeError` — Invalid options/callbacks/level at creation, invalid replacements or thenable stage results when called.
- Callback and accessor exceptions propagate unchanged; later callbacks/destinations stop.

**Examples**

<!-- prettier-ignore-start -->

<!-- example:output-pipeline -->

```javascript
const { defaultLogger, Logger, LogLevel, createOutputHandler, createMemoryHandler } = require('go-logs');
const history = createMemoryHandler();
const lines = [];
let consumed = 0;
const destination = createOutputHandler(
  (record) => JSON.stringify({ timestamp: record.timestamp, message: record.message, params: record.params }),
  {
    level: LogLevel.WARN,
    transformers: [(record) => Object.assign({}, record, { params: [{ orderId: record.params[0].orderId }] })],
    filter: (record) => record.params[0].orderId !== 'TEST',
    consume: (json) => {
      lines.push(JSON.parse(json));
      consumed++;
    }
  }
);
const logger = new Logger({
  transformers: [(record) => Object.assign({}, record, { message: 'order_failed' })],
  handlers: [history, destination]
});
logger.warn('private message', { orderId: '42', internal: 'private' });   // => true
lines[0].message;                                                         // => "order_failed"
lines[0].params[0];                                                       // => ({ orderId: '42' })
history.getRecords()[0].params[0].internal;                               // => "private"
consumed;                                                                 // => 1
```

<!-- prettier-ignore-end -->

**Notes:** Output formatting returns a value unchanged to its output consumer; arrays are not spread and falsy/undefined output is intentional. The consumer's ordinary return is ignored. Consumption does not require I/O and implies no destruction, removal from history, ownership transfer or delivery acknowledgement. A handler receives a record and represents the complete destination pipeline; the output consumer is only its terminal callback. A one-argument adapter avoids accidentally printing the second record argument with `console.log`. Rendering a field out of the output does not remove it from the record supplied to the consumer.

---

### `createAsyncDelivery(send, options?)`

Creates an optional bounded FIFO for asynchronous output delivery. [`Logger`](#loggeroptions) dispatch and output consumption remain synchronous; successful admission does not acknowledge external delivery. Use the factory from the root, default namespace, `go-logs/createAsyncDelivery`, or its documented source import.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `send` | Function | — | Called later with exactly one output and an undefined receiver. Its return is assimilated using the captured native Promise APIs; ordinary fulfillment values, including `false`, count as success. Bind an application receiver explicitly if needed. |
| `options?` | Plain object or nullish | Default options | Captured at construction. Null-prototype and cross-realm plain objects are accepted. Unknown JavaScript keys are ignored. |
| `options.capacity?` | Integer 1..4294967295 | 100 | Maximum admitted outputs including the active send. Count, not bytes; no array of this size is preallocated. Capacity is read once, including an inherited value under the existing plain-object convention. |

**Returns:** `AsyncDelivery<Output>` — Detached [`consume`](#deliveryconsumeoutput), [`drain`](#deliverydrain) and [`close`](#deliveryclose) functions, sharing one adapter's state. Different adapters progress independently.

**Errors**

- `TypeError` for a nonfunction sender, nonplain options, nonnumeric capacity, or missing/noncallable `Promise`, `Promise.resolve` or `Promise.prototype.then`.
- `RangeError` for fractional, nonfinite or out-of-range capacity.
- Option-accessor exceptions propagate unchanged.

Importing the package or using unrelated synchronous functions requires no new Promise capabilities; the factory checks them only when requested and captures their references for later work.

**Example: capture an application-owned output before admission**

<!-- prettier-ignore -->
```javascript
const { Logger, createOutputHandler, createAsyncDelivery } = require("go-logs");
const delivered = [];
const delivery = createAsyncDelivery(async line => {
  delivered.push(JSON.parse(line));
}, { capacity: 100 });
const output = createOutputHandler(
  record => JSON.stringify({ message: record.message, requestId: record.context.requestId }),
  { consume: delivery.consume }
);
const logger = new Logger({ context: { requestId: "R1" }, handlers: [output] });
logger.info("ready");    // => true; synchronous admission
delivered.length;        // => 0; sender has not run inline
logger.removeHandler(output);
const report = await delivery.close();
report.accepted;         // => 1
report.succeeded;        // => 1
report.failed;           // => 0
delivered[0].requestId;  // => "R1"
```

The adapter retains the exact output reference without inspecting, awaiting, cloning or freezing it. If it is mutable, later mutations are visible to the sender. Snapshot only the schema your application owns before enqueueing, as the string formatter above does. It does not capture the logger, local record or a second consumer argument. There is no guarantee of preserving or clearing ambient async context; capture correlation metadata into the output rather than relying on where a later send executes.

Sends start in Promise jobs, FIFO, with one active send per adapter. Synchronous throws, native rejections and thenable rejections become failures; the queue continues. The original reason is retained even when it is `undefined`, `null`, `false`, `0` or an empty string. There is no retry, drop policy, failure callback or console reporting. A sender's successful completion means only what that sender promises: it does not independently prove durable delivery.

Sender results must permit standard Promise observation. The adapter handles normally observable rejections and records failures encountered while observing results. If custom Promise constructor, species or then behavior prevents observation, the original operation may remain pending or be reported as an unhandled rejection by the host. Recording an observation failure does not establish that the original operation settled or was cancelled. Ordinary Promise subclasses, cross-realm Promises and ordinary thenable failures remain supported; avoidable extra constructor lookups are not required. Successfully recovered pending results retain their active slot and barriers until settlement.

**Choose a meaningful sender completion.** `stream.write(chunk)` returning `false` means backpressure, not failure; that ordinary return still counts as a successful send here. A `client.send()` that starts work and returns `undefined` also completes immediately from the adapter's perspective. Neither return proves delivery or persistence. Return a Promise that settles at the application's chosen completion boundary. For callback APIs, bridge the callback explicitly; use the destination's documented error and backpressure lifecycle separately.

<!-- prettier-ignore -->
```javascript
const reason = new Error("callback delivery failed");
const client = {
  send(value, done) {
    Promise.resolve().then(() => done(value === "bad" ? reason : null));
  }
};
const delivery = createAsyncDelivery(value => new Promise((resolve, reject) => {
  client.send(value, error => {
    if (error !== null) reject(error);
    else resolve();
  });
}));
delivery.consume("good");
delivery.consume("bad");
const report = await delivery.close();
report.succeeded;                      // => 1
report.failed;                         // => 1
report.lastFailure.reason === reason;  // => true
```

---

### `createMemoryHandler(options?)`

Creates a handler that retains a bounded history of log records. Register it with a logger to retain records by reference; the oldest record is replaced when capacity is reached. Capacity limits record count, not bytes. No deep copy, persistence or asynchronous work is performed.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `options?` | Plain object or nullish | Default options | Optional capacity. |
| `options.capacity?` | Integer 1..4294967295 | 100 | Maximum number of retained records, not bytes. |

**Returns:** `Function` — `(request) => void` — A synchronous handler with [`getRecords()`](#memorygetrecords) and [`clear()`](#memoryclear) methods.

**Errors**

- `TypeError` — Options are not a plain object or capacity is not a number.
- `RangeError` — Capacity is not an integer from 1 to 4294967295.
- `Error` — Propagates option-accessor errors.

**Examples**

<!-- prettier-ignore -->
```javascript
const memory = createMemoryHandler({ capacity: 2 });
const logger = new Logger({ handlers: [memory] });
logger.info("started");                             // => true
logger.info("saved");                               // => true
logger.info("finished");                            // => true
memory.getRecords().map(record => record.message);  // => ["saved", "finished"]
```

**Notes:** Payload references remain shared; there is no persistence or automatic sensitive-data filtering.

---

<a name="levels"></a>

<a name="properties-and-constants"></a>

<a name="level-static-members"></a>

## LogLevel static members

[`LogLevel.values`](#levelvalues) is a protected property holding a frozen array. The [`LogLevel.OFF`](#leveloff) through [`LogLevel.FATAL`](#levelfatal) properties are ordinary writable properties; use them as references rather than reassigning them. Reassignment does not rebuild the internal level lookup. Individual level objects have protected [`value`](#levelvalue) and [`name`](#levelname) fields.

Access through [`LogLevel`](#levelvalue-name), for example `LogLevel.INFO` or `LogLevel.get("info")`.

<a name="levelvalues"></a>

### `values`

Readonly, frozen [`LogLevel`](#levelvalue-name)[] ordered from OFF to FATAL. This is not a registry for custom levels.

---

<a name="leveloff"></a>

### `OFF`

Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `0` and name `"off"`. OFF disables dispatch.

---

<a name="levelall"></a>

### `ALL`

Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `1` and name `"all"`.

---

<a name="leveltrace"></a>

### `TRACE`

Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `100` and name `"trace"`.

---

<a name="leveldebug"></a>

### `DEBUG`

Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `200` and name `"debug"`.

---

<a name="levelinfo"></a>

### `INFO`

Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `300` and name `"info"`.

---

<a name="levelwarn"></a>

### `WARN`

Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `400` and name `"warn"`.

---

<a name="levelerror"></a>

### `ERROR`

Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `500` and name `"error"`.

---

<a name="levelfatal"></a>

### `FATAL`

Built-in [`LogLevel`](#levelvalue-name) with protected instance fields, numeric value `600` and name `"fatal"`.

Built-in console routing follows each level's name. Unknown custom names and unavailable console methods fall back to `console.log`; `FATAL` uses `console.error`. Methods are looked up at call time with the console as receiver. If no callable output method exists, console output is a no-op.

<a name="levelgetinput"></a>

### `get(input)`

Returns the built-in level matching a name, numeric value or built-in instance. Names must match exactly in lowercase. Decimal numeric strings are accepted; custom level instances do not match by identity.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `input` | `unknown` | [`LogLevel`](#levelvalue-name), built-in name, finite number, or decimal numeric string. |

**Returns:** `LogLevel | undefined` — The matching built-in level, or `undefined` when no built-in matches.

**Examples**

<!-- prettier-ignore -->
```javascript
LogLevel.get("info") === LogLevel.INFO;  // => true
```

**Notes:** Custom [`LogLevel`](#levelvalue-name) objects are not looked up by identity.

---

<a name="levelaboveinput"></a>

### `above(input)`

Returns the closest built-in level strictly above the supplied severity. Accepts built-in names and instances, custom level instances, finite numbers and decimal numeric strings.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `input` | `unknown` | [`LogLevel`](#levelvalue-name), built-in name, finite number, or decimal numeric string. |

**Returns:** `LogLevel | undefined` — The next higher built-in level, or `undefined` for unrecognised input or the upper boundary.

**Errors**

- Exceptions from level accessors or proxy operations propagate unchanged.

**Examples**

<!-- prettier-ignore -->
```javascript
LogLevel.above(350) === LogLevel.WARN;  // => true
```

---

<a name="levelbelowinput"></a>

### `below(input)`

Returns the closest built-in level strictly below the supplied severity. Accepts built-in names and instances, custom level instances, finite numbers and decimal numeric strings.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `input` | `unknown` | [`LogLevel`](#levelvalue-name), built-in name, finite number, or decimal numeric string. |

**Returns:** `LogLevel | undefined` — The next lower built-in level, or `undefined` for unrecognised input or the lower boundary.

**Errors**

- Exceptions from level accessors or proxy operations propagate unchanged.

**Examples**

<!-- prettier-ignore -->
```javascript
LogLevel.below(350) === LogLevel.INFO;  // => true
```

<a name="level-instance-members"></a>

## LogLevel instance members

Access on a [`LogLevel`](#levelvalue-name) value, for example `level.value` or `level.valueOf()`.

<a name="levelvalueof"></a>

### `valueOf()`

Returns the finite numeric severity of the level. Numeric coercion uses the same value.

**Parameters**

No parameters.

**Returns:** `number` — The number stored in the level's [`value`](#levelvalue) field.

**Examples**

<!-- prettier-ignore -->
```javascript
LogLevel.INFO.valueOf();  // => 300
```

---

<a name="levelvalue"></a>

### `value`

Readonly finite number for the severity. Built-in values appear below.

---

<a name="levelname"></a>

### `name`

Readonly optional string, null, or undefined display name.

---

## LogRequest fields

Read from a [`LogRequest`](#logrequestdata), for example `request.message`. Field guarantees depend on how the record was constructed.

<a name="requestmessage"></a>

### `message`

Readonly, enumerable own message value; `undefined` when omitted from constructor input. Object values remain mutable.

---

<a name="requestlevel"></a>

### `level`

Readonly, enumerable own [`LogLevel`](#levelvalue-name), null, or undefined; logger-created records always hold a [`LogLevel`](#levelvalue-name).

---

<a name="requestparams"></a>

### `params`

Readonly, enumerable own parameter value; logger-created records always hold an array. The array contents remain mutable.

---

<a name="requesttimestamp"></a>

### `timestamp`

Readonly, enumerable own epoch-millisecond number or null; logger-created records always use a number.

---

<a name="requestloggername"></a>

### `loggerName`

Optional readonly, enumerable own string on this record. Initially copied from the logger; transformers may replace or remove it without changing logger configuration.

---

<a name="requestcontext"></a>

### `context`

Optional readonly, enumerable own shallow-frozen object; nested values remain shared.

---

## Async delivery members

Use the object returned by [`createAsyncDelivery()`](#createasyncdeliverysend-options), for example `delivery.consume(output)`. All three methods work when destructured.

<a name="deliveryconsumeoutput"></a>

### `consume(output)`

Admits one output synchronously and preserves its identity.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `output` | `Output` | Any value allowed by the sender's input type, including undefined and thenable payloads. Only sender return values are awaited. |

**Returns:** `void` — Always `undefined` after successful admission.

**Errors**

- An ordinary `Error` with an own readonly `code` of `GO_LOGS_ASYNC_DELIVERY_CLOSED` or `GO_LOGS_ASYNC_DELIVERY_FULL`. Closed takes precedence over full.
- `RangeError` before accepting an output whose sequence would exceed `9007199254740991`.

Rejected admission changes no counts and does not call the sender. Errors propagate through ordinary logger dispatch: earlier handler effects remain and later handlers stop.

**Example: the active send counts toward capacity**

<!-- prettier-ignore -->
```javascript
const delivery = createAsyncDelivery(() => undefined, { capacity: 1 });
delivery.consume("first");          // => undefined
try {
  delivery.consume("second");
} catch (error) {
  error.code;                       // => "GO_LOGS_ASYNC_DELIVERY_FULL"
}
(await delivery.close()).accepted;  // => 1
```

Even a synchronous sender cannot process more than the capacity in a single synchronous burst before its scheduled jobs run.

---

<a name="deliverydrain"></a>

### `drain()`

Captures the latest accepted sequence and fulfills when that fixed prefix settles. Later admissions are excluded, even if they are accepted before earlier sends finish. This is not a wait-until-idle operation. Repeated drains for the same outstanding target coalesce internally; public Promise identity is unspecified.

**Parameters:** None.

**Returns:** `Promise<AsyncDeliveryReport>` — A shallow-frozen cumulative snapshot for the captured prefix: `accepted === succeeded + failed`. Before any admission all three counts are zero. Idle and post-close drains retain cumulative counts. The optional `lastFailure` is omitted if there were no failures; otherwise its shallow-frozen `{ sequence, reason }` wrapper identifies the latest failure in that prefix. The original reason is shared and is not frozen. Later sends cannot change an earlier report. Reports do not retain every output or every failure.

**Errors**

- Destination failures fulfill reports rather than rejecting lifecycle Promises. Inspect `failed` and `lastFailure`. A sender that never settles keeps its slot and all dependent barriers pending; an application timeout does not cancel it or release capacity.

**Example: later work is excluded and failures remain visible**

<!-- prettier-ignore -->
```javascript
const reason = new Error("destination unavailable");
const delivery = createAsyncDelivery(value => {
  if (value === "B") throw reason;
});
delivery.consume("A");
const first = delivery.drain();
delivery.consume("B");
(await first).accepted;                // => 1
(await first).failed;                  // => 0
const report = await delivery.close();
report.accepted;                       // => 2
report.failed;                         // => 1
report.lastFailure.sequence;           // => 2
report.lastFailure.reason === reason;  // => true
```

---

<a name="deliveryclose"></a>

### `close()`

Stops admission synchronously and captures the final accepted prefix. Repeated calls return the same Promise, including after settlement. It fulfills the same cumulative report contract as [`drain()`](#deliverydrain) even when sends fail.

**Parameters:** None.

**Returns:** [`Promise<AsyncDeliveryReport>`](#deliverydrain) — The cached final report Promise.

**Errors**

- Destination failures are reported through counts rather than rejection. Admission after closing throws the closed-code error.

**Example: explicit shared ownership**

<!-- prettier-ignore -->
```javascript
const delivery = createAsyncDelivery(() => undefined);
const output = createOutputHandler(record => String(record.message), { consume: delivery.consume });
const parent = new Logger({ handlers: [output] });
const child = parent.withContext({ requestId: "R1" });
parent.removeHandler(output);
child.info("still registered");  // => true
const closing = delivery.close();
delivery.close() === closing;    // => true
(await closing).succeeded;       // => 1
try {
  child.info("closed shared adapter");
} catch (error) {
  error.code;                    // => "GO_LOGS_ASYNC_DELIVERY_CLOSED"
}
child.removeHandler(output);
```

Removing a handler or copying a logger does not close the adapter. A shared adapter's owner should detach all producers, then await `close()` and inspect the report. Closing does not unregister handlers, cancel delivery, flush or dispose the transport, close a socket or install process hooks. Finish transport-specific lifecycle work separately. Awaiting this adapter's [`drain()`](#deliverydrain) or `close()` from inside its own sender is unsupported: it would wait for that sender itself.

---

## Memory handler members

Use the function returned by [`createMemoryHandler()`](#creatememoryhandleroptions), for example `memory.getRecords()`. Register or invoke the handler itself as `memory(request)`.

### `memory(request)`

Stores a log record in the bounded history. Replaces the oldest record when capacity is reached. Register the function as a handler, or call it directly with a logger-created record.

**Parameters**

<!-- prettier-ignore -->
| Parameter | Type | Description |
| --- | --- | --- |
| `request` | [`LoggingRequest`](#typescript) | Record to retain. |

**Returns:** `void` — No result (`undefined`); the record is retained by reference.

**Examples**

<!-- prettier-ignore -->
```javascript
const memory = createMemoryHandler();
const request = new LogRequest({ level: LogLevel.INFO, message: "ready", params: [] });
memory(request);                     // => undefined
memory.getRecords()[0] === request;  // => true
```

---

<a name="memorygetrecords"></a>

### `getRecords()`

Returns a snapshot of retained log records in insertion order. Changing the array does not change history; record payloads remain shared. Snapshots do not update after later calls, and this method works when destructured.

**Parameters**

No parameters.

**Returns:** [`LoggingRequest[]`](#typescript) — A new mutable array of the retained record references.

**Examples**

<!-- prettier-ignore -->
```javascript
const memory = createMemoryHandler();
const logger = new Logger({ handlers: [memory] });
logger.info("ready");        // => true
const records = memory.getRecords();
records[0].message;          // => "ready"
records.length = 0;
memory.getRecords().length;  // => 1
```

---

<a name="memoryclear"></a>

### `clear()`

Removes all records from the retained history. The handler remains registered and can retain later events. Existing snapshots are unchanged; this method works when destructured.

**Parameters**

No parameters.

**Returns:** `void` — No result (`undefined`); buffered record references are released.

**Examples**

<!-- prettier-ignore -->
```javascript
const memory = createMemoryHandler();
const logger = new Logger({ handlers: [memory] });
logger.info("ready");        // => true
const before = memory.getRecords();
memory.clear();              // => undefined
memory.getRecords().length;  // => 0
before.length;               // => 1
logger.info("later");        // => true
memory.getRecords().length;  // => 1
```

## Behaviour

### Default logger

The root and instance entry initialize the shared default logger with one console handler. Focused logging functions may defer its creation until their first call. Ordinary new logger instances start without handlers.

<!-- prettier-ignore-start -->

<!-- example:default-logger -->
```javascript
const { defaultLogger, LogLevel } = require("go-logs");

defaultLogger.setLevel(LogLevel.INFO);
defaultLogger.debug("hidden");                // => false; below the threshold
defaultLogger.info("hello", { userId: 42 });  // => true; console.info receives both values
defaultLogger.warn("check configuration");    // => true; console.warn
```

<!-- prettier-ignore-end -->

The top-level logging functions use the same default logger and work when destructured:

<!-- prettier-ignore-start -->

<!-- example:top-level -->
```javascript
const { info, debug, warn, error, fatal, trace, log, LogLevel } = require("go-logs");

info("hello");
debug("debug details", 42);
warn("warning");
error(new Error("example error"));
fatal("fatal condition");  // => true; console.error, no process termination
trace("trace details");    // => true; console.trace
log(LogLevel.INFO, "explicit severity");
```

<!-- prettier-ignore-end -->

### Custom logger, filters, and handlers

<!-- prettier-ignore-start -->

<!-- example:custom-logger -->
```javascript
const { LogLevel, Logger } = require("go-logs");

const logger = new Logger({ name: "application", level: LogLevel.INFO });

logger.addFilter(request => typeof request.message === "string");
logger.addHandler(request => {
  console.log(request.level.name, request.message, ...request.params);
});

logger.debug("hidden");    // => false; severity rejected
logger.info(123);          // => false; filter rejected
logger.info("hello", 42);  // => true; prints "info", "hello", 42
```

<!-- prettier-ignore-end -->

Logger-level record callbacks receive exactly one request. During logger dispatch, regular callback functions have `this` bound to their logger; arrow functions retain their normal lexical `this` behaviour. Output consumers receive the formatted output and final local record; lazy factories receive no arguments.

### Message formatting

A message formatter receives the record at its pipeline stage and returns a replacement **message**. The input record's level, timestamp and parameter array are preserved. Own string and symbol annotations retain their property descriptors, including nonenumerable properties; annotation getters are copied without being invoked. Annotation values remain shared. An object returned by a formatter is an object message, not a special replacement-record envelope.

<!-- prettier-ignore-start -->

<!-- example:formatter -->
```javascript
const { Logger } = require("go-logs");

const logger = new Logger({ name: "checkout" });
logger.setFormatter(function (request) {
  return `[${this.getName()}] ${request.level.name}: ${String(request.message)}`;
});
logger.addHandler(request => console.log(request.message, ...request.params));

logger.warn("retrying", { attempt: 2 });  // => true
// The handler prints the formatted message followed by the original parameters.

logger.setFormatter(null);                 // remove the formatter
```

<!-- prettier-ignore-end -->

Global filters see the record after global transformations and before global message formatting. If that message formatting changes the message, handlers see a separate request with the same timestamp and parameter array as its input. An identity message formatter reuses its input record, including for `NaN`; changing `0` to `-0` is treated as a real change.

If the formatter embeds all parameters into its message, choose a handler that outputs only [`request.message`](#requestmessage) to avoid printing those parameters twice. Formatting does not silently discard parameters.

Message replacement preserves [`params`](#requestparams) and bound [`context`](#requestcontext). Handlers that serialize or redact records must apply that policy to all fields they output. Object parameters are additional event values and are not automatically merged into context.

### Avoiding expensive payload construction

<!-- example:is-enabled -->

```javascript
const { defaultLogger, Logger, LogLevel, isLevelEnabled, debug } = require('go-logs');

const logger = new Logger({ level: LogLevel.WARN });
if (logger.isLevelEnabled(LogLevel.DEBUG)) {
  logger.debug({ diagnostic: 'only construct expensive data inside this block' });
}

defaultLogger.setLevel(LogLevel.WARN);
if (isLevelEnabled(LogLevel.DEBUG)) {
  debug({ diagnostic: 'also skipped for the default logger' });
}
```

[`isLevelEnabled(level)`](#loggerislevelenabledlevel) checks **only severity**. It does not call filters, formatters, or handlers and does not guarantee delivery. It can return `true` for a logger with no handlers. Function-valued messages are logged as data; the logger never invokes them as implicit lazy factories.

### Lazy logging

Use [`logLazy(level, factory)`](#loggerloglazylevel-factory) for one entry whose message or parameters are
expensive to construct. Keep [`isLevelEnabled()`](#loggerislevelenabledlevel) for several entries sharing diagnostic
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

The same operation is available as [`defaultLogger.logLazy()`](#loggerloglazylevel-factory) and the package-level
[`logLazy`](#loggerloglazylevel-factory) export. A factory receives no arguments and has the logger as `this`.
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
[`logLazy()`](#loggerloglazylevel-factory) is a separate entry point sharing the base pipeline, not a call to a
possibly overridden [`log()`](#loggerloglevel-message-params). Subclasses changing emission behaviour must override
both entry points; configured transformers/filters/message formatters/handlers apply to both.

Factory/getter exceptions propagate, and Promise/thenable factory results are
rejected under the synchronous callback policy. This is not deferred background
work. Function-valued ordinary messages remain data, not implicit factories.

### Record transformations and output consumption

The pipeline is severity admission and configuration capture, record creation, global transformers, global filters, the retained global **message formatter**, then each registered handler. An output handler applies its own severity, local transformers, local filter, **output formatter**, then **output consumer**. Global rejection stops all destinations; local rejection affects one. Transformation errors propagate even when a later content filter would reject the event. Severity remains the early gate; [`isLevelEnabled`](#loggerislevelenabledlevel) evaluates no pipeline callbacks.

`LogTransformer` returns the input to retain its identity, or a different complete `LogReplacementInput`. This is a full replacement: own [`message`](#requestmessage) (including explicit undefined), [`params`](#requestparams) array, the same admitted [`LogLevel`](#levelvalue-name) object and the identical finite [`timestamp`](#requesttimestamp) number are required. [`LogLevel`](#levelvalue-name)/time provenance is compared against the event captured before the transformation chain; it is not re-resolved or resampled. Optional own [`loggerName`](#requestloggername) must be string or nullish; omission/null/undefined removes it, while an empty string stays. Optional own plain [`context`](#requestcontext) follows the same removal rule; an empty object stays and the container is copied/shallow-frozen. Retaining an internally owned context snapshot retains its identity. Nested payloads remain shared unless the application copies them.

For a different replacement, synchronous-result validation and result-kind checks occur first. Reject a retired own `timeStamp` descriptor without invoking its getter. Capture own standard descriptors in the order [`message`](#requestmessage), [`params`](#requestparams), [`level`](#requestlevel), [`timestamp`](#requesttimestamp), [`loggerName`](#requestloggername), [`context`](#requestcontext), then own string/symbol annotation descriptors, before invoking any standard getter. Missing required own descriptors reject before getters. Read captured standard values once in that fixed order, invoking an own getter once with the result as receiver; setter-only descriptors yield undefined. Inherited fields never supply missing replacement metadata. A thrown descriptor/getter error is preserved and stops work; later property redefinitions do not replace captured descriptors. Copy only returned own annotation descriptors without invoking annotation getters; omitted/inherited annotations are absent. Annotation accessors remain live, and nested context copying retains its existing own-enumerable policy. Nonenumerable standard fields count as present.

Same-record identity returns do not canonicalize a structural input or grant permission to mutate it. Direct helper inputs must be complete valid records; malformed inputs are not eagerly repaired. New replacements become canonical protected records. Transformers must not mutate inputs or shared nested objects. Application callbacks are trusted code and can retain values in closures; these APIs do not provide deep isolation or a general privacy guarantee.

Registration is copy-on-write. An active call retains its captured transformer/filter/handler arrays, message formatter and bound metadata, including during lazy factories and reentrant record/context getters. Nested/later calls see later configuration. Copied/scoped loggers have independent registration arrays but share callbacks. A configured transformer runs even without handlers and the final result is false; an entirely empty or severity-disabled pipeline does not allocate a record or sample the clock. [`logLazy`](#loggerloglazylevel-factory) still evaluates its factory at most once after admission and before content stages.

Every callback remains synchronous. A returned Promise/thenable is observed and rejected under the existing synchronous-result policy. TypeScript may accept some async output formatter/consumer signatures, generic extra properties or overloads; successful compilation is not permission for asynchronous stage results. Ordinary consumer returns do not affect dispatch, and a registered output handler counts as invoked even if local rules reject it. Logging true does not acknowledge external delivery. Failure isolation must enclose the complete handler if it should include transformations, filtering and output formatting.

### Reusing console output

<!-- example:console-handler -->

```javascript
const { defaultLogger, Logger, consoleHandler } = require('go-logs');

const logger = new Logger({
  name: 'checkout',
  level: 'warn',
  handlers: [consoleHandler]
});
logger.warn('Payment retry required', { orderId: 'ORD-1042' });
```

[`consoleHandler`](#consolehandlerrequest) is the same function used by the default logger. Independent
loggers do not acquire console output automatically. The handler forwards the
message and parameters without adding name/context prefixes; use a message formatter or
another handler to display metadata. No factory or per-console configuration is
required.

### Binding context to related messages

<!-- example:context -->

```javascript
const { defaultLogger, Logger } = require('go-logs');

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

[`withContext(context)`](#loggerwithcontextcontext) returns a **new base [`Logger`](#loggeroptions) with independently copied
configuration**, not a live child or necessarily the same subclass. Changes to
the original logger's name, level, filters, handlers or formatter do not propagate.
Callback functions and their captured state remain shared. The existing copy
constructor also preserves context. There is no `clone()` method or mutable global
request-context facility.

A context must be a plain object. Its own enumerable string and symbol keys are
shallow-merged; supplied values override existing keys, including explicit
undefined values. Metadata keys stay inside [`request.context`](#requestcontext), so names such as
`level` cannot overwrite event severity. Own [`__proto__`](#[object Object]) keys are safe data keys.
Getters are read once when binding. The resulting container is copied and
shallow-frozen, then reused across that logger's records; nested application
objects are still shared. There is no deep clone or deep freeze.

Named loggers initially copy their name into [`request.loggerName`](#requestloggername). Explicitly bound contexts (including `{}`) initially appear as [`request.context`](#requestcontext). Unnamed/unbound loggers initially keep the four-field record shape. Transformers may add, replace or remove either optional metadata field without changing logger configuration.
Formatters and handlers can use these fields, but the console handler deliberately
does not serialise them automatically. Avoid placing secrets in diagnostic context.

The request logger below keeps its original threshold when the parent changes level. Both loggers write to the same history, and the nested order object is shared.

<!-- prettier-ignore-start -->

<!-- example:context-history -->
```javascript
const { Logger, LogLevel, createMemoryHandler } = require("go-logs");

const history = createMemoryHandler({ capacity: 20 });
const order = { state: "pending" };
const logger = new Logger({ level: LogLevel.INFO, handlers: [history] });
const operationLogger = logger.withContext({ requestId: "REQ-218", order });

logger.setLevel(LogLevel.ERROR);
operationLogger.info("Order confirmed", order);    // => true
logger.info("Below the parent's new threshold");   // => false
order.state = "completed";

const [record] = history.getRecords();
record.context.requestId;                          // => "REQ-218"
record.context.order.state;                        // => "completed"
record.params[0] === order;                        // => true

logger.error("Payment failed");                    // => true
history.getRecords().length;                       // => 2
history.clear();
```

<!-- prettier-ignore-end -->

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

[`createHandler(handler, options?)`](#createhandlerhandler-options) returns an ordinary handler. Options:

<!-- prettier-ignore -->
| Option | Behaviour |
| --- | --- |
| `level` | Optional minimum severity, resolved at creation; omitted means no local threshold. [`OFF`](#leveloff) disables this destination. |
| `filter` | Optional synchronous request predicate, applied after local severity. Nullish means none. |
| `formatter` | Optional synchronous request-to-message formatter, applied after the local filter. Nullish means none. |

Order for a [`createHandler()`](#createhandlerhandler-options) destination: global severity → global transformers → global filters → global message formatter → local severity → local filter → local message formatter → underlying handler. A destination
cannot recover an entry rejected globally. Config options are snapshotted when
the wrapper is created; changing the options object later has no effect.

Local message replacement uses a separate record, preserving severity, timestamp,
parameter references, bound metadata and own annotation descriptors. Other destinations still receive the
original record; identity formatting reuses it. This is **not deep isolation**:
mutating shared parameters or nested payloads remains observable. Callbacks keep
the logger receiver, are synchronous, and propagate errors. Handler return values
are ignored and their thenable check runs once. A wrapper that rejects an entry is
still an invoked registered handler, so [`log()`](#loggerloglevel-message-params) may return true without output.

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
console.log(history.getRecords().map(request => request.message));  // => ["validated", "saved", "finished"]
history.clear();
```

<!-- prettier-ignore-end -->

The returned function is directly usable as a handler. [`getRecords()`](#memorygetrecords) returns a
new array in insertion order (not sorted by timestamp); [`clear()`](#memoryclear) releases the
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
const { LogLevel, Logger } = require("go-logs");

const NOTICE = LogLevel(350, "notice");
const logger = new Logger({ level: NOTICE, handlers: [request => console.log(request.message)] });
logger.info("hidden");
logger.log(NOTICE, "a notice");

LogLevel.get("info");       // => LogLevel.INFO
LogLevel.get("300");        // => LogLevel.INFO; decimal numeric strings are normalised
LogLevel.get("unknown");    // => undefined
LogLevel.get(NOTICE);       // => undefined; get searches only built-in levels
LogLevel.above(NOTICE);     // => LogLevel.WARN
LogLevel.below(NOTICE);     // => LogLevel.INFO
LogLevel.above("unknown");  // => undefined
LogLevel.below(LogLevel.OFF);  // => undefined
LogLevel("unknown");        // => throws TypeError
```

<!-- prettier-ignore-end -->

Known names are exact, lowercase names. Decimal numeric strings may include surrounding whitespace, a sign, a decimal point, or scientific notation. Empty strings, hexadecimal strings, booleans, arbitrary objects, `NaN`, and infinities are not severities. Custom finite numeric levels retain their numeric ordering; `0` always means OFF. ALL is the built-in threshold `1`, so custom severities below `1` require a lower nonzero threshold.

The built-in [`LogLevel.values`](#levelvalues) enumeration is readonly and is not a custom-level registry. Pass custom levels directly to loggers instead of appending them to that array.

### Adding, removing, and copying configuration

<!-- prettier-ignore-start -->

<!-- example:configuration -->
```javascript
const { defaultLogger, LogLevel, Logger } = require("go-logs");

const logger = new Logger();
const filter = request => typeof request.message === "string";
const handler = request => console.log(request.message);

logger.setName("original").addFilter(filter).addHandler(handler);
const filters = logger.getAllFilters();    // defensive copy
const handlers = logger.getAllHandlers();  // defensive copy
const formatter = logger.getFormatter();  // => null
const name = logger.getName();            // => "original"
const level = logger.getLevel();          // => LogLevel.ALL

const copy = new Logger(logger);           // independent configuration arrays
const same = Logger(logger);               // original instance
copy.setName("copy").setLevel("warn");

logger.removeFilter(filter).removeHandler(handler);
logger.clearFilters().clearHandlers();
defaultLogger;                       // the shared default instance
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

logger.info("first");   // => true; both handlers run
logger.info("second");  // => true; only the second handler runs
```

<!-- prettier-ignore-end -->

Each log call captures its filters, formatter, and handlers before running callbacks. Additions, removals, clearing, or formatter replacement affect subsequent calls—not the current event. A reentrant call is a new call and sees the updated configuration; the outer call keeps its original registrations. Unguarded recursive logging from callbacks is the caller's responsibility.

### LogRequest

<!-- prettier-ignore-start -->

<!-- example:request -->
```javascript
const { LogRequest, LogLevel } = require("go-logs");

const request = new LogRequest({
  message: "hello",
  level: "info",
  params: [42],
  timestamp: "2026-09-18T00:00:00.000Z"
});

request.level === LogLevel.INFO;         // => true
LogRequest(request) === request;      // => true; callable conversion
new LogRequest(request) === request;  // => false; copy construction
```

<!-- prettier-ignore-end -->

The four core own fields are enumerable, nonwritable, and nonconfigurable.
Optional [`loggerName`](#requestloggername) and [`context`](#requestcontext) fields have the same descriptors when present.
Direct construction accepts [`loggerName`](#requestloggername) (string-converted unless nullish) and a
plain-object [`context`](#requestcontext) (copied and shallow-frozen unless nullish). Nullish metadata
is omitted. These field names are reserved; do not use them for unrelated annotations. This is **shallow field protection**, not deep immutability. Object messages and parameter values are neither cloned nor deep-frozen. A callback that mutates the parameter array changes what later callbacks observe.

Logger-created records always contain a resolved [`LogLevel`](#levelvalue-name), an array of parameters (possibly empty), and a numeric timestamp. Directly constructed requests may omit [`message`](#requestmessage), [`level`](#requestlevel), or [`params`](#requestparams); a direct [`params`](#requestparams) value is preserved even when it is not an array. An explicit null level remains null. Timestamp input can be a finite number, valid `Date`, valid date string, or null; omitted timestamps use `Date.now()`. Invalid dates and nonfinite numbers throw `RangeError`; unsupported timestamp types throw `TypeError`.

### Configuration contracts

[`new Logger(options?)`](#loggeroptions) creates a logger. Options are a plain object containing optional `name`, `level`, `transformers`, `filters`, `handlers`, `formatter`, and `context`; nullish constructor arguments use defaults. Null-prototype and cross-realm plain objects are supported. Callback collections must be arrays of functions (nullish means empty); unsupported collections and invalid members throw `TypeError`. An omitted or undefined constructor level defaults to ALL; an explicitly invalid level, including null, throws. Calling [`setLevel()`](#loggersetlevellevel) without a valid argument also throws.

Configure the shared default with [`defaultLogger`](#defaultlogger) and the same instance methods. Named logging functions provide receiver-independent default logging.

[`defaultLogger`](#defaultlogger) is the shared instance, initialized when its root or instance entry loads. It installs its console handler once. Clearing the default logger's handlers is respected and does not silently reinstall output.

### Console routing

<!-- prettier-ignore -->
| Built-in | Value | Name | Default console method |
| --- | ---: | --- | --- |
| [`LogLevel.OFF`](#leveloff) | 0 | `off` | No dispatch. |
| [`LogLevel.ALL`](#levelall) | 1 | `all` | `log` |
| [`LogLevel.TRACE`](#leveltrace) | 100 | `trace` | `trace` |
| [`LogLevel.DEBUG`](#leveldebug) | 200 | `debug` | `debug` |
| [`LogLevel.INFO`](#levelinfo) | 300 | `info` | `info` |
| [`LogLevel.WARN`](#levelwarn) | 400 | `warn` | `warn` |
| [`LogLevel.ERROR`](#levelerror) | 500 | `error` | `error` |
| [`LogLevel.FATAL`](#levelfatal) | 600 | `fatal` | `error` |

Console routing uses the level's name, including named custom levels. Unknown custom names fall back to `console.log`; a missing/noncallable target method also falls back to `console.log`. Methods are looked up at call time and invoked with the selected console as receiver, including when a method accessor replaces the global console. A console supplied after import is used on subsequent calls.

An absent or null console, or the absence of a callable output method, makes the handler a no-op. The global console is checked for availability and then captured; a nullish captured value also disables output. Method lookup and invocation use that captured object. Without output, it does not inspect the message or parameter values. A logging call can still return `true` because the handler ran. Exceptions from console accessors or methods propagate unchanged and stop later handlers. See [Runtime support](../README.md#runtime-support) for the native dependency inventory and optional UMD globals.

### Record fields

These readonly, enumerable fields describe one event. Optional metadata fields appear only when supplied. Direct constructor inputs and logger-created records have the distinctions described in [LogRequest](#logrequest).

### Memory handler contracts

The function returned by [`createMemoryHandler(options?)`](#creatememoryhandleroptions) is an ordinary synchronous handler. Capacity defaults to 100 records and must be an integer from 1 to 4294967295.

Both attached methods are safe to destructure. Capacity limits records, not the bytes held by their payloads.

### Return values and errors

A logging call returns `true` when at least one captured handler is invoked and synchronous dispatch completes. It returns `false` for logger-level severity rejection, global-filter rejection, or no captured handlers. It does not promise that an external sink persisted anything. A handler's return value does not veto delivery.

Invalid per-message levels and global-filter rejection return false. Invalid logger configuration throws `TypeError`. Exceptions from invoked callbacks propagate unchanged and stop later callbacks. A handler failure can occur after an earlier handler has already run; there is no transactional rollback.

Callbacks must be synchronous. Promise/thenable results from lazy factories, transformers, filters, message/output formatters, handlers or output consumers throw `TypeError`; the returned result is observed to prevent an additional unhandled rejection. This includes browser host objects such as `document.all` with a callable `then` member, despite their legacy `typeof` result. Ordinary nonthenable host values retain their identity and filter truthiness. Primitive results do not trigger prototype `then` lookups. Fulfillment payloads are discarded without inspecting nested thenables. Its asynchronous result is not awaited or used, asynchronous side effects are not cancelled, and independent promises created by user callbacks remain their responsibility. The optional [`createAsyncDelivery`](#createasyncdeliverysend-options) adapter admits output synchronously and performs asynchronous sends outside logger dispatch. It has explicit prefix-drain and close operations; no retry or transport flush is provided. The optional memory handler retains already-delivered records; it is not a delivery buffer. TypeScript catches common signature mistakes but does not prove that every callback is synchronous.

For compatibility, configured global transformers, filters and the global message formatter still run after severity acceptance when no handlers are registered; the logging result is then false. A severity-rejected call runs no pipeline callbacks.

## Application recipes

These examples keep application policies outside the logging core. They use the ordinary dispatch pipeline and public APIs.

### Build a record pipeline

Run the six JavaScript blocks in order. They extend the same logger from structured history and console text to JSON output with different fields for each destination.

<!-- record-pipeline:start -->

#### Start with a shared record and two destinations

```javascript
const { Logger, LogLevel, createOutputHandler, createMemoryHandler } = require('go-logs');

const history = createMemoryHandler({ capacity: 20 });

const consoleOutput = createOutputHandler(
  (request) => `[${request.context.service}] ${request.level.name}: ${String(request.message)}`,
  {
    level: LogLevel.WARN,
    consume: (text) => {
      console.log(text);
    }
  }
);

const logger = new Logger({
  name: 'payments',
  level: LogLevel.INFO,
  context: { service: 'checkout', requestId: 'REQ-42' },
  handlers: [history, consoleOutput]
});

logger.info('Order received', { orderId: 'ORD-42' });
logger.warn('Retrying payment', { orderId: 'ORD-42' });
```

Both records enter history with the bound service context. The console handler admits the warning and prints this line.

```text
[checkout] warn: Retrying payment
```

The output consumer receives formatted text. History keeps the original structured messages.

#### Choose another output representation

Add a destination that serialises selected fields as JSON.

```javascript
const jsonLines = [];

logger.addHandler(
  createOutputHandler(
    (request) =>
      JSON.stringify({
        timestamp: request.timestamp,
        severity: request.level.name,
        logger: request.loggerName,
        context: request.context,
        message: request.message,
        params: request.params
      }),
    {
      consume: (json) => {
        jsonLines.push(json);
      }
    }
  )
);

logger.error('Payment failed', { orderId: 'ORD-42' });
```

The new destination receives later events. Its consumer receives one JSON string with the selected fields. The original parameters appear once, inside the JSON.

For a destination that consumes records directly, register an ordinary handler or use explicit identity formatting:

```javascript
const records = [];

logger.addHandler(
  createOutputHandler((request) => request, {
    consume: (record) => {
      records.push(record);
    }
  })
);
```

#### Project a known schema before every destination

A global transformer can replace the message, parameters, context, logger label and application annotations. This projection expects an order event with string `orderId` and `reason` fields.

```javascript
function projectOrder(request) {
  const order = request.params[0];
  if (!order || typeof order !== 'object') {
    throw new TypeError('Expected an order event');
  }
  const orderId = order.orderId;
  const reason = order.reason;
  if (typeof orderId !== 'string' || typeof reason !== 'string') {
    throw new TypeError('Expected string orderId and reason');
  }
  const requestId = request.context && request.context.requestId;
  if (requestId !== undefined && typeof requestId !== 'string') {
    throw new TypeError('Expected a string requestId');
  }
  return {
    level: request.level,
    timestamp: request.timestamp,
    loggerName: 'public-orders',
    message: 'order_failed',
    params: [{ orderId, reason }],
    context: { service: 'checkout', requestId }
  };
}

logger.clearTransformers().addTransformer(projectOrder);
logger.error('Internal payment details', {
  orderId: 'ORD-42',
  reason: 'declined',
  cardNumber: 'PRIVATE-CARD'
});
```

For that event, every destination receives the projected record. The internal message, card number, unselected context fields and unlisted annotations are omitted. The logger's configuration name remains `payments`; the event's label becomes `public-orders`.

The application decides which fields are safe to retain. Transformers run before filters, so this transformer validates the input itself and throws for an unsupported event shape.

#### Narrow one destination's record

Keep `projectOrder` configured globally and add a destination that removes the reason. History and other destinations retain it.

```javascript
const externalLines = [];

logger.addHandler(
  createOutputHandler(
    (request) =>
      JSON.stringify({
        event: request.message,
        order: request.params[0]
      }),
    {
      level: LogLevel.ERROR,
      transformers: [
        (request) =>
          Object.assign({}, request, {
            params: [{ orderId: request.params[0].orderId }]
          })
      ],
      filter: (request) => request.params[0].orderId !== 'TEST-ORDER',
      consume: (json) => {
        externalLines.push(json);
      }
    }
  )
);
```

The local filter, formatter and consumer all receive this narrower record. The local transformation does not replace the record seen by another destination.

#### Keep context and lazy logging

Bind a new request ID and construct the payload after the initial admission checks. The scoped logger copies the configured transformers.

```javascript
const requestLogger = logger.withContext({ requestId: 'REQ-43' });

requestLogger.logLazy(LogLevel.ERROR, () => ({
  message: 'Internal failure',
  params: [{ orderId: 'ORD-43', reason: 'declined' }]
}));
```

The factory runs before content transformations and filters. Whether request context survives depends on the configured projection; `projectOrder` above preserves the approved string request ID and replaces the remaining context.

<!-- record-pipeline:end -->

### Sanitise events before fan-out

Project an explicit application schema before creating a record when every destination must receive sanitised data. Bind only the context fields approved for logging. A message formatter alone cannot sanitize parameters or context.

This example retains an order ID in diagnostic history, while a separate output omits it. The input schema has an application event name and an order with string fields. Choosing which values are safe remains an application decision.

<!-- prettier-ignore-start -->

<!-- example:recipe-sanitization -->
```javascript
const { Logger, LogLevel, createMemoryHandler } = require("go-logs");

const history = createMemoryHandler({ capacity: 20 });
const written = [];
const base = new Logger({
  name: "checkout",
  handlers: [
    history,
    request => written.push({
      severity: request.level.name,
      at: request.timestamp,
      requestId: request.context.requestId,
      event: request.message,
      state: request.params[0].state
    })
  ]
});

function forRequest(context) {
  const scoped = base.withContext({ requestId: context.requestId });
  return function logOrder(level, event) {
    const order = { id: event.order.id, state: event.order.state };
    return scoped.log(level, event.action, order);
  };
}

const input = {
  action: "checkout_started",
  order: { id: "ORD-42", state: "pending", cardNumber: "PRIVATE-CARD" },
  token: "PRIVATE-TOKEN"
};
const logOrder = forRequest({ requestId: "REQ-218", sessionToken: "PRIVATE-SESSION" });
logOrder(LogLevel.INFO, input);                             // => true
history.getRecords()[0].params[0].id;                    // => "ORD-42"
history.getRecords()[0].context.requestId;               // => "REQ-218"
written[0].state;                                        // => "pending"
Object.prototype.hasOwnProperty.call(written[0], "id");  // => false

input.order.state = "completed";
history.getRecords()[0].params[0].state;                 // => "pending"
input.order.cardNumber;                                  // => "PRIVATE-CARD"
```

<!-- prettier-ignore-end -->

The facade copies the selected primitive fields and leaves the application input intact. Both destinations receive the same sanitised event through normal logger dispatch. The output handler then chooses a stricter representation of that event.

For a destination-specific policy, project inside that destination's handler. Other destinations still receive their own inputs, so one sanitised destination does not protect another. See [Message formatting](#message-formatting), [Context ownership](#binding-context-to-related-messages) and [Diagnostic history](#bounded-diagnostic-history).

### Isolate a destination failure

Ordinary callback exceptions propagate and stop later callbacks. An application can isolate one destination and report its failure through a separate callback.

<!-- prettier-ignore-start -->

<!-- example:recipe-failure-isolation -->
```javascript
const { Logger, LogLevel, createHandler, createMemoryHandler } = require("go-logs");

function isolateFailure(handler, reportFailure) {
  return function (request) {
    try {
      return handler.call(this, request);
    } catch (error) {
      reportFailure(error, request);
    }
  };
}

function unavailableDestination(request) {
  throw new Error(this.getName() + ": destination unavailable");
}

const failures = [];
const history = createMemoryHandler();
const destination = createHandler(unavailableDestination, { level: LogLevel.ERROR });
const isolated = isolateFailure(destination, (error, request) => {
  failures.push({ error, request });
});
const logger = new Logger({ name: "checkout", handlers: [isolated, history] });

logger.error("Payment failed");                   // => true
failures[0].error.message;                        // => "checkout: destination unavailable"
history.getRecords()[0].message;                  // => "Payment failed"
history.getRecords()[0] === failures[0].request;  // => true
```

<!-- prettier-ignore-end -->

The wrapper preserves the logger receiver and forwards callback results. Wrapping the complete [`createHandler()`](#createhandlerhandler-options) destination also covers its local filtering, formatting and synchronous-result validation. The reporter receives the original event passed to that wrapper.

Use a synchronous reporting callback and a separate, nonrecursive reporting channel. If the reporter itself throws, that exception propagates and later handlers stop. Isolation does not make asynchronous callbacks supported or roll back earlier output. See [Return values and errors](#return-values-and-errors).

### Hand off asynchronous delivery

For the official bounded adapter, see [`createAsyncDelivery()`](#createasyncdeliverysend-options). The following application-owned recipe illustrates a different pending-only capacity policy; it is not the adapter implementation.

Keep the logger's handler synchronous and enqueue an application-owned snapshot. The application can then await delivery, report failures and drain the queue before shutdown.

This small queue fixture supports ordered draining and concurrent callers sharing one drain. Its pending-item capacity excludes the one item currently being delivered. It copies a specific order schema and uses a synchronous, nonthrowing failure collector.

<!-- prettier-ignore-start -->

<!-- example:recipe-async-delivery -->
```javascript
const { Logger } = require("go-logs");

function createDeliveryQueue(send, reportFailure, capacity) {
  const pending = [];
  let accepting = true;
  let draining = null;

  function enqueue(request) {
    if (!accepting) throw new Error("Queue is closed");
    if (pending.length >= capacity) throw new Error("Queue is full");
    const order = request.params[0];
    pending.push({
      level: request.level.value,
      timestamp: request.timestamp,
      loggerName: request.loggerName,
      requestId: request.context.requestId,
      message: String(request.message),
      order: { id: order.id, state: order.state }
    });
  }

  function drain() {
    if (draining) return draining;
    let finish;
    let fail;
    const completion = new Promise((resolve, reject) => {
      finish = resolve;
      fail = reject;
    });
    // Publish completion before send can re-enter drain.
    draining = completion;
    (async () => {
      try {
        while (pending.length) {
          const entry = pending.shift();
          try {
            await send(entry);
          } catch (error) {
            reportFailure(error, entry);
          }
        }
        // Clear active work before resolving, without an intervening await.
        draining = null;
        finish();
      } catch (error) {
        draining = null;
        fail(error);
      }
    })();
    return completion;
  }

  function close() {
    accepting = false;
    return drain();
  }

  return { enqueue, drain, close };
}

const delivered = [];
const deliveryFailures = [];
const queue = createDeliveryQueue(async entry => {
  if (entry.message === "Payment failed") throw new Error("Destination unavailable");
  delivered.push(entry);
}, (error, entry) => {
  deliveryFailures.push({ error, entry });
}, 2);
const logger = new Logger({
  name: "checkout",
  context: { requestId: "REQ-218" },
  handlers: [queue.enqueue]
});
const order = { id: "ORD-42", state: "pending" };

async function runDelivery() {
  logger.info("Checkout started", order);  // => true
  logger.error("Payment failed", order);   // => true
  delivered.length;                        // => 0
  order.state = "completed";

  logger.removeHandler(queue.enqueue);
  await queue.close();
  delivered.length;                        // => 1
  delivered[0].order.state;                // => "pending"
  deliveryFailures[0].entry.message;       // => "Payment failed"
  logger.info("Handler removed", order);   // => false
}

runDelivery().catch(error => console.error(error));
```

<!-- prettier-ignore-end -->

The logging result confirms synchronous dispatch, while [`queue.close()`](#deliveryclose) completes after the queue has attempted its deliveries. Inspect the application's failure channel for unsuccessful deliveries. Queue-full or closed enqueueing throws synchronously; the ordinary logger error policy applies.

Removing the handler does not close or drain its resource. This example unregisters it before closing, and the copied primitive fields are independent of later order mutation. Choose a schema, capacity, backpressure and shutdown policy for your application. This fixture provides no retry or durability guarantee, and record capacity does not bound payload bytes. See [Dispatch results](#return-values-and-errors) and [History ownership](#bounded-diagnostic-history).

## TypeScript

See the [compiler requirements and verified matrix](../README.md#typescript). TypeScript 7 consumers use Node16/NodeNext or Bundler resolution because legacy Node10 resolution was removed. This does not raise the library's TypeScript 4.3.5 minimum for compilers that provide legacy resolution.

Declarations cover the package root, every public function subpath, and the legacy source entries. `LoggingRequest` describes stronger guarantees for logger-created records; manually constructed [`LogRequest`](#logrequestdata) fields may be omitted. Complete inferred constructor inputs also preserve those guarantees for handlers, while partial, nullable, widened or explicitly generic inputs retain conservative field types. Inferred request-input unions preserve each branch's message and parameter types, including differently shaped object messages. No TypeScript runtime dependency is required. Callback types catch common signature mistakes but cannot prove synchronous execution.

[`Logger`](#loggeroptions) construction accepts readonly transformer, filter and handler arrays and copies them. The existing [`LoggerOptions`](#loggeroptions) filter/handler fields remain mutable for callers that edit options before construction.

[`createHandler`](#createhandlerhandler-options) preserves the receiver requirements of its handler, filter and formatter. A wrapper around predeclared receiver-free or bound callbacks can be called directly, including `createHandler(createMemoryHandler())`. Receiver-dependent wrappers must be called with an appropriate receiver; optional or union-valued callbacks retain any possible requirement. `LogHandler<Receiver>`, `LogFilter<Receiver>`, `LogFormatter<Receiver>` and `HandlerOptions<Receiver>` support explicit custom receivers and default to [`Logger`](#loggeroptions).

Inline callbacks retain the contextual [`Logger`](#loggeroptions) receiver used by existing logging examples, even when their bodies do not use `this`. For a directly called wrapper, use predeclared receiver-free callbacks or annotate inline callbacks with `this: void`. An explicit `this: undefined` remains distinct: use `.call(undefined, request)`. Widening a callback or its options to a logger-dependent type intentionally loses receiver-free precision; the declarations cannot recover requirements erased by a caller's annotation.

When mapping input data, use `inputs.map(data => LogRequest(data))` to preserve payload inference. Passing the callable/constructable [`LogRequest`](#logrequestdata) directly to `map` produces `LogRequest<unknown, unknown>[]`; TypeScript does not contextually infer the hybrid factory and constructor. Both forms validate the request input fields.

```typescript
import { LogRequest } from 'go-logs';
const records = [{ message: 'ready', params: [1] }].map((data) => LogRequest(data));
const message: string | undefined = records[0]?.message;
const params: number[] | undefined = records[0]?.params;
```

The [focused entries](../README.md#function-subpaths) expose the same types as their package-root exports, including the [`defaultLogger`](#defaultlogger) instance. With legacy `moduleResolution: node`, use default imports with `esModuleInterop: true` as shown below. For CommonJS output, import-equals also works without interop, for example `import info = require('go-logs/info')`. Named imports from the package root work in legacy resolution as well.

```typescript
import Logger from 'go-logs/Logger';
import createMemoryHandler from 'go-logs/createMemoryHandler';

const history = createMemoryHandler();
const logger = new Logger({ handlers: [history] });
logger.info('ready');
```

In a native ESM file, such as `.mts`, `Node16` or `NodeNext` module resolution also supports named function-subpath imports. ESM bundlers can use `Bundler` resolution. Legacy Node resolution does not resolve these named subpath exports, even when preserving ESM output.

<!-- typescript:esm -->

```typescript
import { info } from 'go-logs/info';

info('ready');
```

### Import compatibility

A default import from the package root exposes the full API namespace. Logging functions follow the [default logger](#defaultlogger)'s current configuration.

<!-- prettier-ignore-start -->

<!-- example:esm -->
```javascript
import goLogs from "go-logs";

goLogs.info("Service started");
goLogs.debug("Request received", { id: 1 });
goLogs.warn("Connection is slow");
goLogs.error("Request failed");
```

<!-- prettier-ignore-end -->

Source entries export their primary value as the default export: a constructor, function, or the [`defaultLogger`](#defaultlogger) instance. Import the severity constructor as [`LogLevel`](#levelvalue-name); logging functions and the default instance are separate exports. Import them from the package root or their focused entries.

<!-- prettier-ignore-start -->

<!-- example:esm-focused -->
```javascript
import info from "go-logs/info";
import debug from "go-logs/debug";
import warn from "go-logs/warn";
import error from "go-logs/error";

info("Service started");
debug("Request received", { id: 1 });
warn("Connection is slow");
error("Request failed");
```

<!-- prettier-ignore-end -->

### Manual construction

Use `new Logger(options)` for ordinary construction. `Logger(existingLogger)` reuses the supplied instance, while `new Logger(existingLogger)` copies its configuration. `LogRequest(existingRequest)` reuses the record and `new LogRequest(existingRequest)` creates a shallow copy. `LogLevel(existingLevel)` reuses the level, while `new LogLevel(existingLevel)` throws `TypeError`. See the [constructor contracts](#constructors) for validation and identity guarantees.

## Performance

Severity checks avoid allocating custom [`LogLevel`](#levelvalue-name) objects for rejected calls. Empty pipelines return before allocating a record or sampling the clock. Configured global transformers, filters and the global message formatter still run after severity acceptance when no handlers are registered; the logging result is then `false`. Registration arrays use copy-on-write snapshots so reentrant logging observes a consistent pipeline.

Name/context metadata adds record fields; context containers are copied and frozen when bound. Message formatting creates a replacement record when the message changes. A transformer returning different replacement data creates a canonical replacement record even when its message is unchanged. Output formatting returns an output value without replacing the record; allocations inside the formatter depend on application code. Memory insertion is constant-time; snapshots copy retained references in insertion order. Capacity bounds records, not bytes held by their payloads. Already ordered histories use native array copying; wrapped histories copy two spans.

Repeatable synthetic benchmarks cover core logging, lazy factories, context, local handlers and memory snapshots. Run them separately from tests and coverage, and write results outside the checkout:

```sh
npm run benchmark
npm run benchmark -- --baseline /path/to/previous/go-logs --output /path/to/temporary/results.json
npm run benchmark:api
```

See the [benchmark guide](https://github.com/fishgoldworks/go-logs/blob/master/benchmarks/README.md) for comparison settings and limitations. Measurements exclude real console, file and network I/O and are not application-throughput guarantees. Use matching source or bundle entry points for comparisons.

Keep configuration changes outside hot loops, reuse explicit custom [`LogLevel`](#levelvalue-name) objects when practical, and use [`isLevelEnabled(level)`](#loggerislevelenabledlevel) or [`logLazy(level, factory)`](#loggerloglazylevel-factory) for expensive payloads. Lazy logging is not promised to outperform an explicit guard. Neither [`isLevelEnabled()`](#loggerislevelenabledlevel) nor a logger with no handlers guarantees delivery.

The output pipeline types are [`LogTransformer<Receiver>`](#record-transformations-and-output-consumption), [`LogReplacementInput`](#record-transformations-and-output-consumption), [`LogOutputFormatter<Output, Receiver>`](#createoutputhandlerformatter-options), [`LogConsumer<Output, Receiver>`](#createoutputhandlerformatter-options) and [`OutputHandlerOptions<Output, Receiver>`](#createoutputhandlerformatter-options). Formatter-first inference couples output to consumption, including generic wrappers and custom/bound receivers. Runtime validation remains authoritative for synchronous results, own fields, plain context and original [`LogLevel`](#levelvalue-name)/time identity.
