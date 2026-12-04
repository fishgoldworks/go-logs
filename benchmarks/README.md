# Performance benchmarks

[API reference](../docs/API.md)

These synthetic synchronous workloads exclude console, disk and network I/O. Run them separately from tests, coverage, profiling and builds. `core.js` owns ordinary logging/lookup workloads; `api.js` owns [`logLazy()`](../docs/API.md#loggerloglazylevel-factory), [`withContext()`](../docs/API.md#loggerwithcontextcontext), [`createHandler()`](../docs/API.md#createhandlerhandler-options) and [`createMemoryHandler()`](../docs/API.md#creatememoryhandleroptions) workloads. The scripts share process orchestration and result reporting.

```sh
npm run benchmark
npm run benchmark:api
npm run benchmark -- --baseline /path/to/previous/go-logs --output /path/to/temporary/results.json
npm run benchmark -- --target package/dist/go-logs.min.js --baseline /path/to/previous/go-logs/package/dist/go-logs.min.js
```

Run `npm run build` before targeting files in `package/dist/`. Use matching source directories or corresponding self-contained bundles. Source baselines need their dependencies installed. `--cases` accepts comma-separated scenario names. `--rounds`, `--samples`, `--iterations` and `--warmup` accept positive integers; defaults are defined in `scripts/lib/benchmark.js`. `--timeout-ms` sets the positive integer per-worker timeout (default 240000 milliseconds); failures include the workload and process diagnostics. `--round-offset` allows separate serial batches to retain alternating candidate order. Store result JSON in a task-owned temporary directory, outside the checkout.

Each candidate runs in a fresh Node process for each round. Candidate order alternates by round and scenario order alternates between samples. Workers run serially. The pooled median is reported with raw samples, checksums and Node/V8/CPU details. Bounded rings retain real records and snapshot arrays, and return counts are compared outside timed loops. These checks supplement the full behaviour suite.

Cheap lazy factories measure API overhead, not savings from skipped application work. Named/context records have additional fields; local formatting creates a second record when the message changes. Memory capacity bounds record count rather than referenced bytes. Partial, aligned and wrapped snapshot workloads differ, so a gain in an ordered snapshot must not be presented as a gain for every history.

Short paths are sensitive to JIT, scheduling and garbage collection. Repeat comparable measurements before drawing conclusions; synthetic timings are not service-throughput guarantees. No wall-clock thresholds are enforced by unit tests.

## Setup, storage and snapshot costs

`api.js` also separates `construct-logger`, `copy-logger`, `bind-context`, `construct-handler` and `construct-history` from logging invocation. Each retains the constructed object/function in the same bounded ring and makes a small public-result check. These are setup-plus-consumer costs, not allocation-only timings. `copy-logger` measures the existing [`Logger` copy constructor](../docs/API.md#loggeroptions); it does not introduce a `clone()` method.

`history-write-only` inserts an existing record into a preconfigured buffer; it excludes record construction. `history-clear-refill` includes clearing, one insertion, a snapshot and its result check. Neither should be compared directly with `bounded-memory-handler`, which constructs and dispatches a new log record.

Snapshot cases include partial, aligned, 17-position wrapped, middle-position wrapped and final-position wrapped storage at capacities 64 and 1024. The workload checks length and first/last sequence values as well as retaining the array. The paired comparison rejects differing boolean results, but this is not full behavioural equivalence: run the memory ownership/order regressions as well. Performance tests must not impose a nanosecond threshold.

## Allocation and retention interpretation

The timing suites do not report allocated bytes per call or peak memory. Their bounded live sets prevent unlimited retention but still include ordinary allocation and collection overhead in elapsed time. Profile allocation separately; heap deltas after collection are not cumulative allocation measurements.

For a diagnostic retention check, retain a known number of records with fixed-size payload buffers, overwrite the history, keep a caller-owned snapshot, clear the handler, and finally drop the snapshot. Record process-wide buffer, heap and resident-set measurements separately. Explicit-GC observations describe that engine/run only; they do not promise immediate reclamation under automatic collection or a matching drop in process RSS. Keep diagnostic runs separate from timing benchmarks and do not turn GC timing into a correctness gate.

An A/A comparison (identical runtime bytes at both targets) is useful for exposing measurement variability. Retain neutral and slower results. Do not present a faster subset as an overall optimisation, compare source timings with stale bundles, or silently substitute dependencies. When a diagnostic dependency preload is necessary, label its provenance and keep the normal dependency-backed benchmark gate outstanding.

The API workload includes output-handler construction, identity/full-replacement global transformers and local output pipelines. New-stage workloads are offered only when the selected target implements the helper, so comparisons to older versions should select common cases explicitly. Core construction adapts the timestamp input spelling to the selected target before timing, preserving equivalent work across the schema migration. Keep setup/construction measurements separate from dispatch, and do not treat small timing differences or a passing checksum as a universal performance guarantee.
