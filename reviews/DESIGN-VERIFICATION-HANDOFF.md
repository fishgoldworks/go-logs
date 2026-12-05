# go-logs design verification handoff

Prepared 8 November 2026 for an independent review of whether the design has been verified sufficiently. This report is written by the Codex agent that performed the work. Its conclusions are claims to assess, not an independent certification.

## Requested review

Please independently assess whether the evidence below adequately supports the claim that go-logs meets its intended goal and needs no additional core API enhancement for this release. Inspect the source and runnable fixtures in the accompanying ZIP. Do not judge the design solely from this narrative, test counts or coverage percentages.

Look for a realistic application use case that fails, requires private access, duplicates core dispatch, imposes excessive boilerplate or exposes misleading ownership/error guarantees. Distinguish a missing test from a demonstrated defect, and a core limitation from application policy. Recommend the smallest justified change. Consider whether clearer documentation or a user-owned wrapper is sufficient before recommending another public API.

The original detailed request is included as REVIEW-SCOPE.md in the ZIP. The code, tests and dated evidence are included so this assessment can challenge the conclusions rather than merely agree with a summary.

## Goal and boundary

> Provide a lightweight, reliable logging core with consistent records, useful core operations, and clear extension points. Users should be able to supply their own application-specific logic, formatting, filtering, output handling, and policies without modifying the library.

This was an API fitness/extensibility assessment. It was not intended to add a complete logging platform. Serialization and redaction policies, file/network/database delivery, queues, retries, persistence, framework integration and destination lifecycle may remain application-owned, provided the public API permits reasonable implementations.

The conclusion reached was that the current API meets that goal for the cases exercised. This is not a claim that the API can never improve, that every user workflow is covered, or that the package is already approved for publication.

## Reviewed baseline

| Item                              | Value                                                                                                                                                       |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Package                           | go-logs 2.0.0, MIT, zero runtime dependencies                                                                                                               |
| Commit                            | e61de40993c4a65024dec07858c110cece6a388e plus substantial preserved uncommitted work                                                                        |
| Current candidate                 | go-logs-2.0.0.tgz, 92 files, 106,892 bytes                                                                                                                  |
| Current candidate SHA-256         | 451bbdcf25e763d0e773f232b9163fee5ff6a14d1207dbae4a1349cb7b0328d4                                                                                            |
| Original goal-fit candidate       | b7d5e18e1a647cd85ca3193bc3d52c0bbf4b172291e3374112991b6aeaa2d637                                                                                            |
| Relationship                      | Runtime files, declarations, export metadata and bundles are byte-identical across those candidates. The packaged API reference changed to add the recipes. |
| Consumer support checked          | CommonJS on Node 8.0.0, native ESM at the documented 12.20.0/14.13.0 boundaries, and modern supplied runtimes                                               |
| Compiler floor previously checked | TypeScript 4.3.5 for legacy resolution, 4.7+ modern Node resolution, 5.0+ Bundler                                                                           |
| Release milestone                 | Stage 4, progressive review complete; manual owner review and hosted platform CI remain                                                                     |

The commit alone does not identify the current library because the changes are uncommitted. The candidate digest and archived source/evidence identify the reviewed work product. Do not substitute a rebuild when evaluating candidate-specific claims.

## What changed during this recent sequence

This handoff covers the design-focused sequence and associated documentation work, rather than every change ever made to the library.

1. Improved the README learning path and retained detailed contracts in the full API reference. Added practical configured-logger, destination-routing and context/history examples.
2. Clarified dispatch booleans, synchronous failure propagation, message-only formatting, shared payload ownership and severity boundaries. Moved namespace/legacy-import and manual-construction material into detailed guidance.
3. Fixed TypeScript import documentation. The generic example had incorrectly used a named function-subpath import with legacy Node resolution. It now uses compatible default imports and explicitly describes modern-resolution requirements for named ESM subpaths. The actual TypeScript documentation fences are compiled by installed-consumer checks.
4. Repaired migration references after moving examples and constructor details.
5. Performed the A-H goal-fit experiments below, preserving production code, declarations and public APIs.
6. Added the three application recipes to the canonical API template and generated reference, plus executable assertions in the normal documentation checks. The last implementation step changed only scripts/API.template.md, docs/API.md and test/readme-examples.test.js. Only docs/API.md changed inside the shipped archive.
7. Fixed a race found in the first queue recipe, expanded the timing tests and performed a fresh follow-up review.

Earlier work had already introduced isEnabled, logLazy, withContext, exported consoleHandler, createHandler, createMemoryHandler and public function subpaths. Those capabilities are part of the baseline being evaluated here. They were not newly added by this design assessment. MIT packaging and runtime-dependency removal also predate this recent design pass.

## Current design being evaluated

The core has an ordered synchronous pipeline. Severity admission happens first. Registration snapshots are captured. A lazy factory, when requested, runs after initial admission but before content filters. Logger-created records then pass through global filters, a message formatter, and captured handlers. createHandler can apply a destination-local severity, filter and formatter before its underlying sink.

Logger-created records have a resolved Level, parameter array and numeric timestamp, with optional logger name and context. Direct LogRequest construction also supports partial/nullable fields and therefore has weaker guarantees. Core fields are readonly, but payloads and nested context values are not deeply immutable.

A logging result of true means a captured handler was invoked and synchronous dispatch completed. A local destination can reject an event while the outer logger still returns true. External persistence or asynchronous completion is not acknowledged by that boolean. Exceptions normally propagate and stop later callbacks. Promise/thenable callback results are unsupported and rejected at runtime.

withContext creates independent configuration with shared callback functions. It does not implement a live parent hierarchy or automatic async-context discovery. History snapshots copy their arrays but retain record references. Clearing history does not invalidate a snapshot retained by the caller. Capacity bounds record count, not bytes.

These choices were assessed for usability and consistency. Merely being intentional was not treated as sufficient evidence that they were good choices.

## Representative scenarios and evidence

The runnable goal-fit fixtures are in [extensions.cjs](api-goal-fit/extensions.cjs), with typed composition in [extension-types.ts](api-goal-fit/extension-types.ts), native imports in [esm-consumer.mjs](api-goal-fit/esm-consumer.mjs), and orchestration in [run-review.cjs](api-goal-fit/run-review.cjs).

Classification 1 means supported cleanly by the API. Classification 2 means supported through reasonable user-owned composition. No scenario was classified as requiring a core API change. That classification is a review conclusion that the next reviewer should challenge.

| Scenario                            | Classification | Concrete experiment and observed result                                                                                                                                                                                                                                                   | Important boundary                                                                                                                                                                              |
| ----------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Custom output and routing        | 1              | Human and structured handlers access severity, timestamp, name, context, message and params. The same warning reaches two differently configured destinations. The structured handler chooses its entire output schema.                                                                   | A formatter replaces only message text/value, but a handler controls the complete output representation.                                                                                        |
| B. Sanitization                     | 2              | A specific domain projection removes private fields before normal core fan-out, including history. A local adapter projects a single destination. Frozen input and later mutation tests check ownership. A message-only redaction attempt demonstrably leaves params/context unsanitized. | The facade is intentionally a narrow application API. It does not transparently reproduce every Logger method. Values in permitted fields must actually be safe under the application's schema. |
| C. Context and concurrency          | 1              | Two overlapping async operations finish in controlled reverse order with separate request IDs. Parent configuration changes do not alter existing children. Shared handler history and nested-object references remain visible.                                                           | Explicitly pass scoped loggers; automatic async context and live inheritance were not required.                                                                                                 |
| D. Admission and filtering          | 1              | Severity and an empty pipeline skip lazy work. A stateful content filter or destination rejection happens after payload creation. Custom low nonzero levels and OFF are tested. Function-valued ordinary messages remain data.                                                            | isEnabled is a severity check, not a delivery guarantee. A cheap application admission decision may need to precede logging.                                                                    |
| E. Failure policy                   | 2              | Strict default propagation preserves thrown values and stops later output. A wrapper preserves this, reports through a separate callback and permits another destination.                                                                                                                 | The reporter must avoid recursive use of the failing logger. Reporter failures remain visible.                                                                                                  |
| F. Application-owned async delivery | 2              | A synchronous enqueue handler snapshots a domain record. Application-owned draining, failure collection and shutdown are exercised without returning a Promise to Logger.                                                                                                                 | This is a deterministic queue fixture, not a transport/durability/retry guarantee. The historical fixture race and its subsequent fix are documented below.                                     |
| G. History and lifecycle            | 1              | Ring overwrite order, defensive arrays, mutable payload references, clear, handler removal/replacement and reentrant dispatch are checked. A caller-held snapshot still references a 1 MiB payload after internal clear.                                                                  | Removal is not disposal. Logical reachability is not a measured GC/RSS reclamation guarantee.                                                                                                   |
| H. Reusable JS and TS extensions    | 2              | Generic wrappers, callback-body inference, receiver-dependent and receiver-free calls, returned signatures and expected type errors compile and execute.                                                                                                                                  | The fixture uses no explicit any, unsafe casts or internal imports. Structural typing still cannot prove that every callback is synchronous.                                                    |

The before-fan-out solution uses a small schema facade that calls withContext and log. It does not loop over destinations, call internal dispatch or access private fields. This matters because a custom handler that reimplemented the library's dispatcher would not establish an adequate extension point.

The core does not provide a post-construction, whole-record replacement hook. That remains a real boundary. The conclusion was that the tested ingress projections and per-destination adapters avoid the need for such a hook. A demonstrated use case requiring a single transformation of an existing envelope while preserving all identity/order semantics could justify reassessing that conclusion.

## Verification that actually ran

The original goal-fit assessment used the b7d5 candidate. It exercised seven distinct A-G scenarios across 31 runtime/import combinations, plus source runs on Node 8 and 24. The 31 combinations are repeated surfaces for the same scenarios, not 217 independently designed use cases.

The H fixture was checked with TypeScript 4.3.5, 4.7.2, 5.0.2 and 5.8.3 using the applicable legacy CommonJS, Node16, NodeNext and Bundler modes. Emitted accepted consumers ran on supplied supported runtimes. These historical compiler results were reused for the final documentation-only candidate because declarations and runtime bytes did not change; the pinned 5.8.3 source/installed gate was rerun on the final candidate.

On the final 451bbdcf candidate, the retained full verification and fresh independent-review rerun reported:

| Check                                                                    | Observed result                                                                                         |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Full verify:all                                                          | Exit 0 on the retained archive, without rebuilding it in the independent review                         |
| Documentation command                                                    | 114 checks passed, covering freshness, links, inventory and executable examples                         |
| Runtime/coverage suite                                                   | 3,329 tests passed; 100% source lines, branches and functions                                           |
| Distribution artifact suite                                              | 2,716 checks passed                                                                                     |
| Installed documentation/example suite                                    | 107 checks passed                                                                                       |
| Actual installed Node consumers                                          | 8.0.0, 12.20.0, 14.13.0, 22.16.0, 24.20.0 and 26.0.0                                                    |
| Browser engines                                                          | Chromium 143.0.7499.4, Firefox 144.0.2, WebKit 26.0; 342 contracts and README example passed per engine |
| Three new recipes across root and both bundles                           | 18 runtime/entry combinations passed across six Node versions                                           |
| Independent additional probes                                            | Passed on actual Node 8.0.0 and 24.20.0                                                                 |
| Lint, formatting, declarations, build recovery and tooling/release tests | Passed as part of the full gate                                                                         |
| Audit at the recorded review                                             | Zero known vulnerabilities reported                                                                     |

These counts overlap. Runtime, artifact and installed suites reuse contracts. The 107 example checks are not 107 new recipes. Do not add these totals or interpret coverage as proof of design completeness.

The independent probes included pending capacity during blocked delivery, shared drain/close, closed enqueue, snapshot independence, send reentrancy, falsy errors, rejected thenables, nonthrowing collector reentrant enqueue, idle/later-turn drain, local filter/formatter failures and reporter exceptions.

No full suite was rerun merely to write this handoff. The ZIP contains the dated execution logs. While preparing it, the candidate digest and source/artifact identity were rechecked, and the historical fixture limitation below was reproduced.

## How the tests were challenged

The test-review control used an unmodified copied package and passed. Four copied-package mutations were each rejected by the intended recipe test:

| Deliberate fault                                            | Test-observed consequence                             |
| ----------------------------------------------------------- | ----------------------------------------------------- |
| Forward the original order object instead of its projection | Private data and later mutation reached retained data |
| Remove handler.call(this, request)                          | The destination lost the logger receiver              |
| Retain the original order in the async queue                | Later input mutation changed queued output            |
| Restore the initial drain implementation                    | Empty-drain/enqueue/close lost an accepted record     |

This was a small, chosen negative-control set. It was not comprehensive mutation testing and no general mutation score is claimed.

## A defect the first suite missed

The first published-to-local-candidate queue recipe passed its initial documentation tests and full local gate. A separate reviewer found this sequence:

1. Start drain on an empty queue.
2. Enqueue an accepted record in the same turn.
3. Close the queue.
4. Close resolves, but the record was never attempted.

Merely deferring the first queue scan was insufficient. A second counterexample inserted an accepted event between the final send continuation and asynchronous drain cleanup. That draft could still resolve close without attempting the event.

The current recipe assigns one shared completion Promise before invoking delivery. The pending-loop termination, clearing of the active drain and resolution/rejection happen in the same worker continuation, without a separate cleanup microtask. Tests now cover empty drain, late enqueue, shared close and reentrant send. The original reproducer passes against the current recipe.

The known-bad first candidate starts with de09bd71134f. It is included only under evidence/recipes/superseded-known-bad.tgz. The current candidate starts with 451bbdcf25e7 and is the only candidate identified for release review. This failure is evidence that a passing broad suite was not sufficient by itself.

## Historical diagnostic fixture race and follow-up fix

The original reviews/api-goal-fit/extensions.cjs queue had the same empty-drain race. It was reproduced while preparing the first handoff: drain, enqueue one event, close produced an empty attempted list instead of the expected event. That earlier observation is preserved in evidence/handoff/historical-fixture-limit.json and the original review ZIP. The fixture is not part of the npm package, so it did not affect the corrected API documentation recipe.

After the user requested a correction, the diagnostic queue was fixed on 8 November 2026. Its shared completion is now assigned before delivery starts. Finishing work clears the active drain and settles that completion in the same continuation. Reporter exceptions reject and reset the drain instead of leaving a stale rejected promise.

A named queue lifecycle regression group was added to the existing goal-fit consumer suite. It failed against the old queue before the fix. It now checks empty-drain/enqueue/close, accepted enqueue at the final-delivery boundary, reentrant drain identity and recovery after a reporter failure. The runner derives the scenario count from its results, rather than retaining a hardcoded count. The diagnostic regression belongs to the goal-fit consumer runner; the normal npm test command does not discover the review fixtures.

Fresh follow-up execution passed eight JavaScript groups across all 31 runtime/import surfaces on the six supplied Node versions. The TypeScript fixtures also passed 4.3.5, 4.7.2, 5.0.2 and 5.8.3, with applicable emitted consumers executed. npm test passed 3,329 tests, and lint/format checks passed. A focused reviewer reported no findings. Exact logs, before-state and current results are included under evidence/diagnostic-queue-fix/ in the updated ZIP.

The initial blind spot remains relevant when judging the strength of the original evidence. The historical results have not been rewritten to imply that these timing cases were tested then. The current diagnostic fixture is corrected and the original handoff ZIP is retained as a dated snapshot. No core runtime/API change was made or demonstrated necessary by this application-example bug.

## Runner portability and combined-extension follow-up

After the external review of the first handoff, the review runner's npm discovery was corrected. The runner now accepts an explicit --npm path, then npm_execpath, then looks in the adjacent Windows npm layout or the Unix/nvm prefix lib directory, then uses resolvable npm package bin metadata. Invalid overrides fail clearly instead of silently selecting another npm. The path must identify npm's JavaScript CLI, not a .cmd/.ps1 shell launcher.

Seven filesystem regressions cover both layouts, override precedence, package metadata, invalid overrides and missing-tool guidance. Extracting the old discovery behavior unchanged and running those tests reproduced the failures before correction. The tests are now part of every goal-fit runner invocation.

An explicit override can be supplied as follows. Set npm_execpath instead when invoking through an environment that already provides the correct CLI path.

```text
node reviews/api-goal-fit/run-review.cjs --repository . --tarball /path/go-logs-2.0.0.tgz --output /path/results --npm /path/npm-cli.js
```

A new [combined-extension.ts](api-goal-fit/combined-extension.ts) regression implements a fixed-schema facade with info/error/log, lazy domain factories, contextual scopes and independent thresholds. One core logger handles memory, destination-local filtering/formatting and an isolated failing destination. It delegates admission, record construction and fan-out to public APIs and uses no any, unsafe casts or internal imports. It checks lazy work avoidance, privacy in every destination/report, primitive snapshot ownership, contextual independence and preservation of the original failure/receiver semantics.

This fixture was authored locally from the requested behaviors. It is not a copy of the external reviewer's unprovided evidence ZIP. Both the original typed fixture and the combined fixture are now compiled and executed by the goal-fit runner. During authoring, an unnecessary explicit void-receiver annotation was rejected by TypeScript when used as a logger-dependent handler. Ordinary predeclared receiver-free callbacks compiled cleanly without casts or declaration changes. The failed attempt and corrected output are retained rather than treated as proof that all receiver annotations are interchangeable.

Fresh Windows execution passed all 31 surfaces across six supplied Node versions, with both typed fixtures checked by TypeScript 4.3.5, 4.7.2, 5.0.2 and 5.8.3. Actual local Linux/WSL execution passed 16 surfaces on Node 8.0.0, 22.16.0 and 24.20.0 with TypeScript 5.8.3. Both runs removed npm_execpath and automatically found the correct npm CLI. A separate full invocation with --npm and a deliberately invalid npm_execpath confirmed explicit override precedence. The Linux test used an existing explicit Node toolchain path because Node was not on the distro's PATH; npm discovery itself was automatic.

Four selected combined-fixture mutations compiled but failed their runtime assertions: forwarding the original order, constructing lazy data eagerly, reusing parent scope state, and removing destination failure isolation. This is additional targeted negative-control evidence, not a comprehensive mutation score. The normal 3,329 core tests and lint/format checks also passed separately. Focused review reported no confirmed issues.

Current commands, compiler outputs, Windows/Linux records and negative controls are included under evidence/runner-composition/ in the refreshed ZIP. These are selected local Linux checks, not hosted CI or a complete Linux release gate. The core API, declarations, dependencies and retained consumer candidate are unchanged.

## Lightweight and complexity evidence

The final candidate has zero runtime dependencies. The readable UMD is 80,634 bytes; the minified UMD is 14,921 bytes and 4,930 bytes under gzip level 9. The entire current npm archive is 106,892 bytes, including documentation, declarations and source maps.

Earlier fresh CommonJS import measurements of byte-identical runtime files showed 16 modules/76,793 source bytes for the root, 14/52,259 for info, 13/24,160 for createHandler and 3/7,871 for createMemoryHandler. These byte counts include comments. They are not heap measurements or proof of consumer-bundler tree-shaking. Subpaths do not reduce the npm archive downloaded.

Earlier serial synthetic benchmarks on Node 24.20.0/Windows/Intel Core Ultra 9 275HX measured roughly 0.39 microseconds for one handler and 1.6-1.7 microseconds for changed message formatting. They used three fresh-process rounds, five samples per round, 100,000 iterations and 10,000 warmup iterations. No real I/O or competitor baseline was included. Raw samples/ranges are bundled. These are measurements of those workloads, not throughput promises.

Source inspection and a clock probe support the admission ordering and copy-on-write registration design. They do not quantify cumulative allocations or peak heap. Context binding copies/freeze containers, changed formatting creates a replacement and preserves descriptors, and history retains payload references. Those costs and the conceptual duplication of static/instance/callable-constructor forms were considered rather than dismissed on philosophy alone.

## Independence, gaps and limits

The original broad goal-fit exercise and its critical pass were performed by the same agent that authored its fixtures. Later recipe and test reviews used separate AI workers, including a fresh worker without the earlier conversation. They were still AI agents in the same tool environment, not external human audits, production adopters or formal verification.

Not established by this work:

- Exhaustive queue interleaving/model checking or fuzzing.
- Production transport behavior, retries, crash recovery, durability or shutdown timeouts.
- Universal redaction, validation of arbitrary objects or safe values in every permitted field.
- Cumulative allocation, peak heap, GC latency or realistic I/O throughput.
- Consumer-bundler tree-shaking savings.
- Historical-browser or specific Safari-device compatibility from current-engine tests.
- The complete final release workflow on Linux and hosted CI. The local WSL goal-fit checks above are selected verification, not a full release-platform run.
- A fresh comprehensive security scan during the design assessment.
- External human review, production feedback or publication/CDN verification.

Selected examples and negative controls demonstrate capability; they do not prove every combination of extensions is safe. Shared nested data, the parameter array and application callback state can cause interference if callbacks mutate them. These are trusted-extension APIs rather than a sandbox for untrusted plugins.

## Current recommendation and questions to challenge

The recommendation is no additional core API enhancement for this release, based on the scenarios tested. Keep application policy outside the core and prefer a documented recipe or small adapter when it cleanly solves the need. This recommendation must change if a concrete unmet case exposes a missing abstraction or disproportionate boilerplate.

Please challenge, in particular:

1. Are A-H representative enough, and what important real workflow is missing?
2. Does the sanitizing ingress facade remain maintainable when callers also need severity conveniences, lazy logging and context?
3. Is the lack of a whole-record transform hook a proportionate boundary, or does a concrete case require one?
4. Are the ownership and mutation guarantees strong enough for realistic composed handlers?
5. Does synchronous dispatch plus application-owned async hand-off provide an acceptable responsibility split?
6. Is the corrected queue recipe sufficiently specified and tested, and should a general queue example be maintained here at all?
7. Do the TypeScript checks establish usable extension composition without concealing inference/receiver limitations?
8. What can the chosen mutation controls miss? Are any assertions validating implementation details rather than useful contracts?
9. How should the historical fixture blind spot and subsequent fix/regressions affect confidence in the original conclusions?
10. Which additional checks are necessary, and which would only add redundant effort?

Design suitability, implementation correctness and publication readiness are separate. Stage 4 is recorded, but owner manual API/docs/1.0.1-upgrade review and hosted Linux/Windows CI on the final revision remain outstanding. The earlier registry check showed only version 1.0.1, and workflow history was empty. Those are dated observations, not guarantees about future registry/CI state.

## How to use the accompanying ZIP

Start with START-HERE.md at the archive root. It points to this report under repository/reviews/, the original scope, current source/API/declarations, runnable review fixtures and evidence directories. candidate/go-logs-2.0.0.tgz is the retained release candidate. SHA256SUMS.json identifies the included payload files; it excludes its own checksum.

The evidence contains original commands, outputs, versions, candidate fingerprints and failures. Some reproduction commands contain absolute paths from the original Windows workspace. Adjust paths for a new environment without changing which package/fixture/compiler is being tested. Node binaries and node_modules are excluded. Tool dependencies must be installed/provisioned separately if rerunning full development checks.

This handoff adds documentation and a local review archive. It does not commit, tag, push, publish or change the core API.
