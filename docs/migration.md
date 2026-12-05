# Migrating go-logs 1.x to 2.0.0

The examples use the public API from the published 1.0.1 package as the starting point.

## Browser global renamed to goLogs

After loading the standalone bundle in a browser or worker, use `goLogs.info(message)` in place of `Logs.info(message)`. If your loader exposes only an `exports` object, read `exports.goLogs` in place of `exports.Logs`. The new TypeScript declarations also use `goLogs` for the UMD namespace.

## Severity constructor renamed to LogLevel

Import the severity constructor as `LogLevel`. Update both root imports and imports from `go-logs/src/Level`.

| Previous access                                | Current access                                      |
| ---------------------------------------------- | --------------------------------------------------- |
| `const { Logger, Level } = require("go-logs")` | `const { Logger, LogLevel } = require("go-logs")`   |
| `import { Level } from "go-logs"`              | `import { LogLevel } from "go-logs"`                |
| `Level.INFO`                                   | `LogLevel.INFO`                                     |
| `go-logs/src/Level` or `go-logs/src/Level.js`  | `go-logs/src/LogLevel` or `go-logs/src/LogLevel.js` |

The new focused `go-logs/LogLevel` entry supports default and named ESM imports and a direct CommonJS constructor export. Use a default import for the corresponding source entry in native ESM. The new declarations include `LogLevel`, `LogLevelInput` and `LogLevelConstructor`.

Update reflection or error-message snapshots that included the previous constructor name. Built-in numeric values and singleton identity are unchanged. Keep the `level` option and `getLevel()` and `setLevel()` names. Follow the [validated configuration rules](#configuration-is-now-validated) when constructing custom levels.

## Explicit default logger access

Replace the constructor's default-instance delegates and `Logger.getDefault()` with named logging functions or the named `defaultLogger` instance. Configuration on the shared default is local to that instance.

| Previous access              | Current access                      |
| ---------------------------- | ----------------------------------- |
| `Logger.info(message)`       | `info(message)`                     |
| `Logger.setLevel(level)`     | `defaultLogger.setLevel(level)`     |
| `Logger.addHandler(handler)` | `defaultLogger.addHandler(handler)` |
| `Logger.clearHandlers()`     | `defaultLogger.clearHandlers()`     |
| `Logger.getDefault()`        | `defaultLogger`                     |

Destructure logging functions from `require("go-logs")` or import them by name. Source paths such as `go-logs/src/Logger.js` continue to export the constructor. Use the root export, `go-logs/defaultLogger` or the corresponding source import for the shared instance. Callable Logger factory and copy-constructor behaviour is unchanged.

Loading the package root or `go-logs/defaultLogger` initializes the default instance. Function-only focused imports defer initialization until their first call, and independent constructor entries leave the default uninitialized. Named operations share that same live instance and ignore their caller's `this`. Callback receivers remain the default, and cleared handlers stay cleared. Root and focused functions share state within one loaded library copy. Separate installed copies and standalone bundles own separate defaults. Named functions retain late prototype lookup and bypass the corresponding own default-instance override, matching the previous delegates. Avoid eager binding when wrapping them.

## Severity query naming

Version 2.0.0 adds `logger.isLevelEnabled(level)` for independent loggers and the named `isLevelEnabled(level)` export for the shared default. Use the query if you currently compare the threshold manually before building an expensive message.

The query checks severity without running transformers, filters, formatters or handlers. `true` indicates severity admission only. Disable logging through `setLevel(LogLevel.OFF)` and resume by explicitly setting the desired threshold.

## Record transformations and timestamp spelling

Version 2.0.0 introduces structured log records with `timestamp` in constructor inputs, callback requests, full replacements and default serialized envelopes. If your application stored a `timeStamp` field in its own log records, map it to `timestamp` before constructing a `LogRequest` or returning replacement data. Update property access, destructuring, declarations, fixtures, serializers and persisted-record readers together. The record stores epoch milliseconds, accepts `Date`, string or `null` inputs, and uses the clock when the field is omitted or `undefined`.

A top-level own `timeStamp`, alone or alongside `timestamp`, causes a `TypeError` during public construction or when a transformer returns a different full replacement object. The check precedes standard field reads and clock defaulting and leaves the retired getter untouched. Inherited `timeStamp` keys are ignored and nested application keys are unaffected. A factory or transformer that returns the original record assumes a valid record and skips normalization. TypeScript's generic construction can accept an extra `timeStamp` field, so check application records at the runtime boundary.

Use `transformers` and `LogTransformer` for structured record changes. Register and inspect them through `getAllTransformers()`, `addTransformer(transformer)`, `removeTransformer(transformer?)` and `clearTransformers()`. `createOutputHandler(formatter, { consume, transformers?, filter?, level? })` separates output formatting from the final synchronous application action. The required `consume` option uses the `LogConsumer` type.

Global transformers run before global filters. The configured global message formatter still runs before every handler, so a local output formatter receives the message after the global formatter has replaced it. When adopting the output helper, review which formatting belongs at each stage.

## Use a request object in every callback

The 1.0.1 source and browser bundles pass positional arguments to filters, formatters and handlers. Version 2.0.0 passes one request object across every entry point. Update each callback to accept that request regardless of its declared arity.

In 1.0.1, filters and handlers received the level, message and parameters.

```js
logger.addFilter((level, message) => typeof message === 'string');
logger.addHandler((level, message, ...params) => console.log(message, ...params));
```

In 2.0.0, read those values from the request.

```js
logger.addFilter((request) => typeof request.message === 'string');
logger.addHandler((request) => console.log(request.message, ...request.params));
```

The 1.0.1 formatter also received the level first.

```js
logger.setFormatter((level, message, ...params) => String(message));
```

The 2.0.0 formatter reads the message from the request.

```js
logger.setFormatter((request) => String(request.message));
```

In 1.0.1, an array returned by a formatter replaced the message and parameters, while `undefined` kept the original arguments. In 2.0.0, each return value becomes the message, including arrays and `undefined`. Return `request.message` to keep the message unchanged.

A formatter preserves the original parameters, level and timestamp. A returned object or `LogRequest` becomes the message value. Use a record transformer to replace a whole record. Use a handler that prints only `request.message` when the formatter has already embedded all parameters.

## Configuration is now validated

Misspelled names such as `"erorr"`, invalid numeric values and unsupported callback collections throw when configuring a logger. Decimal numeric strings are normalised numerically. An invalid per-message level still returns `false`. Use `setLevel(LogLevel.OFF)` to disable logging or `setLevel(LogLevel.ALL)` for the default built-in threshold. Calls to `setLevel(null)` and `setLevel(undefined)` throw. If your options use stateful getters, account for the constructor reading each supported option once.

`LogLevel(value, name)` requires a finite numeric value or decimal numeric string and a string or nullish name. `LogLevel.get()` searches the built-ins. Pass custom `LogLevel` objects directly to a logger. `LogLevel.above()` and `LogLevel.below()` return `undefined` for unknown inputs and accept custom instances. Use `LogLevel.values` as a readonly enumeration.

Direct `LogRequest` construction rejects invalid levels and invalid timestamps. See [LogRequest](API.md#logrequest) for omitted and nullish field behaviour.

## Callback registration changes affect subsequent calls

The logger captures the transformers, filters, formatter and handlers at the start of a call. Removing a registration, clearing a list or appending a callback affects subsequent calls. Reentrant calls see the updated configuration. Duplicates remain supported, and removal still deletes only the first matching registration.

## Callbacks are synchronous

Return synchronous results from logging callbacks. Version 2.0.0 throws a `TypeError` when a callback returns a Promise or thenable. The library uses the captured `then` method to prevent an additional unhandled rejection and discards fulfillment payloads, including nested or self-resolving thenables. Asynchronous work that a callback starts continues independently, and the application is responsible for any other promises that it creates. Ordinary synchronous callback errors still propagate unchanged.

## Public API and delivery

The default console handler forwards the message and parameters to the selected console method, uses the console receiver and observes console replacements made after import. It is registered once. Clearing default handlers remains effective until you explicitly add handlers again. Function-valued messages remain plain data. Use `logLazy()` to defer producing a message.

Check the [Runtime support](../README.md#runtime-support) table for consumer requirements, including the supported native ESM release lines. Development tests and coverage require Node.js 22.16 or later. The root default import exposes the complete API, and root named imports remain supported. Use a default import for focused source entries in native ESM and destructure static properties from that value, as shown in the [focused import example](API.md#import-compatibility).

The private development checkout builds a self-contained `package/` directory. To consume a local build, install or link that directory or install its tarball. The documented source entries and browser bundle paths remain available. Resolvers that support package export maps treat internal helpers as private.

Version 2.0.0 is [MIT-licensed](../LICENSE.md) and has no runtime dependencies. The standalone browser bundles carry the MIT licence notice.

## New APIs and record metadata

`logLazy()`, the exported `consoleHandler`, `withContext()`, `createHandler()` and `createMemoryHandler()` add synchronous options for producing and routing logs. Existing ordinary logging calls retain their signatures. Use [the asynchronous delivery adapter](API.md#hand-off-asynchronous-delivery) to hand off selected output while keeping logger callbacks synchronous.

Named loggers, including the default logger, emit an enumerable readonly `loggerName`. Explicitly bound contexts emit an enumerable readonly `context`, including when empty. Unbound, unnamed records have four core own fields: `level`, `message`, `params` and `timestamp`. When replacing custom records with `LogRequest`, update exact-key and JSON snapshots to account for these fields and the optional metadata. Use `loggerName` and `context` only for their documented purposes. Context is shallow-frozen and retains nested data by reference. Formatting preserves event metadata.

`withContext()` creates an independent configuration copy and returns a base logger. Later parent changes stay with the parent. The copy constructor also copies bound context. Copies share callback closures, so they write to the same buffer when configured with the same memory handler.

`logLazy()` requires a factory that returns `{ message, params? }`. An invalid factory throws even on a disabled logger. A valid factory is skipped when severity is rejected or the pipeline is entirely empty, but can run before a content filter rejects output. `logLazy()` uses the base logging pipeline. Override both `log()` and `logLazy()` in a subclass when you need custom emission, or configure filters, formatters and handlers that apply to both.

Local handler rejection preserves the boolean dispatch contract. Memory snapshots preserve insertion order and retain shallow payload references.

## TypeScript declarations

Version 1.0.1 shipped without TypeScript declarations. Version 2.0.0 includes declarations for the package root, focused subpaths and legacy source entries. Check strict consumers against the new types when upgrading.

Fully specified, inferred `LogRequest` inputs with a non-null level, an array of parameters and a non-null or defaulted timestamp produce the complete envelope guarantees required by memory and console handlers. Partial, nullable, widened or explicitly generic inputs have conservative field types. The constructor supports two generic arguments and request subclassing. Declare and initialize any additional fields in your application.

Optional input properties explicitly accept `undefined` where the runtime treats it as omitted. This includes copying partial requests with `exactOptionalPropertyTypes` enabled. Supply a non-null valid input for a configured level, memory capacity or lazy parameter array.

Call `LogLevel(existingLevel)` to reuse an existing level. Call `new LogLevel(value)` with a numeric input to construct a fresh level.
