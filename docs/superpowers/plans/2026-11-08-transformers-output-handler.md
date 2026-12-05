# Record transformers and output handlers implementation plan

> For agentic workers: use superpowers:executing-plans inline. Keep changes uncommitted as the owner explicitly requested.

**Goal:** Implement the agreed revision 4 proposal and ChatGPT's documentation refinements in go-logs, preserving the pre-implementation archive.

**Architecture:** A shared internal transformation runner validates full replacement envelopes and preserves admitted severity/time. Logger-level transformations run before global filters; an ordinary output handler composes local severity, transformations, filtering, output formatting and terminal consumption. Existing message-only APIs retain their roles.

**Tech stack:** CommonJS JavaScript, Node consumer minimum 8.0.0, existing UMD/minified builds, TypeScript 4.3.5/4.7.2/5.0.2/5.8.3; unchanged dependency versions.

**Spec:** [Approved design](../specs/2026-11-08-record-transformation-output-formatting-design.md), plus the owner's accepted naming feedback.

## Constraints

- Use `consume`/`LogConsumer`, `transformers`/`LogTransformer`, matching registration methods, and `timestamp`, without old-name aliases.
- Preserve unrelated uncommitted work, existing message-only contracts, admitted Level identity, clock provenance, callbacks/receivers/errors and dispatch booleans.
- Missing optional console/global bootstrap capabilities remain safe before fresh imports; no new native requirement, dependency or consumer/compiler floor.
- Replacement standard fields are own descriptors, captured before standard getter reads; omitted optional metadata/annotations disappear; same-record returns remain non-normalizing.
- Retired own `timeStamp` is rejected without invoking its getter at constructor/different-replacement boundaries. Constructor input and stage-result validation remain distinct.
- Preserve `Apps/.tmp/go-logs-before-implementation-20261108` byte-for-byte. No commit, tag, push or publication. Version stays 2.0.0 (already a breaking unreleased candidate).
- Implement inline in an isolated filesystem copy of the dirty baseline, then apply only its verified changes back to the original checkout with concurrent-change checks. Do not create a commit to transport existing uncommitted work.

## Review focus

1. Stateful replacement getters/proxies and reentrant context getters must preserve captured descriptors and outer registration snapshots: Task 2.
2. Retired keys alongside a valid timestamp or inherited throwing getters must not cause silent clock fallback or unexpected getter invocation: Task 1/2.
3. Symbol/nonenumerable annotations removed by a projection must remain removed through retained message formatting and later destinations: Task 2/3.
4. Generic adapters, bound/custom receivers and compiler-accepted thenables must retain precise types while actual async stage results are rejected and observed: Task 4/5.
5. Packaging and capability tests must exercise the new helper and timestamp across source, installed root/focused imports and readable/minified bundles, with actual supported runtimes: Task 5/6.

## Tasks

### 1. Timestamp migration

Files: `src/LogRequest.js`, `src/internal/initializeRequest.js`, `src/internal/replaceMessage.js`, root declarations, maintained examples/tests and documentation templates.

- [x] Run the unchanged runtime suite as a baseline.
- [x] Add `test/LogRequest.test.js`: canonical own `timestamp`, JSON spelling, explicit undefined default, old own key alone/both rejected before getters/clock, inherited old key ignored, original proxy trap error identity.
- [x] Run the regression and record its expected baseline failures.
- [x] Rename the current runtime/type/test contracts to timestamp and implement only the retired-own-key guard; retain existing constructor conversion/default rules.
- [x] Run migration regressions and the full source runtime suite.

### 2. Full record replacement and global transformer pipeline

Files: new `src/internal/transformRecord.js`, `src/Logger.js`, `test/transformers.test.js`.

Produces: `transformRecord(request, transformers, receiver)`; `getAllTransformers`, `addTransformer(transformer)`, `removeTransformer(transformer?)`, `clearTransformers`, static counterparts and constructor option.

- [x] Add failing tests for global-before-filter order, same-record identity and full replacement/provenance validation.
- [x] Add regression assertions for fixed descriptor/value order, all 24 specified own-property/migration obligations, optional metadata removal, annotation descriptors, getter/proxy throws and no repeated reads.
- [x] Implement the shared normalization path and copy-on-write registration/capture, including lazy factories, no-handler observers and scoped copies.
- [x] Verify nested logging/mutation snapshot behavior, no extra clock reads, annotation omission through legacy message formatting, and error/thenable isolation.

### 3. Destination-local output handler

Files: new `src/createOutputHandler.js`, companion declaration, `index.js`, `test/createOutputHandler.test.js`, package-layout/generated export owners.

Produces: `createOutputHandler(formatter, { consume, transformers?, filter?, level? })` as an ordinary synchronous record handler.

- [x] Add failing end-to-end tests for local stage order, output/record identity, non-I/O consumers, rejection scopes, retained legacy message formatter and independent destinations.
- [x] Implement option capture/validation, local severity, shared transformation runner, filter, formatter and consumer with existing synchronous-result checks/receivers.
- [x] Verify falsy/array/object outputs, ignored ordinary consumer returns, native-present/direct-helper behavior, exact exceptions and stopping later callbacks.

### 4. Public declarations and maintained TypeScript regressions

Files: `index.d.ts`, `scripts/test-types.js`, new maintained transformer declaration fixtures, focused entry generation tests.

- [x] Promote the tested relaxed formatter-first declaration model into the real public declarations; remove the isolated overlay/augmentation requirement from maintained checks.
- [x] Retain raw replacement/canonical record distinction, precise formatter-output/consumer relationships and receiver aggregation with generic wrappers.
- [x] Integrate all 82 selected cases plus compiler-accepted runtime-obligation classifications and mutation controls into ordinary verification; use actual installed public root/focused declarations.
- [x] Execute emitted combined extension examples and actual runtime rejections separately from noEmit classifications.

### 5. Documentation, distributed regressions and performance

Files: templates, generated README/API, migration/change log, proposal/README_V2, browser/package/artifact/capability suites, benchmarks.

- [x] Document all methods/types and executable global/local examples, migration and exact stage ordering.
- [x] Apply ChatGPT refinements: `transformer` parameter labels; distinguish output consumer from handler; clarify no ownership transfer/destruction/delivery acknowledgement; qualify message/output formatters.
- [x] Update canonical public inventories and exercise new helper/timestamp contracts across source/root/focused/readable/minified formats and missing optional native APIs before fresh loads.
- [x] Add equivalent-work benchmark scenarios for construction, identity/full replacements and local output stages; retain empty/disabled-path comparisons.

### 6. Final verification and handoff

- [x] Run lint, format, source coverage, documentation/examples, build recovery, packaging/artifacts and the complete `verify:all` gate against one exact new archive.
- [x] Run installed TypeScript 4.3.5/4.7.2/5.0.2/5.8.3 checks across supported module modes and actual Node 8.0.0/12.20.0/14.13.0 plus contributor hosts; record actual browser versions.
- [x] Obtain one fresh-context whole-change review; fix substantive findings with failing regressions and a green suite.
- [x] Apply reviewed changes back only after checking the original checkout still matches its archived baseline; retain original Git index/HEAD and unrelated edits.
- [x] Verify archive hashes unchanged, update only go-logs tracker evidence, and report exact candidate digest, coverage, checks and limitations. Leave all changes uncommitted.
