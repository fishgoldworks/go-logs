# Development

Use Node.js 22.16 or later for development and release checks. See [Runtime support](../README.md#runtime-support) for the separate consumer requirements.

```sh
npm ci
npm run docs
npm run build
npm run pack:package -- --destination /path/to/candidates
npm run verify -- --destination /path/to/candidates
npm run verify:all -- --destination /path/to/candidates
```

`docs` generates `README.md` and `docs/API.md` from `scripts/README.template.md`, `scripts/API.template.md`, package metadata and public exports. The API template owns the summary and detailed reference; the overview reuses that summary with direct reference links. `test:docs` checks both outputs for freshness without writing, verifies public reference coverage and local file/fragment links, and executes source and installed-document examples. The `docs` badge measures the proportion of public functions, attached methods, constants and record fields with checked reference rows. It does not mean that every example or possible behaviour is tested.

The `coverage` badge reports executable source-line coverage from a successfully completed `npm run coverage`. Reconfirm the measurement for the candidate before refreshing the badge. `test` and `coverage` share the same Node test runner. Coverage includes `index.js` and `src/**/*.js`; generated bundles and development tools are excluded. The command enforces 100% source-line, branch and function coverage. Source-line coverage is distinct from branch/function coverage and is not a correctness guarantee.

The development root is private. `build` generates the complete ignored `package/` directory, including its consumer manifest, `index.js`, declarations, existing `src/` imports, browser `dist/` files, documentation and licence notices. Webpack and Terser run sequentially in a temporary sibling directory; the complete output replaces `package/` only after validation succeeds. Replacement failures restore the previous output; failed restoration retains and reports its backup. `test:build` exercises these failure paths. Rejected generation, replacement and cleanup operations remain failures even when their rejection value is `undefined`, `null`, or another falsy value; combined failures retain the original reasons. Cleanup failure after successful installation does not undo the installed output. `test:artifacts` checks package inventory, authored-file freshness, embedded source-map content, compression, loaders and source/bundle behaviour.

For local use, first build, then install the absolute path to `package/` from the consumer project with `npm install /absolute/path/to/go-logs/package`, or install the generated tarball. To link the built directory, run `npm link /absolute/path/to/go-logs/package` in the consumer project. Do not install or publish the private development root.

`pack:package` builds fresh output and packs `package/` once; it reports the tarball path. `verify` creates one candidate and checks documentation, runtime coverage, declarations, build recovery, artefacts and isolated package consumers. `verify:all` adds real Chromium/Chrome checks against that candidate. Tooling checks use the installed candidate selected by the gate, so an existing local `package/` directory is unnecessary when verifying an archive. Internal packing uses `--ignore-scripts`; root packing/publication hooks reject the wrong directory. A verification run reports the candidate digest so the verified bytes can be identified.

To verify an existing candidate without rebuilding or repacking:

```sh
npm run verify -- --tarball /path/to/go-logs-2.0.0.tgz
npm run verify:all -- --tarball /path/to/go-logs-2.0.0.tgz
npm run test:package -- --tarball /path/to/go-logs-2.0.0.tgz --node /path/to/node
npm run test:browser -- --tarball /path/to/go-logs-2.0.0.tgz
```

A missing supplied tarball is an error. Set `GO_LOGS_NODE8` to an actual Node.js 8.0.0 executable for full verification. `test:package` accepts `--node` to add a consumer-runtime check. Browser verification requires an installed Chromium/Chrome executable selected by `BROWSER_PATH`. It covers iframe loaders and workers, using supplied sources without network fetches. It does not verify CDN delivery, CSP deployment settings, Firefox or Safari.

The [test guide](https://github.com/koyote130708/go-logs/blob/master/test/README.md) explains validation responsibilities. Development files and measurement output are excluded from npm. Runtime `go-constant` stays pinned because it owns Level construction; its LGPL licence remains applicable to its bundled code as recorded in [third-party notices](../THIRD-PARTY-NOTICES.txt). Go Logs' own code is MIT-licensed. Webpack remains the established CommonJS/UMD bundler; Terser and TypeScript use the shared library versions. The browser runner uses Node's built-in WebSocket client and an installed Chrome-compatible browser without another automation dependency.

## Native capability contracts

The [runtime inventory](../README.md#runtime-support) records existing implementation dependencies, including those in the bundled go-constant runtime. `Map` and `WeakSet` support internal identity bookkeeping; context and annotation copying use native key and descriptor operations. Promise and reflection methods observe invalid asynchronous callback results while preserving synchronous rejection. These dependencies have no absence fallbacks. Their inventory does not raise the supported runtime range or turn an optional capability into a requirement. `Set` and `WeakMap` have no direct runtime use.

Console availability is checked at dispatch time. Missing console objects and methods must leave imports and unrelated operations usable; output falls back to `console.log` when possible. The UMD bootstrap separately allows `globalThis` or `self` to be absent and uses top-level `this` when both are unavailable. No global polyfills are installed. Preserve console method receivers, payload identity, callback ordering and thrown values when changing these paths.

The [validation guide](https://github.com/koyote130708/go-logs/blob/master/test/README.md#optional-capability-validation) owns the absence matrix. Run it against fresh source, installed consumers and both bundles before claiming optional-feature safety. Simulated absence, actual Node runtime checks and real-browser checks establish different evidence; record executed versions and outcomes for each candidate.

## Executable code quality

Run `npm run lint` and `npm run format:check`; `npm run format` applies the owned formatter configuration. Verification and CI run the read-only checks before the release gate. The [development manifest](../package.json) and [lockfile](../package-lock.json) own the ESLint, TypeScript ESLint, globals and Prettier versions; [ESLint configuration](../eslint.config.mjs) and [Prettier configuration](../.prettierrc.json) own their rules. The pinned tools support the documented contributor runtime; they do not change consumer compatibility.

The baseline checks maintained JavaScript, tooling and tests, with explicit module/host environments, and parses TypeScript declarations and consumer fixtures. Compiler checks remain responsible for declaration semantics. Intentional public `any` types, import-equals declarations, structural empty-object types and unused compiler-only bindings retain narrow TypeScript-scope exceptions: changing those contracts solely for lint would alter supported consumers or remove negative cases. JavaScript still checks undefined and unused bindings; caught error bindings remain allowed for old-runtime syntax compatibility. Review these scopes when the related contracts change.

Prettier formats maintained JavaScript/TypeScript, configuration, Markdown and documentation templates. [Formatter exclusions](../.prettierignore) cover generated distributions and documents, dependency/coverage output, locked or vendored data and historical evidence. Scoped `<!-- prettier-ignore -->` comments preserve aligned result examples; canonical documentation generation and executable-example checks still validate their results. Generated files must still pass their artefact freshness checks. No playbook modules or configuration dependency are imported.

## Consumer-gate regression checks

The release-tooling tests also install deliberately synthetic local package/dependency fixtures using real offline npm commands. They check candidate routing, disabled lifecycle hooks, version/digest rejection and temporary-consumer cleanup. They do not authenticate the pinned dependency, test the actual library, or establish a release candidate.

The browser harness listens for unhandled rejections in the parent and every iframe before bundle evaluation. Workers report success only after a short observation window in their own realm. Native rejection probes check the monitors; handled-rejection controls must still pass. The harness records uncaught parent/iframe errors as well as promise rejections, including failure values that cannot be string-converted. It consumes only its exact expected probes, so unrelated failures remain failures. This bounded smoke check cannot guarantee that arbitrary future asynchronous work will never reject. Browser success is separate from package freshness, installed-consumer verification and release eligibility.
