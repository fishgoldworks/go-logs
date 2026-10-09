'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { npm, candidate } = require('./release-tools');
const { consumerManifest } = require('./package-layout');

module.exports = function install(tarball) {
  const release = candidate(tarball);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-consumer-'));
  const cleanup = () => fs.rmSync(temp, { recursive: true, force: true });
  try {
    fs.writeFileSync(path.join(temp, 'package.json'), '{"name":"go-logs-consumer","private":true}\n');
    // A clean npm cache may contain dependency tarballs without registry metadata.
    // Install the already pinned dependency explicitly to keep this check offline.
    const dependencyRoot = path.dirname(require.resolve('go-constant/package.json'));
    assert.equal(
      require(path.join(dependencyRoot, 'package.json')).version,
      consumerManifest().dependencies['go-constant']
    );
    const [dependency] = JSON.parse(
      npm(['pack', '--ignore-scripts', '--json', '--pack-destination', temp], { cwd: dependencyRoot })
    );
    npm(
      [
        'install',
        '--offline',
        '--ignore-scripts',
        '--no-audit',
        '--no-fund',
        '--package-lock=false',
        path.join(temp, dependency.filename),
        release.tarball
      ],
      { cwd: temp }
    );
    return { root: path.join(temp, 'node_modules/go-logs'), temp, cleanup, release };
  } catch (error) {
    cleanup();
    throw error;
  }
};
