'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { root } = require('./package-layout');
const { parseArgs, requireTarball, run, candidate } = require('./release-tools');
const options = parseArgs(process.argv.slice(2), ['tarball', 'node']);
const release = requireTarball(options);
const consumer = require('./consumer-package')(release.tarball);

try {
  require('./validate-package')(consumer.root);
  run(process.execPath, [path.join(root, 'scripts/lib/check-library-readme.cjs'), '--package', consumer.root], {
    stdio: 'inherit'
  });
  const names = Object.keys(require(consumer.root));

  // Place the executable fixtures beside the installed node_modules so even
  // Node 8 resolves the same bare package specifiers as a consumer.
  for (const relative of [
    'consumer/commonjs.js',
    'consumer/function-entry.cjs',
    'consumer/function-entry.mjs',
    'helpers/callback-invocation-contract.js',
    'helpers/async-delivery-contract.js'
  ]) {
    const target = path.join(consumer.temp, 'test', relative);

    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(root, 'test', relative), target);
  }

  const commonjs = path.join(consumer.temp, 'test/consumer/commonjs.js');
  const commonjsEntry = path.join(consumer.temp, 'test/consumer/function-entry.cjs');
  const esmEntry = path.join(consumer.temp, 'test/consumer/function-entry.mjs');

  assert.throws(() => require('node:module').createRequire(commonjsEntry)('go-logs/src/internal/callbacks.js'), {
    code: 'ERR_PACKAGE_PATH_NOT_EXPORTED'
  });
  const runtimes = [...new Set([process.execPath, ...options.nodes])];

  for (const runtime of runtimes) {
    const version = run(runtime, ['--version']);

    console.log('Installed package on ' + version);
    for (const order of ['root-first', 'instance-first', 'function-first', 'query-first'])
      run(runtime, [path.join(root, 'test/helpers/default-instance-order.cjs'), consumer.root, order], {
        cwd: consumer.temp
      });
    const commonjsOutput = run(runtime, [commonjs], { cwd: consumer.temp });

    assert.ok(
      commonjsOutput.includes('CommonJS source, subpaths and readable/minified consumers passed on ' + version + '.'),
      'Installed CommonJS consumer exited before completion'
    );
    console.log(commonjsOutput);
    console.log(
      run(runtime, [path.join(root, 'test/consumer/walkthrough.js'), consumer.root, path.join(root, 'README_V2.md')], {
        cwd: consumer.temp
      })
    );
    console.log(
      run(runtime, [path.join(root, 'test/consumer/optional-capabilities.js'), consumer.root], { cwd: consumer.temp })
    );
    console.log(
      run(runtime, [path.join(root, 'test/consumer/async-delivery-capabilities.js'), consumer.root], {
        cwd: consumer.temp
      })
    );
    for (const file of ['src/createAsyncDelivery.js', 'dist/go-logs.js', 'dist/go-logs.min.js']) {
      assert.equal(
        run(
          runtime,
          [path.join(root, 'test/helpers/async-delivery-capture-check.cjs'), path.join(consumer.root, file), 'normal'],
          { cwd: consumer.temp }
        ),
        'ASYNC_DELIVERY_COMPLETED',
        'Captured Promise capabilities failed on ' + version + ' / ' + file
      );
    }

    for (const name of names) run(runtime, [commonjsEntry, name], { cwd: consumer.temp });
    console.log('Focused CommonJS entry imports: ' + names.length);
    if (require('./runtime-support')(version)) {
      for (const name of names) run(runtime, [esmEntry, name], { cwd: consumer.temp });
      console.log('Focused ESM entry imports: ' + names.length);
      const capabilityCases = require('../test/consumer/optional-capabilities').cases;
      let nativeCases = 0;

      for (let index = 0; index < capabilityCases.length; index++) {
        // Node 12's own CJS export lexer requires Set. Unused-constructor
        // probes isolate library code in VM/browser realms, not the host loader.
        if (capabilityCases[index].libraryOnly) continue;
        nativeCases++;
        run(runtime, [path.join(root, 'test/consumer/optional-capabilities-esm.mjs'), consumer.root, String(index)], {
          cwd: consumer.temp
        });
      }

      console.log('Native ESM before-load capability checks: ' + nativeCases);
      const asyncCases = require('../test/helpers/async-delivery-capabilities-contract')().cases;
      let asyncNativeCases = 0;

      for (let index = 0; index < asyncCases.length; index++) {
        // Node's ESM loader requires then; Node12/14 also use resolve. Fresh
        // CJS, VM and browser cases still test all missing-then combinations.
        if (
          asyncCases[index].nativeLoaderRequiresThen ||
          (Number(version.split('.')[0].slice(1)) <= 14 && asyncCases[index].resolve)
        )
          continue;
        asyncNativeCases++;
        assert.equal(
          run(
            runtime,
            [path.join(root, 'test/consumer/async-delivery-capabilities-esm.mjs'), consumer.root, String(index)],
            { cwd: consumer.temp }
          ),
          'ASYNC_DELIVERY_ESM_CAPABILITIES_COMPLETED',
          'Native ESM capability child exited before completion'
        );
      }

      console.log(
        'Native ESM async before-load checks: ' +
          asyncNativeCases +
          '; host-dependent method cases covered in CJS/VM/browser'
      );
    }
  }

  require('./test-types')(consumer.root, runtimes);
  run(process.execPath, ['--test', 'test/readme-examples.test.js'], {
    stdio: 'inherit',
    env: { ...process.env, GO_LOGS_PACKAGE_ROOT: consumer.root }
  });
  assert.equal(candidate(release.tarball).sha256, release.sha256, 'Release bytes changed during verification');
  console.log(JSON.stringify(release));
} finally {
  consumer.cleanup();
}
