# Changelog

## Unreleased

Target version: 2.0.0. Changes below are relative to the published 1.0.1 package.

### Record transformations

- Add global/scoped transformer configuration, including registration through `defaultLogger`.
- Add `createOutputHandler` with local severity, record transformers, filtering, output formatting and synchronous `consume`, including focused CommonJS/ESM/source entries and public TypeScript types.
- Validate complete replacement envelopes using captured own descriptors, preserving admitted LogLevel/time and removing omitted metadata/annotations.
- Breaking: rename `timeStamp` to `timestamp` across records, inputs and serialization; reject retired own envelope keys without invoking their getters. See migration.md.
- Retain message-only formatter APIs, synchronous failure behavior, shallow ownership and existing runtime/compiler floors.

### Optional asynchronous delivery

- Add `createAsyncDelivery` with synchronous bounded admission, deferred FIFO sends, immutable cumulative prefix reports and idempotent close. The logger remains synchronous.
- Publish typed root/focused/source entries, with late Promise capability checks and normal runtime, compiler, browser and package regression coverage.

### Breaking changes

- Rename the standalone browser and worker global to `goLogs`. The exports-only UMD property and TypeScript script namespace use the same name. See [migration.md](migration.md#browser-global-renamed-to-gologs).

- Rename the draft severity query from `isEnabled` to `isLevelEnabled` on instances, root exports and focused imports, without a compatibility alias. Threshold-only behavior is unchanged; `LogLevel.OFF` remains the off switch, with no separate enabled flag. See [migration.md](migration.md#severity-query-naming).

- Rename the severity constructor/export and focused/source entries from `Level` to `LogLevel`; rename the TypeScript types to `LogLevel`, `LogLevelInput` and `LogLevelConstructor`. Remove `Logger.Level`; contextual `level` fields/options and `getLevel()`/`setLevel()` are unchanged. See [migration.md](migration.md#severity-constructor-renamed-to-loglevel).

- Remove Logger static instance-method delegates and `Logger.getDefault()`. Expose the shared `defaultLogger` instance for configuration; root and instance imports initialize it, while independent and function-only focused imports stay cold. Preserve named logging functions, `isLevelEnabled`, prototype dispatch and callable/copy construction. See [migration.md](migration.md#explicit-default-logger-access).

- Filters, formatters and handlers receive one `LogRequest` instead of positional level/message/parameter arguments. Formatters replace only the message; array results stay message values, `undefined` becomes the message, and parameters survive. See [migration.md](migration.md).
- Invalid configuration throws; invalid per-message severities return `false`. Callback results must be synchronous: Promise/thenable results throw instead of being silently accepted.
- Configuration changes during dispatch apply to subsequent calls; reentrant calls see the updated configuration. Named loggers add readonly `loggerName` metadata to records.
- Runtime requirements follow [Runtime support](README.md#runtime-support): CommonJS supports Node 8.0.0+, native ESM uses the documented Node release lines, and browser bundles target ES2017.

### Added

- Every top-level function has its own import path, such as `go-logs/createMemoryHandler`. Subpaths expose the same functions as the package root.

- Exported `LogRequest`, threshold-only `isLevelEnabled`, lazy `logLazy`, reusable `consoleHandler`, contextual `withContext`, destination-local `createHandler`, and bounded `createMemoryHandler`.
- Shallow-frozen context metadata and independent logger configuration copies. Memory snapshots retain payload references and preserve insertion order.
- Root and focused-entry TypeScript declarations, default and named root imports, and verified emitted consumers. The legacy compiler minimum is TypeScript 4.3.5; Node16/NodeNext and Bundler modes have their documented compiler requirements.

### Fixed

- Accept readonly filter and handler arrays in TypeScript logger construction while preserving mutable `LoggerOptions` fields.
- Receiver-independent named logging, correct console method selection and receiver binding, and stable console capture when global accessors change.
- Finite severity validation, custom-level navigation, record metadata preservation, and callback registration snapshots without an unbounded custom-level cache.
- Single reads of options and callback accessors, native callback invocation when `call`/`apply` are overridden, and observation of rejected thenables without adopting discarded fulfillment values.
- Native symbol/descriptor annotations, readonly record fields, indexed console parameters, and browser host values such as `document.all` retain their documented behavior.

### Distribution and maintenance

- Ship source maps for both browser bundles, with minification mappings composed back to embedded authored modules. Validate source freshness and actual exception locations.
- Pin all CI actions to immutable commits and share the default contributor Node selection through `.nvmrc`; consumer runtime and compiler floors are unchanged.

- Complete private-root builds generate the self-contained consumer package with source, declarations, UMD bundles, source maps and required notices. Builds preserve prior output on failure; release checks use one exact archive.
- Added source and installed regressions, optional-capability checks before fresh loading, actual minimum-runtime and compiler checks, and Chromium/Firefox/WebKit verification of both bundles and the packaged script-tag example.
- Nested `temp` and `.tmp` experiments are preserved locally and excluded from package inputs and development checks. Completed review records are summarized in the shared library tracker.
- Generated README/API documentation includes executable examples and versioned jsDelivr downloads. Consumer CDN and runtime metadata remain owned by the package generator.
- The npm package and standalone browser bundles use MIT and have no runtime dependencies.

## 1.0.1 — 2023-05-01

- Initialised the default logger only once.
- Excluded the Level Object from the arguments passed to the log functions.
- Fixed the order of the unit tests for the default logger.

## 1.0.0 — 2023-04-30

- Initial release
