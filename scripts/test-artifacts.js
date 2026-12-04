'use strict';

const { packageRoot, root } = require('./package-layout');
const { parseArgs, requireTarball, run, candidate } = require('./release-tools');
const options = parseArgs(process.argv.slice(2), ['tarball']);
let consumer;

try {
  if (options.tarball) consumer = require('./consumer-package')(requireTarball(options).tarball);
  const directory = consumer ? consumer.root : process.env.GO_LOGS_PACKAGE_ROOT || packageRoot;

  require('./validate-package')(directory);
  run(
    process.execPath,
    [
      '--test',
      'test/artifacts.test.js',
      'test/api-additions.test.js',
      'test/accessor-and-reentrancy.test.js',
      'test/performance-safety.test.js',
      'test/console-parameters.test.js',
      'test/callback-invocation.test.js',
      'test/optional-capabilities.test.js'
    ],
    { cwd: root, stdio: 'inherit', env: { ...process.env, GO_LOGS_PACKAGE_ROOT: directory } }
  );
  if (consumer)
    require('node:assert/strict').equal(
      candidate(consumer.release.tarball).sha256,
      consumer.release.sha256,
      'Release bytes changed during verification'
    );
} finally {
  if (consumer) consumer.cleanup();
}
