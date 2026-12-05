# Changelog

## 2.0.0

Changes below are relative to the published 1.0.1 package.

### Breaking changes

- Renamed the standalone browser and worker global and exports-only UMD property from `Logs` to `goLogs`. The new TypeScript UMD namespace used the same name. See [browser and worker migration](docs/migration.md#browser-global-renamed-to-gologs).
- Renamed the root severity constructor and source entry from `Level` to `LogLevel`. See [severity constructor migration](docs/migration.md#severity-constructor-renamed-to-loglevel).
- Removed `Logger.getDefault()` and the constructor's static logging and configuration delegates. Added the shared `defaultLogger` for configuration and kept the named logging functions. See [default logger migration](docs/migration.md#explicit-default-logger-access).
- Changed filters, formatters and handlers to receive one `LogRequest` in place of positional arguments. A formatter result became the message itself, including arrays and `undefined`, and the original parameters were preserved. See [callback migration](docs/migration.md#use-a-request-object-in-every-callback).
- Standardised on `timestamp` for log records. Adapting application records required renaming `timeStamp` to `timestamp`. Record construction and full transformer replacements rejected an own `timeStamp` field without invoking its getter. See [timestamp migration](docs/migration.md#record-transformations-and-timestamp-spelling).
- Enforced configuration validation and synchronous callback results. Invalid configuration and Promise or thenable results raised errors. Invalid per-message severities returned `false`.
- Deferred callback registration changes made during dispatch to subsequent calls. Reentrant calls saw the updated configuration.
- Set the CommonJS floor at Node.js 8.0.0 and the browser bundle target at ES2017. See [Runtime support](README.md#runtime-support) for the native ESM ranges and required browser APIs.

### Added

- Added `LogRequest`, the threshold-only `isLevelEnabled` query, `logLazy`, the reusable `consoleHandler`, destination-local `createHandler` and bounded `createMemoryHandler`.
- Added `withContext` with independent configuration copies and shallow-frozen context. Named loggers gained readonly `loggerName` metadata. Memory snapshots preserved insertion order and retained payload references.
- Added global and destination-local record transformers. Full replacements used own property descriptors, preserved admitted severity and time, and dropped omitted metadata and annotations.
- Added `createOutputHandler` with local severity, record transformers, filtering, output formatting and synchronous consumption. The logger still applied its global message formatter before handlers.
- Added `createAsyncDelivery` for optional asynchronous handoff, with bounded synchronous admission, deferred FIFO sends, immutable cumulative reports and idempotent close. The logger continued to dispatch synchronously.
- Added focused CommonJS and ESM subpaths alongside root default and named imports, and shipped declarations for the root, focused subpaths and documented source entries. Legacy TypeScript resolution supported TypeScript 4.3.5 and later.

### Changed

- Initialised `defaultLogger` at root and instance import time. Function-only entries deferred initialisation until first call, and independent entry points left the shared instance uninitialised.
- Dropped the `go-constant` runtime dependency. The npm package and standalone browser bundles adopted the MIT licence.

### Fixed

- Made named logging functions callable without a receiver. The console handler used the correct receiver and looked up the current console at dispatch time.
- Corrected custom-level navigation and accepted decimal numeric severities. Invalid navigation inputs returned `undefined`, and custom levels could be used without extending the built-in level list.
- Eliminated repeat reads of configuration and console getters, invoked callbacks independently of their own `call` and `apply` properties, and observed rejected thenables without adopting fulfillment payloads.

### Documentation

- Added executable README and API examples, versioned jsDelivr links and the [1.x migration guide](docs/migration.md).

### Maintenance

- Shipped source maps for both browser bundles with mappings back to embedded authored modules.
- Built a self-contained consumer package from the private development checkout, preserved prior output on build failure and ran installed checks against one exact archive.
- Pinned CI actions and the default contributor Node version, and added source, installed-package, runtime, compiler and browser checks.

## 1.0.1 — 2023-05-01

- Initialised the default logger only once.
- Excluded the Level Object from the arguments passed to the log functions.
- Fixed the order of the unit tests for the default logger.

## 1.0.0 — 2023-04-30

- Initial release
