# Go Logs

**A configurable synchronous logger with severity filtering, message formatting, and pluggable handlers.**

[![Source line coverage](https://img.shields.io/badge/coverage-100%25-brightgreen.svg)](#development)
[![Documentation](https://img.shields.io/badge/docs-{{DOCS_PERCENTAGE}}%25-{{DOCS_COLOUR}}.svg)](docs/API.md)
[![Donate](https://img.shields.io/badge/donate-blue.svg)](https://www.paypal.com/donate/?business=T7Q29NNMZVW98&no_recurring=0&item_name=Support+Go+Logs&currency_code=USD)

- **Version:** [{{VERSION}}](CHANGELOG.md)
- **Licence:** [{{LICENSE}}](LICENSE.md)

Filter messages by severity, format them for each destination, and keep recent records in memory. Bind context to associate related events with a request or operation. The default logger writes to the console; independent loggers start without handlers. Logging is synchronous; a successful call means a handler ran, not that an external destination saved the event.

Runtime dependency: [go-constant 1.1.0](https://www.npmjs.com/package/go-constant/v/1.1.0). TypeScript declarations included.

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
| ES modules | Root default and named imports, and focused source-entry default imports, work on Node.js 14.13.0 or later, or Node.js 12.20.0+ within 12.x, through CommonJS interoperability. |
| Browser and worker | Self-contained UMD bundles use ES2017 syntax and the native APIs described below; ES5-only browsers are unsupported. The global is `Logs`; neither `window` nor `document` is required. |

The existing implementation uses `Map` for level lookup, `WeakSet` for context identity, `Reflect.ownKeys` for context copying, `Reflect.apply` for callback and console invocation, and `Promise.resolve` and promise `.catch` to observe unsupported asynchronous callback results. It also uses `Object.assign`, `Object.is`, object descriptor methods including `Object.getOwnPropertyDescriptors`, `Number.isFinite`, `Number.isInteger`, and standard object, array, date and iteration operations. Native symbol keys are preserved in contexts and record annotations. `Set` and `WeakMap` are not direct runtime dependencies. This inventory documents existing dependencies; the supported runtime range is unchanged.

The console object and its output methods are optional. Imports succeed without them; an unavailable severity method falls back to `console.log`, and absent output is a no-op. A supplied console is resolved at call time. The UMD bootstrap uses `globalThis`, then `self`, then top-level `this`, so neither named global is required. These fallbacks install no global polyfills.

The browser bundles include go-constant 1.1.0; its [LGPL notice](THIRD-PARTY-NOTICES.txt) remains applicable. See [Development](#development) for building and installing a consumer package.

## Usage

### ES modules

Import the full API as a default value:

<!-- prettier-ignore-start -->

<!-- example:esm -->
```javascript
import Logs from "go-logs";

Logs.Logger.setLevel(Logs.Level.INFO);
Logs.info("hello from an ES module");  // => true
```

<!-- prettier-ignore-end -->

Or import named exports:

<!-- prettier-ignore-start -->

<!-- example:esm-named -->
```javascript
import { Logger, Level, info } from "go-logs";

Logger.setLevel(Level.INFO);
info("hello from an ES module");       // => true
```

<!-- prettier-ignore-end -->

Focused source entries export their constructor or handler as the default value. In native ESM, import that value and destructure its static properties; synthetic named imports such as `import { info } from "go-logs/src/Logger.js"` are unsupported.

<!-- prettier-ignore-start -->

<!-- example:esm-focused -->
```javascript
import Logger from "go-logs/src/Logger.js";
const { Level, info } = Logger;

Logger.setLevel(Level.INFO);
info("hello from an ES module");       // => true
```

<!-- prettier-ignore-end -->

### CommonJS

<!-- prettier-ignore -->
```javascript
const Logs = require("go-logs");

Logs.Logger.setLevel(Logs.Level.INFO);
Logs.info("hello");                    // => true
```

The same top-level functions can be destructured; they remain bound to the lazy default logger. See [Default logger](docs/API.md#default-logger) for an executable example.

### Browser

<!-- prettier-ignore -->
```html
<script src="dist/go-logs.min.js"></script>
<script>
  Logs.Logger.setLevel(Logs.Level.INFO);
  Logs.info('hello from the browser');   // => true
</script>
```

Both UMD files expose the same API and also support AMD, CommonJS, and worker-like globals.

### Context and diagnostic history

Keep related messages together with a contextual logger and a bounded in-memory history:

<!-- prettier-ignore -->
```javascript
const { Logger, createMemoryHandler } = require("go-logs");

const history = createMemoryHandler({ capacity: 20 });
const logger = new Logger({ name: "checkout", handlers: [history] })
  .withContext({ requestId: "REQ-218" });
logger.info("Order confirmed", { orderId: "ORD-1042" });   // => true
const [record] = history.getRecords();
record.context.requestId;                                  // => "REQ-218"
record.message;                                            // => "Order confirmed"
history.clear();
```

## API summary

See the **[full API documentation](docs/API.md)** for parameters, return values, errors and examples.

{{API_SUMMARY}}

## Behaviour

- The lazy default logger writes to the console. Independent loggers start without handlers. Clearing default handlers is respected; static and top-level delegates stay bound to that singleton.
- Logging is synchronous. `true` means a captured handler ran and dispatch completed; it does not confirm external persistence. Severity/filter rejection or no handlers returns `false`. Callback exceptions propagate, and promise/thenable callback results throw `TypeError`.
- `isEnabled(level)` checks severity only. Use `logLazy(level, factory)` to defer expensive payloads; factories return `{ message, params? }` and must be synchronous.
- Context is copied and shallow-frozen when bound. `withContext()` creates an independently configurable logger; payloads and nested values remain shared references.
- Memory capacity bounds record count, not bytes. Snapshots are shallow arrays in insertion order; `clear()` releases buffered records without unregistering the handler. No delivery queue, persistence, retry or flush is provided.

See the [full behavioural contracts](docs/API.md#behaviour) for validation, callback snapshots, custom levels, record fields and console routing.

## TypeScript

Declarations are included for the root package, three main source modules, and console, wrapper, and memory-handler source entry points. `LoggingRequest` describes stronger guarantees for logger-created records; manually constructed `LogRequest` fields may be omitted. Complete inferred constructor inputs also preserve those guarantees for handlers, while partial, nullable, widened or explicitly generic inputs retain conservative field types. No TypeScript runtime dependency is required. Callback types catch common signature mistakes but cannot prove synchronous execution.

When mapping input data, use `inputs.map(data => LogRequest(data))` to preserve payload inference. Passing the callable/constructable `LogRequest` directly to `map` produces `LogRequest<unknown, unknown>[]`; TypeScript does not contextually infer the hybrid factory and constructor. Both forms validate the request input fields.

Native ESM TypeScript consumers use the same [focused default import and destructuring](#es-modules) pattern; acceptance of a synthetic named import by the compiler does not guarantee that Node can load it.

Wrapper types preserve callback receiver requirements, including direct calls for predeclared receiver-free callbacks and bound handlers. Inline callbacks retain their contextual `Logger` receiver.

See [TypeScript guarantees](docs/API.md#typescript) and the full API documentation for request and callback contracts.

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

## Migration

Read [migration.md](migration.md) when moving from 1.x. Filters, formatters, and handlers now consistently receive one `LogRequest`; this is an intentional major-version change.

## Development

Contributing requires Node.js 22.16 or later. This is separate from [consumer runtime support](#runtime-support).

```sh
npm ci
npm run docs
npm run build
npm test
```

Edit `scripts/README.template.md` for this overview and `scripts/API.template.md` for the full API documentation. `npm run docs` generates `README.md` and `docs/API.md`, reusing the reference summary. Checks validate both outputs, metadata, Contents, cross-document links and API coverage, and execute source and installed-document examples. The build assembles the complete consumer package under `package/`, including its browser bundles, declarations and licence notices.

Set `GO_LOGS_NODE8` to an exact Node.js 8.0.0 executable, then run `npm run verify`. `verify:all` adds Chromium/Chrome checks of the same archive. The gate checks documentation, source coverage, declarations, build recovery, distribution artefacts, tooling and installed-package consumers.

See the [development guide](https://github.com/koyote130708/go-logs/blob/master/docs/development.md) for release candidates, local installation, build recovery and check responsibilities. The coverage badge reports executable source-line coverage measured by a successful `npm run coverage`; refresh it only after checking the candidate. It is distinct from branch and function coverage. The docs badge reports checked public API reference coverage. Neither measure guarantees correctness for every input. Optional-capability absence checks run before fresh imports and bundle loading; those simulations do not establish old-engine syntax support or historical-browser compatibility.

## Further reading

- [Full API documentation](docs/API.md)
- [Development guide](https://github.com/koyote130708/go-logs/blob/master/docs/development.md)
- [Changelog](CHANGELOG.md)
- [Migration guide](migration.md)
- [Test guide](https://github.com/koyote130708/go-logs/blob/master/test/README.md)
- [Benchmark guide](https://github.com/koyote130708/go-logs/blob/master/benchmarks/README.md)

## Licence

Go Logs' own code is [MIT-licensed](LICENSE.md). Its pinned go-constant 1.1.0 runtime code remains LGPL-3.0-only, including when bundled for browsers; see the [third-party notices](THIRD-PARTY-NOTICES.txt).
