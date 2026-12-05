# Record pipeline implementation and verification

The agreed revision 4 API is implemented in the working tree: global/local `transformers` and `LogTransformer`, formatter-first `createOutputHandler`, `consume`/`LogConsumer`, and the breaking `timestamp` spelling without aliases. The original archive remains unchanged. All implementation changes are uncommitted; no publication occurred.

Full replacements validate own descriptor snapshots, getter order/receiver/read count, required fields, optional metadata removal, returned-only annotations and original Level/time provenance. Global stages run before filters; local replacements stay local. Existing message formatters, callback/error behavior, shallow ownership and dispatch booleans retain their roles. Actual thenables reject and are observed. ChatGPT's refinements distinguish output consumers from handlers, qualify message/output formatters, use `transformer` parameter names and clarify that consumption does not transfer ownership, destroy values or acknowledge delivery.

The TypeScript checks now use actual public declarations and focused imports, with no core overlay. A compiler-accepted async consumer is separately rejected/observed by the emitted runtime fixture. The complete README_V2 JavaScript story and method reference examples are executable regressions. A discovered package-directory/sibling-package.json collision in both type runners was fixed by reusing the existing directory loader and adding an executable regression.

## Confirmed verification

| Check                           | Result                                                                                                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Canonical `npm run verify:all`  | Passed on actual Node 24.20.0 and 22.16.0 against the same exact tarball                                                                                                  |
| Runtime suite                   | 3,501 passing tests per canonical run                                                                                                                                     |
| Source coverage                 | 100% lines, branches and functions; all 19 source modules present in both reports                                                                                         |
| Complete TypeScript suite       | 4.3.5, 4.7.2, 5.0.2 and 5.8.3 passed                                                                                                                                      |
| Selected public API matrix      | 82 required cases + 12 separate compile classifications across 16 combinations: 1,504 unique observations                                                                 |
| Declaration sensitivity         | Four deliberate mutations detected on every compiler                                                                                                                      |
| Actual installed Node consumers | 8.0.0, 12.20.0, 14.13.0, 22.16.0, 24.20.0 and 26.0.0; CommonJS, native ESM where supported, focused imports and readable/minified bundles                                 |
| Before-load capability checks   | 480 cases per selected runtime; 24 additional native ESM cases where supported, including the new helper                                                                  |
| Real browsers                   | Chromium 143.0.7499.4, Firefox 144.0.2 and WebKit 26.0: 352/352 contracts plus packaged README per engine                                                                 |
| Packaging/docs/tooling          | 100 exact package files; 2,794 artifact checks, 123 documentation checks and 116 installed documentation examples; build/tooling/release checks passed                    |
| Independent review              | One P2 invalid transformer example found, reproduced by 4/8 failing source/reference tests, fixed with 8/8 green; no confirmed runtime/type defect or outstanding finding |

Counts overlap across environments/suites and are not additive. The scratch-workspace verification excluded its own `.tmp` paths from coverage, so its empty coverage summary is deliberately not used as coverage evidence; both canonical runs include every expected source module.

## Exact candidate and preservation

Candidate SHA256: `e9ddf7480651bf5ba1fe8d4e532ff9abf5e4d20e9cfc73612afdd19966fcf294`.

The current `artifacts/go-logs-2.0.0.tgz` and its digest are the verified candidate. Its MIT licence, zero runtime dependencies, consumer/compiler floors and dependency versions are preserved. The archive's 317 payload hashes match their recorded values. Original HEAD `e61de40993c4a65024dec07858c110cece6a388e` and index entries are unchanged; unrelated pre-existing edits were preserved using baseline-byte checks before applying the implementation.

The existing unreleased version remains 2.0.0; the owner can assign a different release version before publication. Execution proceeded inline under the explicit implementation request, with one fresh-context whole-change review; no extra approval or commit was introduced.

## Evidence and limitations

Detailed commands, exits, failure demonstrations, compiler results, benchmark JSON, preservation checks and review report are retained in `Apps/.tmp/go-logs-implementation-20261108/`, summarized by RESULT.json there. Earlier baseline/proposal verification applies to the preserved historical archive; it is distinct from this new implementation's evidence.

Three alternating-order process rounds compared equivalent archived/current disabled, empty and ordinary/message-format paths with matching checksums; sampled timings were close. New helper construction and identity/replacement stage timings are recorded separately. These bounded measurements establish no universal performance guarantee or numerical budget.

Hosted Linux/Windows CI was not run, and historical browsers/devices were not tested. Browser results cover the recorded current engines only; coverage and simulated capability absence do not prove historical compatibility. Callbacks remain synchronous/trusted and ownership remains shallow by design. Complete the focused progressive review and owner migration/manual release review, then required hosted CI, before publication.
