# Migrating go-logs 1.x to 2.0.0

## Browser global renamed to goLogs

After loading the standalone bundle in a browser or worker, use `goLogs.info(message)` in place of `Logs.info(message)`. If your loader exposes only an `exports` object, read `exports.goLogs` in place of `exports.Logs`. TypeScript scripts also use `goLogs` for the UMD namespace.

## Severity constructor renamed to LogLevel

Import the severity constructor as `LogLevel`. The former root `Level` export and
`Logger.Level` constructor property are removed; there is no compatibility alias.
The related TypeScript names are `LogLevel`, `LogLevelInput` and `LogLevelConstructor`.
Replace `LevelInput` and `LevelConstructor` in application declarations as well.

| Previous access                                | Current access                                      |
| ---------------------------------------------- | --------------------------------------------------- |
| `const { Logger, Level } = require("go-logs")` | `const { Logger, LogLevel } = require("go-logs")`   |
| `import { Level } from "go-logs"`              | `import { LogLevel } from "go-logs"`                |
| `Logger.Level.INFO` or `Level.INFO`            | `LogLevel.INFO`                                     |
| `go-logs/Level` or `go-logs/Level.js`          | `go-logs/LogLevel` or `go-logs/LogLevel.js`         |
| `go-logs/src/Level` or `go-logs/src/Level.js`  | `go-logs/src/LogLevel` or `go-logs/src/LogLevel.js` |

The focused entry supports default and named ESM imports and a direct CommonJS
constructor export. Legacy-style source entries keep their documented default-import
semantics under the new path. The former Level files are absent from the package.

The constructor is now named `LogLevel`; update reflection or error-message snapshots
that included its previous name. Built-in numeric values and singleton identity,
custom levels, comparisons, constructor/factory behavior and logging thresholds
are unchanged. Within the logging API, keep the contextual `level` fields/options,
`getLevel()` and `setLevel()` names. The Logger constructor exposes neither `Level` nor
`LogLevel` as a static constructor property.

## Explicit default logger access

The constructor's default-instance delegates and `Logger.getDefault()` are removed. Use named logging functions or the named `defaultLogger` instance. Configuration targets one shared default explicitly and does not affect independent instances.

| Previous access                  | Current access                       |
| -------------------------------- | ------------------------------------ |
| `Logger.info(message)`           | `info(message)`                      |
| `Logger.logLazy(level, factory)` | `logLazy(level, factory)`            |
| `Logger.isEnabled(level)`        | `isLevelEnabled(level)`              |
| `Logger.setLevel(level)`         | `defaultLogger.setLevel(level)`      |
| `Logger.addHandler(handler)`     | `defaultLogger.addHandler(handler)`  |
| `Logger.withContext(context)`    | `defaultLogger.withContext(context)` |
| `Logger.getDefault()`            | `defaultLogger`                      |

Update destructuring such as `const { info } = Logger` to `const { info } = require("go-logs")`, or use a named ES module import. Legacy constructor imports such as `go-logs/src/Logger.js` retain the constructor, but no longer expose static members or default operations. The instance supports root, focused `go-logs/defaultLogger`, and corresponding documented source imports. Callable Logger factory and copy-constructor behavior is unchanged.

Loading the package root or `go-logs/defaultLogger` now initializes the real default instance. Function-only focused imports may defer initialization until their first call; independent constructor entries do not construct it. Earlier 2.0.0 drafts exposed `getDefaultLogger()`. That public accessor and its focused/source entries are removed; replace `getDefaultLogger().method()` with `defaultLogger.method()`. Named operations share that same live instance and ignore their caller's `this`; callback receivers remain the default, and cleared handlers stay cleared. Root and focused functions share state within one loaded library copy; separate installed copies and standalone bundles own separate defaults. Named functions retain late prototype lookup and bypass the corresponding own default-instance override, matching the previous delegates. Avoid eager binding when wrapping them.

## Severity query naming

Use `logger.isLevelEnabled(level)` for an independent logger, or the named
`isLevelEnabled(level)` export for the shared default. Earlier 2.0.0 drafts called
this query `isEnabled`; replace those instance calls, root imports and focused
`go-logs/isEnabled` or `go-logs/isEnabled.js` imports with the corresponding
`isLevelEnabled` names. The old method, export and focused entries have no alias.

The query still checks severity only. It does not run transformers, filters,
formatters or handlers, and `true` does not guarantee output. Disable logging
through `setLevel(LogLevel.OFF)` and resume by explicitly setting the desired
threshold. There is no separate enabled flag or `setEnabled` method.

## Record transformations and timestamp spelling

The next major uses `timestamp` throughout constructor inputs, canonical records, callbacks, full replacements and default serialized envelopes. Replace old `timeStamp` property access, destructuring, input data, user declarations, fixtures, custom serializers and persisted-record readers together. Epoch-millisecond values, constructor Date/string/null conversion and omitted/undefined clock defaults retain their existing semantics.

A top-level own `timeStamp`, alone or alongside `timestamp`, rejects with TypeError at public construction and different full-replacement boundaries, before standard getters/clock defaulting and without invoking the retired getter. Inherited old keys do not supply time; nested application keys are unaffected. No alias or dual canonical field is supplied. A same-record factory/transform identity return assumes a valid current-schema input and does not normalize it. TypeScript's structural generic construction can admit extra old fields; runtime rejection still applies.

Use `transformers`/`LogTransformer` and matching `getAllTransformers`, `addTransformer(transformer)`, `removeTransformer(transformer?)`, `clearTransformers` methods for structured record changes. `createOutputHandler(formatter, { consume, transformers?, filter?, level? })` separates output representation from the final synchronous application action. The consumer type is `LogConsumer`. Earlier `transforms`/`LogTransform` and `write`/`LogWriter` names belonged to unimplemented proposals and are not aliases. Unknown JavaScript options remain permissive, so a stale `transforms` can be ignored; a write-only output-handler configuration fails because `consume` is required.

Existing message-only formatters and `createHandler` retain their roles. Global transformations now precede global filters; the configured global message formatter still precedes every handler. A local output formatter therefore receives its already-replaced message. Adopt the output helper deliberately without silently composing or removing legacy formatters.

See [current runtime support](README.md#runtime-support) for compatibility requirements.

The published 1.0.1 source and browser bundles pass positional arguments to callbacks. Version 2.0.0 passes one request object across every entry point. Existing positional callbacks and message-based formatters must be updated; function arity is not used to guess callback versions.

## Use a request object in every callback

Old positional filter/handler:

```js
logger.addFilter((level, message) => typeof message === 'string');
logger.addHandler((level, message, ...params) => console.log(message, ...params));
```

New:

```js
logger.addFilter((request) => typeof request.message === 'string');
logger.addHandler((request) => console.log(request.message, ...request.params));
```

Published 1.0.1 formatters also receive the level first:

```js
logger.setFormatter((level, message, ...params) => String(message));
```

New:

```js
logger.setFormatter((request) => String(request.message));
```

In 1.0.1, an array returned by a formatter replaces the message and parameters; returning `undefined` keeps the original arguments. In 2.0.0, an array is a message value, `undefined` replaces the message with `undefined`, and the original parameters survive. Return `request.message` to keep the message unchanged.

A formatter returns only a replacement message. Original parameters, level, and timestamp are preserved. A returned object or LogRequest is treated as the message value, not an instruction to replace the complete record. Use a handler that prints only `request.message` when the formatter has already embedded all parameters.

## Configuration is now validated

Misspelled names such as `"erorr"`, invalid numeric values, and unsupported callback collections throw when configuring a logger. Numeric strings are normalised numerically. An invalid per-message level still produces `false`, not an exception. Explicit `setLevel(null)`/`setLevel(undefined)` is invalid; use `setLevel(LogLevel.OFF)` to disable logging and `setLevel(LogLevel.ALL)` for the default built-in threshold.

`LogLevel(value, name)` requires a finite numeric value (or decimal numeric string) and a string/nullish name. `LogLevel.get()` only searches the built-in list; pass custom LogLevel objects directly to a logger. `LogLevel.above()` and `LogLevel.below()` return undefined for unknown inputs and accept custom instances. `LogLevel.values` is a readonly enumeration, not an extension mechanism.

Direct LogRequest construction now rejects invalid levels and invalid timestamps rather than silently losing severity or producing NaN. See [LogRequest](docs/API.md#logrequest) for omitted and nullish field behaviour.

## Callback registration changes affect subsequent calls

Filters, formatter, and handlers are captured at the start of a call. Self-removal, removing another registration, clearing, and appending no longer alter the current event. Reentrant calls see the updated configuration. Duplicates remain supported, and removal still deletes only the first matching registration.

## Callbacks are synchronous

Promise/thenable callback results throw TypeError instead of being treated as truthy filter results or implicitly ignored. The returned result's captured `then` method is observed only to prevent an additional unhandled rejection. Fulfillment payloads are discarded without inspecting or adopting nested thenables, including self-resolving ones. This does not cancel asynchronous work or handle independent promises created by user callbacks. The API does not await asynchronous work. Ordinary synchronous callback errors still propagate unchanged.

## Public API and delivery

Named logging functions are receiver-independent. `LogRequest` and threshold-only `isLevelEnabled` are exported; instance methods include `logger.isLevelEnabled`. Configure the shared default through `defaultLogger`; static logging and configuration delegates have been removed. Function-valued messages remain plain data, not lazy factories.

The default console handler forwards the message and parameters to the correct method, uses the console receiver, and observes console replacements made after import. It is registered once. Clearing default handlers is permanent until explicitly adding handlers again.

TypeScript declarations cover the package root, the new function subpaths, and legacy source entries. Consumer requirements follow the [Runtime support](README.md#runtime-support) table, including the supported native ESM release lines. Development tests and coverage require Node.js 22.16 or later. The root default import exposes the complete API, and root named imports remain supported. Focused source entries use default imports in native ESM; destructure static properties from that value instead of using synthetic named imports. See the [focused import example](docs/API.md#import-compatibility).

A declared support target or configured CI job is not evidence that a particular candidate passed verification. Minimum-runtime checks must execute against the installed candidate; its verification report should identify the environments actually run and any outstanding gates.

The private development checkout builds a self-contained `package/` directory; local consumers should install or link that directory or install its tarball. Use named package-root imports or function subpaths such as `go-logs/info`. The documented source entries and browser bundle paths remain available. Resolvers that support package export maps treat internal helpers as private.

Version 2.0.0 is [MIT-licensed](LICENSE.md) and has no runtime dependencies. The standalone browser bundles carry the MIT licence notice.

## New APIs and record metadata

Five capabilities are now available: `logLazy()`, exported `consoleHandler`,
`withContext()`, `createHandler()` and `createMemoryHandler()`. Existing ordinary logging calls retain their signatures and function
messages remain data. All additions are synchronous.

Metadata is opt-in, with one observable record-shape extension: **named loggers
(including the default logger) now emit an enumerable readonly `loggerName`**.
Explicitly bound contexts emit an enumerable readonly `context`, even when empty.
Unbound, unnamed records still have the original four core own fields. Update
exact-key/JSON snapshots for named/contextual loggers, and avoid using these two
reserved names for unrelated annotations. Context is shallow-frozen; nested data
is not cloned. Formatting preserves event metadata.

`withContext()` copies configuration independently; it does not create a live
hierarchy, preserve a custom subclass, or propagate later parent level changes.
The existing copy constructor retains bound context as well. Callback closures
are shared, so copies using the same memory handler write to the same buffer.

`logLazy()` requires `{ message, params? }`. Invalid factories are programming
errors even on disabled loggers. Valid factories are skipped for rejected severity
or an entirely empty pipeline, but can run before a content filter rejects output.
Per-handler rejection does not change the existing boolean dispatch contract.
Memory snapshots are shallow references, not deep historical object snapshots.

For subclasses, `logLazy()` shares the base logging pipeline rather than invoking
a custom `log()` override. Override both entry points when customising emission;
configuration-based filters, formatters and handlers apply to both automatically.

## Accessor and readonly-field corrections

Stateful constructor option
getters and console method accessors are now read once. Unsupported thenable
results are observed using their captured method without a second getter read.
Direct LogRequest.call(receiver, data) construction now locks existing writable
core fields, as required by the readonly contract. Code depending on the erroneous
multiple reads or writable reinitialised fields must not rely on those behaviours.
Ordinary logger calls, metadata ownership, callback snapshots and function-valued
messages retain their semantics. Lazy parameter arrays are forwarded to console by index;
custom concat-spreadability and iterator hooks no longer reshape those arguments.

## TypeScript declarations

Fully specified, inferred `LogRequest` inputs with a non-null level, an array of parameters, and a non-null or defaulted timestamp now produce the complete envelope guarantees required by memory and console handlers. Partial, nullable, widened or explicitly generic inputs retain conservative field types. The existing two generic arguments and request subclassing remain supported; construction does not invent or copy extra application fields.

Optional input properties explicitly accept `undefined` where the runtime treats it as an omitted/default value. This includes copying partial requests with `exactOptionalPropertyTypes` enabled. This does not make `null` a valid configured level, memory capacity, or lazy parameter array.

The callable `LogLevel()` factory accepts variables typed as a union of its supported numeric inputs and existing levels. `new LogLevel(existingLevel)` remains unsupported. Version 1.0.1 did not include TypeScript declarations. Check strict consumers against the included declarations when upgrading; they describe the validated 2.0.0 runtime contract.
