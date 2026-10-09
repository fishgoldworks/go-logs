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
  const runtimes = [...new Set([process.execPath, ...options.nodes])];
  for (const runtime of runtimes) {
    console.log('Installed package on ' + run(runtime, ['--version']));
    console.log(run(runtime, [path.join(root, 'test/consumer/commonjs.js'), consumer.root], { cwd: consumer.temp }));
    console.log(
      run(runtime, [path.join(root, 'test/consumer/optional-capabilities.js'), consumer.root], { cwd: consumer.temp })
    );
    const version = run(runtime, ['--version']);
    if (require('./runtime-support')(version)) {
      const file = path.join(consumer.temp, 'consumer.mjs');
      fs.writeFileSync(
        file,
        "import assert from 'assert'; import api, {Logger, Level, createMemoryHandler} from 'go-logs';\n" +
          "import FocusedLogger from 'go-logs/src/Logger.js'; const {Level: FocusedLevel, info} = FocusedLogger;\n" +
          'assert.strictEqual(FocusedLogger, Logger); assert.strictEqual(FocusedLevel, Level); assert.strictEqual(info, Logger.info); ' +
          'assert.strictEqual(api.Logger, Logger); assert.strictEqual(api.Level, Level); const memory = createMemoryHandler(); ' +
          "new Logger({handlers:[memory]}).info('installed'); assert.strictEqual(memory.getRecords()[0].message, 'installed');\n"
      );
      run(runtime, [file], { cwd: consumer.temp });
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
