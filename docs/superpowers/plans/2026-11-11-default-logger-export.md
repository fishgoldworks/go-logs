# Default logger instance implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Leave all changes uncommitted, as the user requested.

**Goal:** Replace the public `getDefaultLogger()` accessor with a named `defaultLogger` instance and apply the agreed shorter description.

**Architecture:** One private lazy owner creates the default. The root and focused `defaultLogger` entry expose that real instance; focused logging functions can create it on first use. Named functions retain invocation-time prototype dispatch, callback receivers, own-method bypass and internal log-override behaviour. Independent constructor entries avoid default construction.

**Tech stack:** Existing CommonJS source, generated focused CJS/ESM entries, TypeScript declarations, Webpack/Terser bundles and existing verification tools.

**Spec:** User-approved discussion in this chat: a named instance instead of the public getter, unchanged package default API object and dispatch behaviour, short README description, full verification and supported TypeScript matrix.

## Global constraints

- Preserve unrelated uncommitted work, archives, dependency versions and runtime/compiler requirements.
- Consumer CommonJS Node.js 8.0.0; native ESM named root imports Node.js 12.20.0 within 12.x or 14.13.0+; browser ES2017 and documented native requirements.
- TypeScript 4.3.5, 4.7.2, 5.0.2 and 5.8.3, with existing resolution-mode qualifications.
- No commits, staging, tags, publication or advisory query.

## Review focus

- Root/focused import order must preserve identity and already configured state.
- Root initialization and focused logging laziness are distinct; independent focused entries stay independent.
- Named functions preserve late prototype dispatch, own-override bypass, receiver and internal log override semantics.
- Non-callable exports need correct declarations, documentation tables, package entry inventory and actual installed native consumers.
- Missing optional APIs before fresh loading must not become mandatory through earlier construction; no console access/output during import.

## Tasks

- [x] Snapshot maintained files and Git/index state; inventory active references and historical material.
- [x] Add failing root/focused/bundle contract regressions and declaration acceptance/rejection controls.
- [x] Introduce the private owner and public instance, remove public accessor files and exports, and update packaging/types.
- [x] Update active docs, examples, migration, changelog and supporting tests/tooling; regenerate documentation and bundles.
- [x] Run focused checks, full verification with actual supported runtimes and browser engines, source/installed TypeScript matrix, and an independent review.
- [x] Audit preservation and stale entries, record evidence/limitations in the tracker, and leave changes uncommitted.
