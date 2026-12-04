'use strict';

const assert = require('node:assert/strict');
const { parseArgs, requireTarball, candidate, npm, run } = require('./release-tools');

async function verify() {
  const options = parseArgs(process.argv.slice(2), ['tarball', 'destination', 'node', 'browser']);
  const supplied = options.tarball ? requireTarball(options) : null;
  const node8 = process.env.GO_LOGS_NODE8;

  assert(node8, 'Set GO_LOGS_NODE8 to the Node 8.0.0 executable for the complete verification gate.');
  assert.equal(run(node8, ['--version']), 'v8.0.0', 'GO_LOGS_NODE8 must be exactly Node 8.0.0');
  const release = supplied || require('./pack-package')(options.destination);
  const consumer = require('./consumer-package')(release.tarball);

  try {
    assert.equal(candidate(release.tarball).sha256, release.sha256, 'Release bytes changed during installation');
    if (supplied) await require('./build').assertBundlesMatch(consumer.root);
    const env = { ...process.env, GO_LOGS_PACKAGE_ROOT: consumer.root };

    for (const command of ['test:docs', 'coverage', 'test:types', 'test:build', 'test:tooling', 'test:release']) {
      npm(['run', command], { stdio: 'inherit', env });
    }

    const tarballArgs = ['--', '--tarball', release.tarball];

    npm(['run', 'test:artifacts', ...tarballArgs], { stdio: 'inherit', env });
    npm(
      ['run', 'test:package', ...tarballArgs, '--node', node8, ...options.nodes.flatMap((node) => ['--node', node])],
      {
        stdio: 'inherit',
        env
      }
    );
    if (options.browser) npm(['run', 'test:browser', ...tarballArgs], { stdio: 'inherit', env });
    assert.equal(candidate(release.tarball).sha256, release.sha256, 'Release bytes changed during verification');
    console.log('Verified release candidate ' + JSON.stringify(release));
  } finally {
    consumer.cleanup();
  }
}

verify().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
