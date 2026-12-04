# Go Logs

**Log application events with severity filtering, context and custom handlers.**

[![Source line coverage](https://img.shields.io/badge/coverage-100%25-brightgreen.svg)](#development)
[![Documentation](https://img.shields.io/badge/docs-{{DOCS_PERCENTAGE}}%25-{{DOCS_COLOUR}}.svg)](docs/API.md)

- **Version:** [{{VERSION}}](CHANGELOG.md)
- **Licence:** [{{LICENSE}}](LICENSE.md)

Log messages, errors and data to the console or custom handlers. Add context, filter and transform records, and format output for each destination. Optional helpers keep recent records in memory or queue asynchronous delivery.

The [default logger](docs/API.md#defaultlogger) initially has one console handler; independent loggers start without handlers. Calls are synchronous. A `true` result means a handler ran and dispatch completed; it does not guarantee delivery or persistence.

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
| ES modules | Root and function subpath default and named imports work on Node.js 14.13.0 or later, or Node.js 12.20.0+ within 12.x, through CommonJS interoperability. |
| Browser and worker | Self-contained UMD bundles use ES2017 syntax and the native APIs described below; ES5-only browsers are unsupported. The global is `goLogs`; neither `window` nor `document` is required. |

The existing implementation uses `Map` for level lookup, `WeakSet` for context identity, `Reflect.ownKeys` for context copying, `Reflect.apply` for callback and console invocation, and `Promise.resolve` and promise `.catch` to observe unsupported asynchronous callback results. It also uses `Object.assign`, `Object.is`, object descriptor methods including `Object.getOwnPropertyDescriptors`, `Number.isFinite`, `Number.isInteger`, and standard object, array, date and iteration operations. Native symbol keys are preserved in contexts and record annotations. The optional [`createAsyncDelivery`](docs/API.md#createasyncdeliverysend-options) factory requires a native Promise constructor, `Promise.resolve` and `Promise.prototype.then` only when requested, capturing those references at creation. Missing capabilities fail clearly at that factory and do not break package loading or unrelated synchronous logging. It needs no `finally`, `allSettled`, `AggregateError`, `queueMicrotask`, `AbortController` or `structuredClone`. `Set` and `WeakMap` are not direct runtime dependencies. This inventory documents existing dependencies; the supported runtime range is unchanged.

Native Node ESM loading itself requires `Promise.prototype.then`; Node 12/14 also require `Promise.resolve` while building the dependency graph. Removing these methods before dynamic import breaks the host loader even for the pre-adapter package. Independent and combined missing-method library checks therefore use fresh CommonJS, VM and browser loads. Native ESM capability checks cover the other absence cases; this does not claim operation of Node's loader without its own native dependencies.

The console object and its output methods are optional. Imports succeed without them; an unavailable severity method falls back to `console.log`, and absent output is a no-op. A supplied console is resolved at call time. The UMD bootstrap uses `globalThis`, then `self`, then top-level `this`, so neither named global is required. These fallbacks install no global polyfills.

See [Development](#development) for building and installing a consumer package.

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

Each logging function also has a direct import:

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

Load the browser bundle from jsDelivr:

- [Minified bundle](https://cdn.jsdelivr.net/npm/{{NAME}}@{{VERSION}}/dist/go-logs.min.js)
- [Readable bundle](https://cdn.jsdelivr.net/npm/{{NAME}}@{{VERSION}}/dist/go-logs.js)

Both bundles have an accompanying `.map` file with embedded authored modules. When self-hosting, keep each map beside its bundle to debug the original source.

These links use version {{VERSION}} and stay on that version when newer releases are published.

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

Both UMD files expose the same API and also support AMD, CommonJS, and worker-like globals. The release checks run both files in Chromium, Firefox and WebKit. These engine checks do not certify historical browser versions or a specific Safari release/device.

## Common tasks

<!-- prettier-ignore -->
| Task | API |
| --- | --- |
| [Configure the shared default logger](#configure-the-shared-default-logger) | [`defaultLogger`](docs/API.md#defaultlogger), [`setLevel()`](docs/API.md#loggersetlevellevel), [`info()`](docs/API.md#loggerinfomessage-params) |
| [Configure application logging](#configure-application-logging) | [`Logger`](docs/API.md#loggeroptions), [`LogLevel`](docs/API.md#levelvalue-name), [`consoleHandler()`](docs/API.md#consolehandlerrequest) |
| [Handle structured records directly](#handle-structured-records-directly) | [`LogRequest`](docs/API.md#logrequestdata), [`addHandler()`](docs/API.md#loggeraddhandlerhandler), [`removeHandler()`](docs/API.md#loggerremovehandlerhandler) |
| [Filter events by content](#filter-events-by-content) | [`addFilter()`](docs/API.md#loggeraddfilterfilter), [`filters`](docs/API.md#loggeroptions) |
| [Bind context and retain history](#bind-context-and-retain-history) | [`withContext()`](docs/API.md#loggerwithcontextcontext), [`createMemoryHandler()`](docs/API.md#creatememoryhandleroptions), [`getRecords()`](docs/API.md#memorygetrecords), [`clear()`](docs/API.md#memoryclear) |
| [Route messages to destinations](#route-messages-to-destinations) | [`createHandler()`](docs/API.md#createhandlerhandler-options), [`consoleHandler()`](docs/API.md#consolehandlerrequest), [`createMemoryHandler()`](docs/API.md#creatememoryhandleroptions) |
| [Transform records and format output](#transform-records-and-format-output) | [`transformers`](docs/API.md#loggeroptions), [`setFormatter()`](docs/API.md#loggersetformatterformatter), [`createOutputHandler()`](docs/API.md#createoutputhandlerformatter-options) |
| [Produce JSON output](#produce-json-output) | [`createOutputHandler()`](docs/API.md#createoutputhandlerformatter-options) |
| [Choose when to build a message](#choose-when-to-build-a-message) | [`isLevelEnabled()`](docs/API.md#loggerislevelenabledlevel), [`logLazy()`](docs/API.md#loggerloglazylevel-factory) |
| [Choose a severity threshold](#choose-a-severity-threshold) | [`LogLevel`](docs/API.md#levelvalue-name), [`setLevel()`](docs/API.md#loggersetlevellevel), [`log()`](docs/API.md#loggerloglevel-message-params) |
| [Optional asynchronous delivery](#optional-asynchronous-delivery) | [`createAsyncDelivery()`](docs/API.md#createasyncdeliverysend-options), [`createOutputHandler()`](docs/API.md#createoutputhandlerformatter-options), [`drain()`](docs/API.md#deliverydrain), [`close()`](docs/API.md#deliveryclose) |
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

### Bind context and retain history

[`withContext()`](docs/API.md#loggerwithcontextcontext) copies logger configuration and binds shallow-frozen context. Its handlers are the same function objects, including any state they retain.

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

The contextual logger retains its own threshold after the parent's configuration changes. Both loggers write into the same history. Context containers are copied and shallow-frozen, while nested values and payloads stay shared.

[`getRecords()`](docs/API.md#memorygetrecords) returns a new array in insertion order. Records and payloads are retained by reference, so later payload mutation remains visible. Use [`clear()`](docs/API.md#memoryclear) to discard the retained history. Capacity defaults to 100 records and bounds record count, with memory use depending on the retained payloads. See [Context ownership](docs/API.md#binding-context-to-related-messages) and [Bounded diagnostic history](docs/API.md#bounded-diagnostic-history).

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

### Transform records and format output

Use logger [`transformers`](docs/API.md#record-transformations-and-output-consumption) to add or remove fields before filters and handlers see the shared record. Use [`createOutputHandler()`](docs/API.md#createoutputhandlerformatter-options) when one destination needs its own transformation, filter or output format.

The output formatter returns a value, such as text or an object. [`consume(output, finalRecord)`](docs/API.md#createoutputhandlerformatter-options) receives that value and the destination's final record. It can store, count, discard or enqueue the value synchronously. The application owns any delivery and payload copying. Ordinary handlers receive the shared record directly.

A transformer returns its input record unchanged or complete replacement data with its own [`message`](docs/API.md#requestmessage), [`params`](docs/API.md#requestparams) array, the same [`level`](docs/API.md#requestlevel) instance and the identical [`timestamp`](docs/API.md#requesttimestamp). Omitted optional metadata and annotations are removed. Return replacement data instead of mutating the input, and copy shared nested values before changing them. See [replacement rules and stage ordering](docs/API.md#record-transformations-and-output-consumption).

Output formatters produce a separate output representation; retained [`setFormatter`](docs/API.md#loggersetformatterformatter)/[`createHandler`](docs/API.md#createhandlerhandler-options) message formatters replace only the message. Choose the handler form that fits the destination:

| Need                                                                          | Use                                                                         |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Handle a structured record with your own function                             | Register a plain handler                                                    |
| Apply local admission or message formatting around an existing record handler | [`createHandler()`](docs/API.md#createhandlerhandler-options)               |
| Transform locally, produce an output value, then consume it                   | [`createOutputHandler()`](docs/API.md#createoutputhandlerformatter-options) |

This example prepares every record globally, retains both structured events, and formats only events admitted by the output handler's local threshold:

<!-- prettier-ignore-start -->

<!-- example:transformed-output -->
```javascript
const { Logger, LogLevel, createMemoryHandler, createOutputHandler } = require("go-logs");

const history = createMemoryHandler({ capacity: 20 });
const lines = [];

const logger = new Logger({
  level: LogLevel.INFO,
  transformers: [
    record => Object.assign({}, record, { context: { service: "checkout" } })
  ],
  handlers: [
    history,
    createOutputHandler(
      record => `${record.context.service}: ${String(record.message)}`,
      {
        level: LogLevel.WARN,
        consume: text => {
          lines.push(text);
        }
      }
    )
  ]
});

logger.info("Order accepted");             // => true
logger.error("Payment failed");            // => true

lines;                                     // => ["checkout: Payment failed"]
history.getRecords().length;               // => 2
history.getRecords()[0].message;           // => "Order accepted"
history.getRecords()[1].message;           // => "Payment failed"
history.getRecords()[0].context.service;   // => "checkout"
```

<!-- prettier-ignore-end -->

The formatted string goes to `lines`; history keeps the structured records and their messages. This projection deliberately supplies a new context container, omitting existing context entries. For records with custom annotation descriptors, follow the full replacement rules when choosing how to copy them.

Application code owns serialization and sanitization policy. Use a global transformer when the prepared record should reach every destination, or a local transformer when the change applies only to one output handler. An output formatter controls the representation, while the consumer also receives the final local record, including values omitted from the formatted output. Nested payloads remain shared unless the application copies or projects them.

Follow the [record pipeline walkthrough](docs/API.md#build-a-record-pipeline) to add JSON output, select fields for each destination and bind request context in one example.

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

### Choose a severity threshold

Built-in severities increase through [`TRACE`](docs/API.md#leveltrace), [`DEBUG`](docs/API.md#leveldebug), [`INFO`](docs/API.md#levelinfo), [`WARN`](docs/API.md#levelwarn), [`ERROR`](docs/API.md#levelerror) and [`FATAL`](docs/API.md#levelfatal). A [`WARN`](docs/API.md#levelwarn) threshold admits warnings, errors and fatal events. Named methods select the matching severity; [`log(level, message, ...params)`](docs/API.md#loggerloglevel-message-params) also accepts a custom level. The default threshold, [`LogLevel.ALL`](docs/API.md#levelall), has value `1`. A custom severity below `1` requires a lower nonzero threshold. Value `0` always means [`OFF`](docs/API.md#leveloff), and using [`OFF`](docs/API.md#leveloff) as the threshold disables dispatch. See [Custom levels and navigation](docs/API.md#custom-levels-and-navigation).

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

### Optional asynchronous delivery

Keep synchronous dispatch and opt into a separate bounded FIFO with [`createAsyncDelivery`](docs/API.md#createasyncdeliverysend-options). Its synchronous [`consume`](docs/API.md#deliveryconsumeoutput) fits an output handler; its sender runs later, one output at a time. Capacity includes the active send, defaults to 100 and throws on full. Outputs retain their identity; format an application-owned snapshot before admission when required.

<!-- prettier-ignore-start -->

<!-- example:queued-delivery -->
```javascript
const { Logger, createAsyncDelivery, createOutputHandler } = require("go-logs");

const delivered = [];
const delivery = createAsyncDelivery(async text => {
  delivered.push(text);
}, { capacity: 100 });
const output = createOutputHandler(record => String(record.message), {
  consume: delivery.consume
});
const logger = new Logger({ handlers: [output] });

logger.info("ready");            // => true
delivered.length;                // => 0

delivery.drain().then(report => {
  report.succeeded;              // => 1
  logger.info("finished");       // => true
  logger.removeHandler(output);
  return delivery.close();
}).then(report => {
  report.succeeded;              // => 2
  report.failed;                 // => 0
  delivered.join(", ");          // => "ready, finished"
  logger.info("after detach");   // => false
});
```

<!-- prettier-ignore-end -->

[`drain()`](docs/API.md#deliverydrain) waits for its captured accepted prefix. [`close()`](docs/API.md#deliveryclose) immediately stops admission and returns the same final-report Promise on repeated calls. Both fulfill immutable cumulative reports even on destination failure: inspect [`failed`](docs/API.md#deliverydrain) and [`lastFailure`](docs/API.md#deliverydrain). A hung sender holds its slot; timeouts do not cancel it. The application owns shared registrations, metadata capture and transport shutdown. No ambient async-context preservation or clearing is promised. See the [full lifecycle, failure and ownership contracts](docs/API.md#async-delivery-members).

Sender results must permit standard Promise observation. Custom constructor/species/then hooks that prevent every observation attempt can leave the original operation pending or produce a host unhandled rejection; reporting an observation failure does not cancel or prove settlement of that operation. See the [result-observation boundary](docs/API.md#createasyncdeliverysend-options).

Delivery errors are reported by the fulfilled report, so inspect it rather than relying on a rejected [`close()`](docs/API.md#deliveryclose) Promise:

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

### Protect sensitive data and isolate failures

Choose these policies explicitly for your application. The reference includes executable recipes for [sanitising events before every destination](docs/API.md#sanitise-events-before-fan-out) and [isolating one destination's failure](docs/API.md#isolate-a-destination-failure). A normal synchronous callback failure propagates and stops later destinations. Wrapping the complete destination pipeline is necessary when isolation must include local transformation, filtering and output formatting.

The [async-delivery example](#optional-asynchronous-delivery) handles queued destination failures through reports; it does not change synchronous logger error handling or acknowledge durable storage.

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

A message formatter returns a replacement message and preserves the record's other fields, including its current parameters and context. A returned object becomes the message value. Output formatters produce separate values for consumers. A handler that embeds parameters into the message should choose its output arguments deliberately to avoid displaying them twice. See [record preparation and output policy](#transform-records-and-format-output).

Global severity admission, record transformations, filters and message formatting precede dispatch to destinations. A [`createHandler`](docs/API.md#createhandlerhandler-options) destination then applies its local severity, filter and message formatter before its underlying handler. Local message formatters inspect a record containing the globally formatted message; the output-handler stages are shown above. Parameters contain the event's additional values, while context contains metadata bound to the logger. Object parameters stay in [`params`](docs/API.md#requestparams) and are not merged into context. See [Message formatting](docs/API.md#message-formatting) and [Per-destination filtering and formatting](docs/API.md#per-destination-filtering-and-formatting).

## TypeScript

TypeScript declarations are included; no separate `@types` package is required.

The verified minimum for legacy Node/CommonJS resolution is TypeScript 4.3.5. Native Node16/NodeNext resolution requires at least TypeScript 4.7; Bundler resolution requires at least 5.0, subject to the same declaration minimum. Contributor checks remain pinned to TypeScript {{TYPESCRIPT_VERSION}}.

TypeScript 7 requires modern resolution because it removed legacy Node10 resolution. Use Node16/NodeNext for Node consumers or Bundler for bundlers. The verification matrix covers TypeScript 4.3.5, 4.7.2, 5.0.2, 5.8.3, 6.0.3 and 7.0.2.

Declarations cover the package root, public function subpaths and legacy source entries. Logger-dispatched record callbacks receive a [`LoggingRequest`](docs/API.md#typescript) with a resolved [`LogLevel`](docs/API.md#levelvalue-name), parameter array and numeric timestamp. Output consumers receive the formatted output and final local record. Lazy factories receive no arguments and return the payload used to construct a record. Signatures also describe callback receivers and synchronous results.

Use [`LogConsumer<Output>`](docs/API.md#typescript) to state the destination's output type. The formatter's result must fit that type:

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

Manual [`LogRequest`](docs/API.md#logrequestdata) construction has weaker field guarantees. See [TypeScript guarantees](docs/API.md#typescript) for inference, optional fields, callback receivers and construction examples.

With legacy `moduleResolution: node`, use default [function-subpath](#function-subpaths) imports with `esModuleInterop: true`, or import-equals for CommonJS output. Named subpath imports require native ESM with `Node16`/`NodeNext` resolution, or an ESM bundler with `Bundler` resolution. See [TypeScript import options](docs/API.md#typescript) and [Import compatibility](docs/API.md#import-compatibility) for examples and legacy source paths.

## Performance

Severity checks avoid allocating custom [`LogLevel`](docs/API.md#levelvalue-name) objects for rejected calls. Empty pipelines return before allocating a record or sampling the clock. Configured global transformers, filters and the global message formatter still run after severity acceptance when no handlers are registered; the logging result is then `false`. Registration arrays use copy-on-write snapshots so reentrant logging observes a consistent pipeline.

Name/context metadata adds record fields; context containers are copied and frozen when bound. Message formatting creates a replacement record when the message changes. A transformer returning different replacement data creates a canonical replacement record even when its message is unchanged. Output formatting returns an output value without replacing the record; allocations inside the formatter depend on application code. Memory insertion is constant-time; snapshots copy retained references in insertion order. Capacity bounds records, not bytes held by their payloads. Already ordered histories use native array copying; wrapped histories copy two spans.

Repeatable synthetic benchmarks cover core logging, lazy factories, context, local handlers and memory snapshots. Run them separately from tests and coverage, and write results outside the checkout:

```sh
npm run benchmark
npm run benchmark -- --baseline /path/to/previous/go-logs --output /path/to/temporary/results.json
npm run benchmark:api
```

See the [benchmark guide](https://github.com/fishgoldworks/go-logs/blob/master/benchmarks/README.md) for comparison settings and limitations. Measurements exclude real console, file and network I/O and are not application-throughput guarantees. Use matching source or bundle entry points for comparisons.

Keep configuration changes outside hot loops, reuse explicit custom [`LogLevel`](docs/API.md#levelvalue-name) objects when practical, and use [`isLevelEnabled(level)`](docs/API.md#loggerislevelenabledlevel) or [`logLazy(level, factory)`](docs/API.md#loggerloglazylevel-factory) for expensive payloads. Lazy logging is not promised to outperform an explicit guard. Neither [`isLevelEnabled()`](docs/API.md#loggerislevelenabledlevel) nor a logger with no handlers guarantees delivery.

## Migration

See the [migration guide for upgrading from 1.x](migration.md) for examples and compatibility details.

- Import [`LogLevel`](docs/API.md#levelvalue-name) in place of `Level` or `Logger.Level`. Use the [`LogLevelInput`](docs/API.md#typescript) and [`LogLevelConstructor`](docs/API.md#typescript) types. Keep the [`level`](docs/API.md#loggeroptions) option and the [`getLevel()`](docs/API.md#loggergetlevel) and [`setLevel()`](docs/API.md#loggersetlevellevel) methods.
- Replace static logging calls on the constructor with named functions such as [`info()`](docs/API.md#loggerinfomessage-params).
- Move static configuration calls and uses of `Logger.getDefault()` to the [`defaultLogger`](docs/API.md#defaultlogger) instance.
- Update record callbacks to accept one [`LogRequest`](docs/API.md#logrequestdata) in place of positional arguments.
- Rename `timeStamp` to [`timestamp`](docs/API.md#requesttimestamp) in constructor inputs, callbacks, projections, serializers and stored-record readers. Construction and transformer replacements that return a different object reject the retired own field. See the [timestamp migration rules and identity exceptions](migration.md#record-transformations-and-timestamp-spelling).
- Update standalone browser and worker scripts to use `goLogs`. See the [browser global migration](migration.md#browser-global-renamed-to-gologs) for exports-only loaders and TypeScript scripts.

## Development

Contributing requires Node.js 22.16 or later. This is separate from [consumer runtime support](#runtime-support).

```sh
npm ci
npm run build
npm test
```

Edit `scripts/README.template.md` for this overview and `scripts/API.template.md` for the full API documentation. `npm run docs` generates `README.md` and `docs/API.md`, reusing the reference summary. Checks validate both outputs, metadata, Contents, cross-document links and API coverage, and execute source and installed-document examples. The build assembles the complete consumer package under `package/`, including its browser bundles, declarations and licence notices.

Set `GO_LOGS_NODE8` to an exact Node.js 8.0.0 executable, then run `npm run verify`. `verify:all` adds Chromium, Firefox and WebKit checks of both bundles and the README script-tag example from the same archive. The gate checks documentation, source coverage, declarations, build recovery, distribution artefacts, tooling and installed-package consumers.

See the [contributor guide](https://github.com/fishgoldworks/go-logs/blob/master/CONTRIBUTING.md) for release candidates, local installation, build recovery and check responsibilities. The coverage badge reports executable source-line coverage measured by a successful `npm run coverage`; refresh it only after checking the candidate. It is distinct from branch and function coverage. The docs badge reports checked public API reference coverage. Neither measure guarantees correctness for every input. Optional-capability absence checks run before fresh imports and bundle loading; those simulations do not establish old-engine syntax support or historical-browser compatibility.

## Further reading

- [Full API documentation](docs/API.md)
- [Contributor guide](https://github.com/fishgoldworks/go-logs/blob/master/CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)
- [Migration guide](migration.md)
- [Test guide](https://github.com/fishgoldworks/go-logs/blob/master/test/README.md)
- [Benchmark guide](https://github.com/fishgoldworks/go-logs/blob/master/benchmarks/README.md)

## Licence

Licensed under the [MIT licence](LICENSE.md).
