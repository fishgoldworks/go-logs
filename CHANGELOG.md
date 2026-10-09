# Changelog

## Unreleased

Planned version: 2.0.0. These changes are prepared for review and remain unpublished. This entry describes prepared changes and verification capabilities, not a passing result for every candidate; candidate-specific reports must identify executed environments and outstanding gates.

### Breaking changes

- Filters, formatters and handlers receive one `LogRequest`; formatters return a replacement message while parameters, severity and timestamp survive. See [migration.md](migration.md) before upgrading from 1.x.
- Invalid configuration throws; invalid per-message severities return `false`. Promise/thenable callback results are rejected because dispatch is synchronous.
- Consumer requirements follow [Runtime support](README.md#runtime-support), including the native ESM release lines; browser bundles target ES2017. Development tooling requires Node 22.16 or later.

### Public behaviour

- Reject and observe browser host thenables, including `document.all` results and callable host `then` members, consistently across logger and destination callbacks. Preserve ordinary host payloads and primitive results.
- Preserve `createHandler` callback receiver types in TypeScript: allow receiver-free/bound wrappers to run directly and custom receivers to run as methods, while retaining Logger context and required receivers for dependent callbacks.
- Exported `LogRequest`, severity-only `isEnabled`, synchronous `logLazy`, reusable `consoleHandler`, independently scoped `withContext`, destination-local `createHandler`, and bounded `createMemoryHandler`.
- Added optional readonly `loggerName` and shallow-frozen context metadata; preserved shallow payload ownership and parameters through formatting.
- Preserve own string and symbol annotations through global and local message formatting, including nonenumerable properties and accessor descriptors without invoking their getters.
- Fixed detached static delegates, default-console routing and one-time handler initialisation. Preserved duplicate registrations, callback exceptions and filter/formatter effects without handlers.
- Stabilised reentrant dispatch through copy-on-write registrations and per-call snapshots.
- Normalised finite decimal severities, custom-level navigation and built-in lookups without an unbounded custom-level cache.
- Read constructor options and console method accessors once, preserved console receivers, locked reinitialised request fields, and observed unsupported thenable methods once.
- Invoke configured callbacks and console methods directly even when their own `call` or `apply` properties are overridden. Preserve callback receivers, arguments, errors, results and disabled gating.
- Forwarded lazy parameter arrays to console by index even when concat spreadability or iterator hooks are customised.
- Validate the captured console before method lookup and avoid rereading the global after capture, so changing console accessors cannot abort later handlers through a stale absence check.
- Avoided unnecessary record/clock work for empty pipelines and Level allocation for rejected calls; copied ordered memory snapshots efficiently without changing wrapped-history ordering.

- Reject malformed numeric Level members without coercion. Capture numeric severities once for admission and retain the accepted Level identity through record construction and formatting. Accept genuine Date timestamps regardless of display tags.
- Capture callback-array lengths once and validate every captured entry. Reject asynchronous callback results without assimilating discarded fulfilment payloads, including self-resolving thenables.

### Distribution and maintenance

- Document existing native dependencies and optional console/UMD host globals without changing runtime support or installing polyfills. Check absence before fresh root/focused imports and every bundle loader, repeat the contract against installed consumers and real browser realms, and use deliberate guard/fallback faults to verify test sensitivity.
- Report measured executable source-line coverage in the README badge; keep source, branch/function and API reference coverage claims distinct.
- Preserve complete inferred request types, explicit undefined defaults and union Level factory inputs. Infer message and parameter types across heterogeneous request-input unions. Keep downstream declaration emission and direct factory callback use compatible. Validate request input fields when the factory is passed directly as a callback. Document the wrapper callback needed for precise mapped payload inference, while preserving the callable/constructable API.
- Detect uncaught parent/iframe errors and unhandled iframe/worker rejections even when failure reasons cannot be converted to strings; consume only expected probes and retain unrelated failures.
- Reject empty test discovery and preserve falsy build failures through cleanup and recovery. Execute examples expecting the base Error type.
- Clarify that native ESM focused source entries support default imports and destructuring, while root named and default imports remain supported.
- Added a whole-library default export alongside existing named exports and verified compiled TypeScript imports with interop enabled and disabled.
- Preserved object-spread context copying semantics on Node 8, including proxy traps, symbols, getters and `__proto__`.
- Included root and supported source-entry declarations, migration guidance, source, UMD readable/minified bundles and the minified source map.
- Licensed the library's own code under MIT while preserving the independent go-constant LGPL licence and bundled notices.
- Generated a complete ignored `package/` directory from a private development root; built and packed one candidate for exact-tarball verification across runtimes and browser checks.
- Rejected missing supplied tarballs, altered digests and corrupted embedded source maps; guarded wrong-directory packing/publication.
- Fixed benchmark directory resolution beside `package.json` and reported bounded worker timeouts separately from worker errors. Tooling checks use the supplied installed candidate, including from clean checkouts without a local build.
- Built with pinned webpack and Terser; preserved previous distribution on failures and checked reproducible artefacts. Removed the superseded whitespace-only fallback.
- Updated webpack and its lockfile dependencies; removed unused webpack-cli, UglifyJS and direct Acorn dependencies.
- Generated README metadata/navigation, aligned test/benchmark tooling names, and verified real installed CommonJS/ESM/type consumers and Chrome iframe/worker behaviour.
- Excluded development guides and temporary review/measurement output from npm; consolidated unpublished draft notes into this release entry.

## 1.0.1 — 2023-05-01

- Initialised the default logger only once.
- Excluded the Level Object from the arguments passed to the log functions.
- Fixed the order of the unit tests for the default logger.

## 1.0.0 — 2023-04-30

- Initial release
