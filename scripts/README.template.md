# Go Logs

**Log application events with severity filtering, context and custom handlers.**

[![Source line coverage](https://img.shields.io/badge/coverage-100%25-brightgreen.svg)](#development)
[![Documentation](https://img.shields.io/badge/docs-{{DOCS_PERCENTAGE}}%25-{{DOCS_COLOUR}}.svg)](docs/API.md)

- **Version:** [{{VERSION}}](CHANGELOG.md)
- **Licence:** [{{LICENSE}}](LICENSE.md)

Log messages, errors and data to the console or custom handlers. Add context, filter and transform records, and format output for each destination. Optional helpers keep recent records in memory or queue asynchronous delivery.

The [default logger](docs/API.md#defaultlogger) initially has one console handler; independent loggers start without handlers. Logging calls are synchronous. A `true` result means a handler ran and dispatch completed; it does not guarantee delivery or persistence.

No runtime dependencies. TypeScript declarations included.

**[View full API documentation](docs/API.md)**

## Contents

{{TOC}}

## Installation

Using npm:

```sh
npm install go-logs
```

Using Yarn:

```sh
yarn add go-logs
```

### Runtime support

<!-- prettier-ignore -->
| Environment | Requirement |
| --- | --- |
| CommonJS | Node.js 8.0.0 or later. |
| ES modules | Node.js 14.13.0 or later, or Node.js 12.x from 12.20.0, for default and named imports from the package root and function subpaths through CommonJS interoperability. |
| Browser | Self-contained UMD bundles for browsers and workers require ES2017 syntax and the native APIs below. They expose `goLogs` as a global. |

- **Native APIs.** Level lookup uses `Map`, context identity uses `WeakSet`, context copying uses `Reflect.ownKeys`, and callback and console invocation use `Reflect.apply`. Other dependencies include `Object.assign`, `Object.is`, object descriptor methods including `Object.getOwnPropertyDescriptors`, `Number.isFinite`, `Number.isInteger`, and standard object, array, date and iteration operations. Contexts and record annotations preserve native symbol keys. The package has no direct dependency on `Set` or `WeakMap`.
- **Promise APIs.** The package uses `Promise.resolve` and promise `.catch` to observe unsupported asynchronous callback results. The optional [`createAsyncDelivery`](docs/API.md#createasyncdeliverysend-options) factory captures a native Promise constructor, `Promise.resolve` and `Promise.prototype.then` when called. Missing capabilities cause that call to fail with an error. Package loading and unrelated synchronous logging still work. The factory needs no `finally`, `allSettled`, `AggregateError`, `queueMicrotask`, `AbortController` or `structuredClone`.
- **Native ES module loader.** Node.js requires `Promise.prototype.then` for native ES module loading, and Node.js 12 and 14 also require `Promise.resolve` while building the dependency graph.
- **Browser checks.** Fresh browser, CommonJS and VM loads check each missing Promise method on its own and both together. Native ES module checks cover the other absent-capability cases.
- **Console fallback.** The console object and its output methods are optional. Imports succeed without them. The logger resolves a supplied console at call time, uses `console.log` when a severity method is unavailable and does nothing when no output method is available.
- **UMD globals.** The bundle looks for `globalThis`, then `self`, then top-level `this`. It can run without `window` or `document`.
- **Polyfills.** The package installs no global polyfills.

See [Development](#development) for contributor requirements.

## Usage

### ES modules

<!-- prettier-ignore-start -->

<!-- example:esm-named -->
```javascript
import { info, debug, warn, error } from "go-logs";

info("Service started");
debug("Request received", { id: 1 });
warn("Connection is slow");
error("Request failed");
```

<!-- prettier-ignore-end -->

### CommonJS

<!-- prettier-ignore-start -->

<!-- example:cjs-named -->
```javascript
const { info, debug, warn, error } = require("go-logs");

info("Service started");
debug("Request received", { id: 1 });
warn("Connection is slow");
error("Request failed");
```

<!-- prettier-ignore-end -->

These functions follow the shared [default logger](docs/API.md#defaultlogger)'s current configuration. It initially enables all levels and has one console handler. [Set a minimum level](#configure-the-shared-default-logger) to hide debug messages.

### Function subpaths

Import logging functions such as [`info`](docs/API.md#loggerinfomessage-params) directly when you only need individual levels.

<!-- prettier-ignore-start -->

<!-- example:cjs-focused -->
```javascript
const info = require("go-logs/info");
const debug = require("go-logs/debug");
const warn = require("go-logs/warn");
const error = require("go-logs/error");

info("Service started");
debug("Request received", { id: 1 });
warn("Connection is slow");
error("Request failed");
```

<!-- prettier-ignore-end -->

Subpaths also support default and named ES module imports. See [import options](docs/API.md#import-compatibility) and [TypeScript](#typescript).

### Browser

- [Minified bundle](https://cdn.jsdelivr.net/npm/{{NAME}}@{{VERSION}}/dist/go-logs.min.js)
- [Readable bundle](https://cdn.jsdelivr.net/npm/{{NAME}}@{{VERSION}}/dist/go-logs.js)

Both bundles expose [`goLogs`](docs/API.md#api-summary) when loaded with a script tag.

<!-- prettier-ignore -->
```html
<script src="https://cdn.jsdelivr.net/npm/{{NAME}}@{{VERSION}}/dist/go-logs.min.js"></script>
<script>
  const { info, debug, warn, error } = goLogs;

  info("Service started");
  debug("Request received", { id: 1 });
  warn("Connection is slow");
  error("Request failed");
</script>
```

Both bundles support CommonJS and AMD loaders and include source maps and licence notices.

Exports-only loaders expose `exports.goLogs`.

## Common tasks

<!-- prettier-ignore -->
| Task | API |
| --- | --- |
| [Configure the shared default logger](#configure-the-shared-default-logger) | [`defaultLogger`](docs/API.md#defaultlogger), [`setLevel()`](docs/API.md#loggersetlevellevel), [`info()`](docs/API.md#loggerinfomessage-params) |
| [Configure application logging](#configure-application-logging) | [`Logger`](docs/API.md#loggeroptions), [`LogLevel`](docs/API.md#levelvalue-name), [`consoleHandler()`](docs/API.md#consolehandlerrequest) |
| [Handle structured records directly](#handle-structured-records-directly) | [`LogRequest`](docs/API.md#logrequestdata), [`addHandler()`](docs/API.md#loggeraddhandlerhandler), [`removeHandler()`](docs/API.md#loggerremovehandlerhandler) |
| [Filter events by content](#filter-events-by-content) | [`filters`](docs/API.md#loggeroptions) |
| [Attach a request ID to related log records](#attach-a-request-id-to-related-log-records) | [`withContext()`](docs/API.md#loggerwithcontextcontext) |
| [Keep the latest log records](#keep-the-latest-log-records) | [`createMemoryHandler()`](docs/API.md#creatememoryhandleroptions), [`getRecords()`](docs/API.md#memorygetrecords) |
| [Route messages to destinations](#route-messages-to-destinations) | [`createHandler()`](docs/API.md#createhandlerhandler-options), [`consoleHandler()`](docs/API.md#consolehandlerrequest), [`createMemoryHandler()`](docs/API.md#creatememoryhandleroptions) |
| [Redact a sensitive context field](#redact-a-sensitive-context-field) | [`transformers`](docs/API.md#loggeroptions) |
| [Produce JSON output](#produce-json-output) | [`createOutputHandler()`](docs/API.md#createoutputhandlerformatter-options) |
| [Choose when to build a message](#choose-when-to-build-a-message) | [`isLevelEnabled()`](docs/API.md#loggerislevelenabledlevel), [`logLazy()`](docs/API.md#loggerloglazylevel-factory) |
| [Log at a custom severity](#log-at-a-custom-severity) | [`LogLevel`](docs/API.md#levelvalue-name), [`setLevel()`](docs/API.md#loggersetlevellevel), [`log()`](docs/API.md#loggerloglevel-message-params) |
| [Send log output asynchronously](#send-log-output-asynchronously) | [`createOutputHandler()`](docs/API.md#createoutputhandlerformatter-options), [`createAsyncDelivery()`](docs/API.md#createasyncdeliverysend-options), [`drain()`](docs/API.md#deliverydrain) |
| [Inspect delivery failures at shutdown](#inspect-delivery-failures-at-shutdown) | [`close()`](docs/API.md#deliveryclose) |
| [Protect sensitive data and isolate failures](#protect-sensitive-data-and-isolate-failures) | [`withContext()`](docs/API.md#loggerwithcontextcontext), [`createHandler()`](docs/API.md#createhandlerhandler-options) |

### Configure the shared default logger

Use named logging functions for a simple application-wide console logger. Set its threshold through [`defaultLogger`](docs/API.md#defaultlogger). Additional arguments remain separate values; an `Error` can be the message.

<!-- prettier-ignore-start -->

<!-- example:configured-default -->
```javascript
const { defaultLogger, LogLevel, info, debug, warn, error } = require("go-logs");

defaultLogger.setLevel(LogLevel.INFO);

info("Order accepted", { orderId: "ORD-1042" });              // => true
debug("Request details");                                     // => false
warn("Payment retry required");                               // => true
error(new Error("Payment failed"), { orderId: "ORD-1042" });  // => true

defaultLogger.setLevel(LogLevel.OFF);
info("Logging is disabled");                                  // => false
```

<!-- prettier-ignore-end -->

[`debug()`](docs/API.md#loggerdebugmessage-params) is below the [`INFO`](docs/API.md#levelinfo) threshold, and [`OFF`](docs/API.md#leveloff) disables subsequent calls. [`fatal()`](docs/API.md#loggerfatalmessage-params) logs at the highest built-in severity; it does not terminate the process. A browser script can destructure these same exports from `goLogs`.

### Configure application logging

Independent loggers start with no handlers. Register a destination such as [`consoleHandler`](docs/API.md#consolehandlerrequest) when creating one.

<!-- prettier-ignore-start -->

<!-- example:application-logger -->

```javascript
const { Logger, LogLevel, consoleHandler } = require("go-logs");

const logger = new Logger({
  name: "checkout",
  level: LogLevel.INFO,
  handlers: [consoleHandler]
});
logger.info("Checkout started", { orderId: "ORD-1042" });  // => true
logger.debug("Request details");                           // => false
```

<!-- prettier-ignore-end -->

Callbacks run during the logging call. A callback exception propagates and stops later callbacks, after earlier handlers may have run. Returning a promise or thenable throws `TypeError`. Asynchronous work started by the callback can continue. See [Return values and errors](docs/API.md#return-values-and-errors).

Instance methods act on their owning logger. Named logging functions use the shared default logger, configured through [`defaultLogger`](docs/API.md#defaultlogger). A root default import and the legacy source paths are also supported. See [Import compatibility](docs/API.md#import-compatibility).

### Handle structured records directly

A plain synchronous handler receives the structured record without an output formatter. Use [`addHandler()`](docs/API.md#loggeraddhandlerhandler) and [`removeHandler()`](docs/API.md#loggerremovehandlerhandler) with the same function to attach or detach a destination:

<!-- prettier-ignore-start -->

<!-- example:direct-handler -->
```javascript
const { Logger } = require("go-logs");

const records = [];
const collect = record => { records.push(record); };
const logger = new Logger();

logger.info("No destination yet");                       // => false
logger.addHandler(collect);
logger.info("Order accepted", { orderId: "ORD-1042" });  // => true
logger.removeHandler(collect);
logger.info("Destination detached");                     // => false
records.length;                                          // => 1
records[0].message;                                      // => "Order accepted"
records[0].params[0].orderId;                            // => "ORD-1042"
```

<!-- prettier-ignore-end -->

The example retains records in an array. Use [`createMemoryHandler()`](docs/API.md#creatememoryhandleroptions) when you want bounded diagnostic history, or [`createOutputHandler()`](docs/API.md#createoutputhandlerformatter-options) when a destination needs a separate output representation.

### Filter events by content

Use [`addFilter()`](docs/API.md#loggeraddfilterfilter) or the constructor's [`filters`](docs/API.md#loggeroptions) option when a message should be excluded from every destination. Each filter must return a boolean; a rejected record skips all handlers.

<!-- prettier-ignore-start -->

<!-- example:content-filter -->
```javascript
const { Logger, createMemoryHandler } = require("go-logs");

const history = createMemoryHandler({ capacity: 10 });
const logger = new Logger({
  filters: [record => record.message !== "Health check"],
  handlers: [history]
});

logger.info("Health check");       // => false
logger.info("Order accepted");     // => true
history.getRecords().length;       // => 1
history.getRecords()[0].message;   // => "Order accepted"
```

<!-- prettier-ignore-end -->

Use a destination's local [`filter`](docs/API.md#per-destination-filtering-and-formatting) when only that destination should skip an event. See [global filtering](docs/API.md#loggeraddfilterfilter) and [destination options](docs/API.md#per-destination-filtering-and-formatting).

<a name="bind-context-and-retain-history"></a>

### Attach a request ID to related log records

Call [`withContext()`](docs/API.md#loggerwithcontextcontext) once per request and use the returned logger for that request's events. The same handler can read the ID from each record's context.

<!-- prettier-ignore-start -->

<!-- example:request-context -->
```javascript
const { Logger } = require("go-logs");

const events = [];
const logger = new Logger({
  handlers: [record => { events.push(`${record.context.requestId}: ${record.message}`); }]
});
const firstRequest = logger.withContext({ requestId: "REQ-218" });
const secondRequest = logger.withContext({ requestId: "REQ-219" });

firstRequest.info("Checkout started");   // => true
secondRequest.info("Checkout started");  // => true
firstRequest.info("Order confirmed");    // => true
events[0];                                // => "REQ-218: Checkout started"
events[1];                                // => "REQ-219: Checkout started"
events[2];                                // => "REQ-218: Order confirmed"
```

<!-- prettier-ignore-end -->

The scoped logger copies its configuration at binding time. See [context ownership](docs/API.md#binding-context-to-related-messages) for what the loggers share.

### Keep the latest log records

Use [`createMemoryHandler()`](docs/API.md#creatememoryhandleroptions) with a capacity equal to the number of records you want to keep. When the handler reaches capacity, it replaces the oldest record.

<!-- prettier-ignore-start -->

<!-- example:bounded-history -->
```javascript
const { Logger, createMemoryHandler } = require("go-logs");

const history = createMemoryHandler({ capacity: 2 });
const logger = new Logger({ handlers: [history] });

logger.info("Checkout started");
logger.info("Payment authorised");
logger.info("Order confirmed");

const recent = Array.from(history.getRecords(), record => record.message);
recent;  // => ["Payment authorised", "Order confirmed"]
```

<!-- prettier-ignore-end -->

[`getRecords()`](docs/API.md#memorygetrecords) returns a new array in insertion order. See [bounded diagnostic history](docs/API.md#bounded-diagnostic-history) for capacity, shared references and cleanup.

### Route messages to destinations

Use [`createHandler()`](docs/API.md#createhandlerhandler-options) to apply a threshold or message-formatting policy to one destination.

<!-- prettier-ignore-start -->

<!-- example:destination-routing -->
```javascript
const { Logger, LogLevel, consoleHandler, createHandler, createMemoryHandler } = require("go-logs");

const history = createMemoryHandler({ capacity: 20 });
const logger = new Logger({
  level: LogLevel.INFO,
  handlers: [
    consoleHandler,
    createHandler(history, { level: LogLevel.WARN })
  ]
});

logger.info("Checkout started");         // => true
logger.warn("Payment retry required");   // => true
history.getRecords().length;             // => 1
history.getRecords()[0].message;         // => "Payment retry required"
```

<!-- prettier-ignore-end -->

The console receives both messages, while history retains the warning. The logger's global threshold applies first, so a destination cannot recover an event rejected globally. See [Destination options and ordering](docs/API.md#per-destination-filtering-and-formatting).

<a name="transform-records-and-format-output"></a>

### Redact a sensitive context field

Use logger [`transformers`](docs/API.md#loggeroptions) to remove a known field from the shared record before filters or handlers receive it. This transformer copies the context and removes the session token.

<!-- prettier-ignore-start -->

<!-- example:redact-context-field -->
```javascript
const { Logger } = require("go-logs");

const records = [];
const logger = new Logger({
  context: { service: "checkout", sessionToken: "private-token" },
  transformers: [record => {
    const context = Object.assign({}, record.context);
    delete context.sessionToken;
    return Object.assign({}, record, { context });
  }],
  handlers: [record => { records.push(record); }]
});

logger.info("Order accepted", { orderId: "ORD-1042" });  // => true
const [record] = records;
"sessionToken" in record.context;                        // => false
record.context.service;                                  // => "checkout"
record.message;                                          // => "Order accepted"
record.params[0].orderId;                                 // => "ORD-1042"
```

<!-- prettier-ignore-end -->

The example targets only `context.sessionToken`. See the [record replacement rules](docs/API.md#record-transformations-and-output-consumption) and the [record pipeline walkthrough](docs/API.md#build-a-record-pipeline) for shared and destination-specific transformations.

### Produce JSON output

Use [`createOutputHandler()`](docs/API.md#createoutputhandlerformatter-options) to serialize records and give a string to your destination. Project error fields explicitly: JSON does not automatically include an `Error`'s message and stack.

<!-- prettier-ignore-start -->

<!-- example:json-output -->
```javascript
const { Logger, createOutputHandler } = require("go-logs");

const lines = [];
const output = createOutputHandler(record => JSON.stringify({
  timestamp: record.timestamp,
  level: record.level.name,
  logger: record.loggerName,
  context: record.context,
  message: record.message instanceof Error ? record.message.message : record.message,
  error: record.message instanceof Error
    ? { name: record.message.name, stack: record.message.stack }
    : undefined,
  params: record.params
}), {
  consume: text => { lines.push(text); }
});
const logger = new Logger({ name: "checkout", handlers: [output] })
  .withContext({ requestId: "REQ-218" });

logger.error(new Error("Payment failed"), { orderId: "ORD-1042" });  // => true

const event = JSON.parse(lines[0]);

event.message;                                                       // => "Payment failed"
event.level;                                                         // => "error"
event.logger;                                                        // => "checkout"
event.context.requestId;                                             // => "REQ-218"
event.params[0].orderId;                                             // => "ORD-1042"
event.error.name;                                                    // => "Error"
event.error.stack.includes("Payment failed");                        // => true
typeof event.timestamp;                                              // => "number"
```

<!-- prettier-ignore-end -->

The example stores serialized records in an array; replace the consumer with your destination. Serialization policy belongs to the application, including cycle/BigInt handling and secret removal. See [sanitising before fan-out](docs/API.md#sanitise-events-before-fan-out).

### Choose when to build a message

[`isLevelEnabled(level)`](docs/API.md#loggerislevelenabledlevel) checks severity only. Use [`logLazy(level, factory)`](docs/API.md#loggerloglazylevel-factory) to build a synchronous `{ message, params? }` payload after initial severity and empty-pipeline checks. Content filters and local destinations can still reject it afterwards. See [Lazy logging](docs/API.md#lazy-logging).

<!-- prettier-ignore-start -->

<!-- example:lazy-message -->
```javascript
const { Logger, LogLevel, createMemoryHandler } = require("go-logs");

const history = createMemoryHandler();
const logger = new Logger({ level: LogLevel.INFO, handlers: [history] });
let prepared = 0;
const prepare = () => {
  prepared += 1;
  return { message: "Order details", params: [{ orderId: "ORD-1042" }] };
};

logger.isLevelEnabled(LogLevel.DEBUG);       // => false
logger.logLazy(LogLevel.DEBUG, prepare);     // => false
prepared;                                    // => 0
logger.logLazy(LogLevel.INFO, prepare);      // => true
prepared;                                    // => 1
history.getRecords()[0].params[0].orderId;   // => "ORD-1042"
```

<!-- prettier-ignore-end -->

<a name="choose-a-severity-threshold"></a>

### Log at a custom severity

Create a [`LogLevel`](docs/API.md#levelvalue-name) with a numeric value and a name, then pass it to [`log()`](docs/API.md#loggerloglevel-message-params). The example puts `NOTICE` between [`INFO`](docs/API.md#levelinfo) and [`WARN`](docs/API.md#levelwarn), so changing the threshold to [`INFO`](docs/API.md#levelinfo) admits it.

<!-- prettier-ignore-start -->

<!-- example:custom-severity -->
```javascript
const { Logger, LogLevel, createMemoryHandler } = require("go-logs");

const NOTICE = LogLevel(350, "notice");
const history = createMemoryHandler();
const logger = new Logger({ level: LogLevel.WARN, handlers: [history] });

logger.log(NOTICE, "Order awaiting review");   // => false
logger.setLevel(LogLevel.INFO);
logger.log(NOTICE, "Order awaiting review");   // => true
history.getRecords()[0].level === NOTICE;      // => true
```

<!-- prettier-ignore-end -->

See [custom levels and navigation](docs/API.md#custom-levels-and-navigation) for the built-in levels and threshold rules.

<a name="optional-asynchronous-delivery"></a>

### Send log output asynchronously

Format the record with [`createOutputHandler()`](docs/API.md#createoutputhandlerformatter-options) and queue the result for a sender with [`createAsyncDelivery()`](docs/API.md#createasyncdeliverysend-options). Logging queues output synchronously. The adapter calls the sender later, one output at a time.

<!-- prettier-ignore-start -->

<!-- example:queued-delivery -->
```javascript
const { Logger, createAsyncDelivery, createOutputHandler } = require("go-logs");

const delivered = [];
const delivery = createAsyncDelivery(async text => {
  delivered.push(text);
});
const output = createOutputHandler(record => String(record.message), {
  consume: delivery.consume
});
const logger = new Logger({ handlers: [output] });

logger.info("ready");          // => true
logger.info("finished");       // => true
delivered.length;              // => 0

delivery.drain().then(report => {
  report.succeeded;            // => 2
  delivered;                   // => ["ready", "finished"]
  logger.removeHandler(output);
  return delivery.close();
}).then(report => {
  report.failed;                  // => 0
  logger.info("after shutdown");  // => false
});
```

<!-- prettier-ignore-end -->

[`drain()`](docs/API.md#deliverydrain) waits for the outputs accepted by the time you call it. At shutdown, detach the output handler from every logger that uses the queue before calling [`close()`](docs/API.md#deliveryclose). See the [queue capacity and sender contract](docs/API.md#createasyncdeliverysend-options) for admission errors, snapshots and sender completion.

### Inspect delivery failures at shutdown

After stopping the producers, await [`close()`](docs/API.md#deliveryclose) and check the report. It fulfills even when a send fails. The `failed` count and `lastFailure` give the number of failures and the latest failure's reason.

<!-- prettier-ignore-start -->

<!-- example:queued-failure -->
```javascript
const { createAsyncDelivery } = require("go-logs");

const failure = new Error("Destination unavailable");
const delivery = createAsyncDelivery(() => Promise.reject(failure));

delivery.consume("ready");
delivery.close().then(report => {
  report.accepted;                         // => 1
  report.succeeded;                        // => 0
  report.failed;                           // => 1
  report.lastFailure.reason === failure;   // => true
});
```

<!-- prettier-ignore-end -->

See [async delivery lifecycle and ownership](docs/API.md#async-delivery-members) for report details and shutdown when loggers share a queue.

### Protect sensitive data and isolate failures

Select the fields your application allows in logs before building an event. See [sanitising events before every destination](docs/API.md#sanitise-events-before-fan-out).

A synchronous callback exception stops dispatch. Wrap the complete destination pipeline to cover local transformation, filtering and output formatting. See [isolating one destination's failure](docs/API.md#isolate-a-destination-failure) and [inspecting asynchronous delivery failures](#inspect-delivery-failures-at-shutdown).

## Architecture

### Shared logger pipeline

Global transformers shape the structured record before global filters inspect it. The optional message formatter then replaces only the message. Each configured handler receives the resulting shared record.

![Shared logger pipeline from severity admission through record creation, global transformers, filters and message formatting to sequential record, memory and output handlers](docs/logger-pipeline.png)

The branches illustrate possible destinations; handlers run synchronously in registration order. An exception stops later callbacks, and earlier side effects remain. The diagram shows a configured pipeline: an entirely empty pipeline returns false without creating a record. For [`logLazy()`](docs/API.md#loggerloglazylevel-factory), configuration and metadata are captured before the factory runs. After severity admission and the empty-pipeline check, its payload is obtained before the record is constructed.

### Output-handler pipeline

An output handler adds destination-local rules. Its output formatter produces a value for the output consumer; it does not replace the record's message.

![Output-handler pipeline with local severity, transformers and filtering, then output formatting and consumption of the output together with the final local record](docs/output-handler-pipeline.png)

Local rejection skips this destination while dispatch continues to later handlers. The consumer receives both the formatted output and the final local record; its ordinary return value is ignored. The dashed edge carries that record as data. The output formatter runs first, followed by one consumer invocation. A local replacement leaves other destinations' records unchanged. Nested values remain shared unless the application copies or projects them.

## API summary

See the **[full API documentation](docs/API.md)** for parameters, return values, errors and examples.

{{API_SUMMARY}}

## Behaviour

### Interpret the dispatch result

A logging call returns `true` when at least one captured handler runs and synchronous dispatch completes. A registered console handler can run with no available console method, and a destination wrapper can reject an event locally. Both cases can return `true` without visible output. Logger-level severity rejection, global-filter rejection, or having no captured handlers returns `false`. See [Return values and errors](docs/API.md#return-values-and-errors).

### Format messages and choose output

A message formatter returns a replacement message and preserves the record's other fields, including its current parameters and context. A returned object becomes the message value. Output formatters produce separate values for consumers. A handler that embeds parameters into the message should choose its output arguments deliberately to avoid displaying them twice. See [JSON output](#produce-json-output).

Global severity admission, record transformations, filters and message formatting precede dispatch to destinations. A [`createHandler`](docs/API.md#createhandlerhandler-options) destination then applies its local severity, filter and message formatter before its underlying handler. Local message formatters inspect a record containing the globally formatted message; the output-handler stages are shown above. Parameters contain the event's additional values, while context contains metadata bound to the logger. Object parameters stay in [`params`](docs/API.md#requestparams) and are not merged into context. See [Message formatting](docs/API.md#message-formatting) and [Per-destination filtering and formatting](docs/API.md#per-destination-filtering-and-formatting).

## TypeScript

TypeScript declarations are included; no separate `@types` package is required.

Declarations cover the root, public function subpaths and legacy source entries. Logger-dispatched record callbacks receive a [`LoggingRequest`](docs/API.md#typescript) with a resolved [`LogLevel`](docs/API.md#levelvalue-name), parameter array and numeric timestamp. Manual [`LogRequest`](docs/API.md#logrequestdata) construction has weaker field guarantees. Output consumers receive the formatted value and final local record. The formatter's result must fit the destination type, such as [`LogConsumer<string>`](docs/API.md#typescript). Callback signatures describe receivers and synchronous results. Lazy factories receive no arguments and return the payload used to construct a record.

Consumer declarations require TypeScript 4.3.5 or later. Node16 and NodeNext resolution require TypeScript 4.7 or later. Bundler resolution requires TypeScript 5.0 or later.

With legacy `node` resolution, use default [function-subpath](#function-subpaths) imports with `esModuleInterop: true`, or import-equals for CommonJS output. Named subpath imports require ESM with Node16 or NodeNext resolution, or an ESM bundler with Bundler resolution. On TypeScript 7, use Node16 or NodeNext for Node projects and Bundler for bundler projects.

<!-- prettier-ignore-start -->

<!-- example:typed-output -->
```typescript
import { Logger, createOutputHandler } from "go-logs";
import type { LogConsumer } from "go-logs";

const lines: string[] = [];
const consume: LogConsumer<string> = text => { lines.push(text); };
const logger = new Logger({
  handlers: [createOutputHandler(record => String(record.message), { consume })]
});

logger.info("Order accepted");   // => true
lines[0];                        // => "Order accepted"
```

<!-- prettier-ignore-end -->

See [TypeScript guarantees](docs/API.md#typescript) for inference, optional fields and callback receivers, [import compatibility](docs/API.md#import-compatibility) for supported paths, and [consumer compiler compatibility](https://github.com/fishgoldworks/go-logs/blob/master/CONTRIBUTING.md#consumer-compiler-compatibility) for the tested configurations.

## Performance

Severity rejection and an entirely empty pipeline avoid record allocation and clock sampling. Configured global transformers, filters and the message formatter can still run after severity acceptance when there are no handlers. For expensive payloads, use [`isLevelEnabled(level)`](docs/API.md#loggerislevelenabledlevel) to check severity before doing the work or [`logLazy(level, factory)`](docs/API.md#loggerloglazylevel-factory) to defer it. Measure both forms if the difference matters to your workload.

Keep configuration changes outside hot loops and reuse explicit custom [`LogLevel`](docs/API.md#levelvalue-name) objects where practical. Binding context copies and freezes its container. A changed message or a transformer returning replacement data creates a new record. Memory insertion is constant-time. Taking a snapshot copies retained references, and capacity limits the number of records while payloads can vary in size.

See the [benchmark guide](https://github.com/fishgoldworks/go-logs/blob/master/benchmarks/README.md) for commands, comparison settings and synthetic workloads. Compare matching source or bundle entries. Measurements exclude console, file and network I/O.

## Migration

These changes apply when upgrading from 1.x to 2.0.0.

- Import [`LogLevel`](docs/API.md#levelvalue-name) in place of the root `Level` export or the `go-logs/src/Level` import. Keep the [`level`](docs/API.md#loggeroptions) option and the [`getLevel()`](docs/API.md#loggergetlevel) and [`setLevel()`](docs/API.md#loggersetlevellevel) methods.
- Replace static logging calls on the constructor with named functions such as [`info()`](docs/API.md#loggerinfomessage-params).
- Move static configuration calls and uses of `Logger.getDefault()` to the [`defaultLogger`](docs/API.md#defaultlogger) instance.
- Update record callbacks to receive one [`LogRequest`](docs/API.md#logrequestdata) instead of positional arguments. Return only the new message from a message formatter. Return the current message to preserve it.
- If you adapt application records that used `timeStamp`, use [`timestamp`](docs/API.md#requesttimestamp) in inputs, callbacks, projections, serializers and stored-record readers. Record construction and full transformer replacements reject an own `timeStamp` field.
- Validate configuration and return synchronous results from callbacks. Invalid configuration and Promise or thenable callback results now throw.
- Set up registrations before dispatch if they need to apply to the current event. Changes made during a callback apply to subsequent calls.
- Update standalone browser and worker scripts, exports-only UMD loaders and TypeScript script namespaces to use `goLogs`.

See the [1.x migration guide](docs/migration.md) for examples and compatibility details.

## Development

Use npm for development. Contributor tools require Node.js 22.16.0 or later. Contributor checks use TypeScript {{TYPESCRIPT_VERSION}}. See [Runtime support](#runtime-support) for consumer requirements.

```sh
npm ci
npm run build
npm test
```

Edit `scripts/README.template.md` and `scripts/API.template.md`. `npm run build` regenerates `README.md` and `docs/API.md`, then assembles the consumer package under `package/`, including the browser bundles in `package/dist/`. Use `npm run docs` for documentation-only updates.

Set `GO_LOGS_NODE8` to an exact Node.js 8.0.0 consumer executable to run the standard gate.

```sh
GO_LOGS_NODE8=/path/to/node-8.0.0 npm run verify
```

`npm run verify` checks lint, formatting, generated documentation and examples, source coverage, declarations, build recovery, tooling, package contents and installed consumers. `npm run verify:all` uses the same runtime setting and adds Chromium, Firefox and WebKit checks against the same archive, including both bundles and the README script-tag example. Install the pinned engines first with `npx playwright install chromium firefox webkit` (add `--with-deps` on Linux).

The coverage badge measures executable source-line coverage. The documentation badge measures public API reference coverage. Neither badge guarantees correctness for every input.

See the [development guide](https://github.com/fishgoldworks/go-logs/blob/master/CONTRIBUTING.md) for local installation, build recovery and candidate verification.

## Further reading

- [Full API documentation](docs/API.md) covers signatures, parameters, return values, errors and examples.
- [Changelog](CHANGELOG.md) records release changes.
- [Development guide](https://github.com/fishgoldworks/go-logs/blob/master/CONTRIBUTING.md) covers contributor setup, verification and release procedures.
- [Migration guide](docs/migration.md) explains how to upgrade from 1.x.
- [Test guide](https://github.com/fishgoldworks/go-logs/blob/master/test/README.md) describes the checks and what they cover.
- [Benchmark guide](https://github.com/fishgoldworks/go-logs/blob/master/benchmarks/README.md) explains measurement commands, comparison settings and limits.

## Licence

Licensed under the [MIT licence](LICENSE.md).
