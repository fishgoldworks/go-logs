# TypeScript 6/7 verification implementation plan

> Use superpowers:executing-plans inline. Leave all changes uncommitted as requested.

**Goal:** Fix the selected compiler runner and constructor tooltip, add TS6.0.3/7.0.2 to CI and local source/installed verification, and reassess release readiness.

**Architecture:** A private compiler adapter uses the selected JS compiler API through TS6, with version-specific deprecation handling. TS7 uses its actual CLI, normalizes diagnostics fail-closed, and preserves accepted/rejected classifications and emission checks. Existing test helpers retain their contracts; native declaration mutations use an isolated real package copy instead of a virtual compiler host. Removed Node10 resolution is replaced by explicitly labelled Node16 CommonJS checking on TS7, while Node16/NodeNext/Bundler, browser globals, typed extensions and documentation retain coverage.

**Constraints:** No runtime API, runtime requirements, dependency pin, lockfile or archive changes. Preserve prior uncommitted work/index/HEAD. No commits, publication or advisory query. Root development compiler remains TS5.8.3. Existing floors Node8 CJS, Node12.20/14.13 ESM and TS4.3.5 remain.

**Review focus:** Wrong compiler fallback; dropped/unparsed diagnostics; rejection cases passing for unintended errors; source mutation during declaration mutants; silent legacy-mode substitution; missing emitted outputs or runtime execution.

- [x] Snapshot existing files and state; retain the independent review reproductions.
- [x] Add failing adapter tests for actual TS6/7 selection, diagnostics, errors and emission.
- [x] Implement version-aware compiler loading and adapt all shared type helpers, including four declaration mutants.
- [x] Correct the tooltip, update CI to six exact compiler versions and explain mode differences in maintained guides.
- [x] Run old/new source and installed matrices, full retained-candidate verification, fresh-context review and preservation audit.
- [x] Record candidate/evidence/readiness, update only the go-logs tracker and leave changes uncommitted.
