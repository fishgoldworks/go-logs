# Migrating go-logs 1.x to 2.0.0

See [current runtime support](README.md#runtime-support) for compatibility requirements.

The 1.x implementation mixed request-based source code with positional browser callbacks. Version 2.0.0 makes one contract authoritative across every entry point. Existing positional callbacks and message-based formatters must be updated; function arity is not used to guess callback versions.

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

The 1.x source also used message-first formatters:

```js
logger.setFormatter((message, ...params) => String(message));
```

New:

```js
logger.setFormatter((request) => String(request.message));
```

A formatter returns only a replacement message. Original parameters, level, and timestamp are preserved. A returned object or LogRequest is treated as the message value, not an instruction to replace the complete record. Use a handler that prints only `request.message` when the formatter has already embedded all parameters.

## Configuration is now validated

Misspelled names such as `"erorr"`, invalid numeric values, and unsupported callback collections throw when configuring a logger. Numeric strings are normalised numerically. An invalid per-message level still produces `false`, not an exception. Explicit `setLevel(null)`/`setLevel(undefined)` is invalid; use `setLevel(Level.OFF)` to disable logging and `setLevel(Level.ALL)` for the default built-in threshold.

`Level(value, name)` requires a finite numeric value (or decimal numeric string) and a string/nullish name. `Level.get()` only searches the built-in list; pass custom Level objects directly to a logger. `Level.above()` and `Level.below()` return undefined for unknown inputs and accept custom instances. `Level.values` is a readonly enumeration, not an extension mechanism.

Direct LogRequest construction now rejects invalid levels and invalid timestamps rather than silently losing severity or producing NaN. Nullish/omitted field behaviour is documented in the README.

## Callback registration changes affect subsequent calls

Filters, formatter, and handlers are captured at the start of a call. Self-removal, removing another registration, clearing, and appending no longer alter the current event. Reentrant calls see the updated configuration. Duplicates remain supported, and removal still deletes only the first matching registration.

## Callbacks are synchronous

Promise/thenable callback results throw TypeError instead of being treated as truthy filter results or implicitly ignored. The returned result's captured `then` method is observed only to prevent an additional unhandled rejection. Fulfillment payloads are discarded without inspecting or adopting nested thenables, including self-resolving ones. This does not cancel asynchronous work or handle independent promises created by user callbacks. The API does not await asynchronous work. Ordinary synchronous callback errors still propagate unchanged.

## Public API and delivery

Top-level and static logging functions are now receiver-independent. `LogRequest` and threshold-only `isEnabled` are exported. `Logger.isEnabled` and `logger.isEnabled` are available. Function-valued messages remain plain data, not lazy factories.

The default console handler forwards the message and parameters to the correct method, uses the console receiver, and observes console replacements made after import. It is registered once. Clearing default handlers is permanent until explicitly adding handlers again.

Root TypeScript declarations and primary source-subpath declarations are included. Consumer requirements follow the [Runtime support](README.md#runtime-support) table, including the supported native ESM release lines. Development tests and coverage require Node.js 22.16 or later. The root default import exposes the complete API, and root named imports remain supported. Focused source entries use default imports in native ESM; destructure static properties from that value instead of using synthetic named imports. See the [focused import example](README.md#es-modules).

A declared support target or configured CI job is not evidence that a particular candidate passed verification. Minimum-runtime checks must execute against the installed candidate; its verification report should identify the environments actually run and any outstanding gates.

Version 2.0.0 is a prepared, unpublished release. The private development checkout now builds a self-contained `package/` directory; local consumers should install or link that directory or install its tarball. Existing package-root, `src/` and `dist/` imports are preserved.

Go Logs' own code is MIT-licensed. The bundled go-constant 1.1.0 dependency retains its LGPL-3.0-only licence; see `THIRD-PARTY-NOTICES.txt` for the retained notice and source information.

## New APIs and record metadata

Five capabilities are now available: `logLazy()`, exported `consoleHandler`,
`withContext()`, `createHandler()` and `createMemoryHandler()`. No `clone()` method
was added. Existing ordinary logging calls retain their signatures and function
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

## TypeScript declaration corrections

Fully specified, inferred `LogRequest` inputs with a non-null level, an array of parameters, and a non-null or defaulted timestamp now produce the complete envelope guarantees required by memory and console handlers. Partial, nullable, widened or explicitly generic inputs retain conservative field types. The existing two generic arguments and request subclassing remain supported; construction does not invent or copy extra application fields.

Optional input properties explicitly accept `undefined` where the runtime treats it as an omitted/default value. This includes copying partial requests with `exactOptionalPropertyTypes` enabled. This does not make `null` a valid configured level, memory capacity, or lazy parameter array.

The callable `Level()` factory accepts variables typed as a union of its supported numeric inputs and existing levels. `new Level(existingLevel)` remains unsupported. These corrections change declarations only; validation, identity, ownership, and logging behaviour are unchanged.
