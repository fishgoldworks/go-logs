'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { describe, it } = require('node:test');
const manifest = require('../package.json');
const consumer = require('../scripts/package-layout').consumerManifest();
const lock = require('../package-lock.json');
const root = path.resolve(__dirname, '..');

describe('package and release configuration', function () {
  it('synchronizes package, lockfile and README release metadata', function () {
    assert.equal(manifest.version, '2.0.0');
    for (const metadata of [lock, lock.packages['']]) {
      assert.equal(metadata.name, manifest.name);
      assert.equal(metadata.version, manifest.version);
    }

    assert.equal(manifest.license, 'MIT');
    assert.equal(manifest.private, true);
    assert.equal(lock.packages[''].license, 'MIT');
    assert.equal(consumer.engines.node, '>=8.0.0');
    assert.equal(manifest.engine, undefined);
    assert.equal(typeof consumer.engines.node, 'string');
    assert(
      fs
        .readFileSync(path.join(root, 'README.md'), 'utf8')
        .includes('- **Version:** [' + manifest.version + '](CHANGELOG.md)')
    );
  });
  it('ships no runtime dependencies', function () {
    assert.equal(manifest.dependencies, undefined);
    assert.equal(consumer.dependencies, undefined);
    assert.equal(lock.packages[''].dependencies, undefined);
  });
  it('pins the dependency graph without local-machine paths', function () {
    for (const [name, version] of Object.entries({ ...manifest.dependencies, ...manifest.devDependencies })) {
      assert.match(version, /^\d+\.\d+\.\d+$/);
      const item = lock.packages['node_modules/' + name];

      assert.equal(item.version, version);
      assert(item.integrity);
      assert.match(item.resolved, /^https:\/\/registry\.npmjs\.org\//);
    }

    assert(!Object.keys(lock.packages).some((name) => name.startsWith('..')));
  });
  it('does not reference obsolete or nonexistent browser source maps', function () {
    for (const name of ['go-logs.js', 'go-logs.min.js']) {
      const source = fs.readFileSync(path.join(require('./helpers/package-root'), 'dist', name), 'utf8');
      const match = source.match(/\/\/# sourceMappingURL=(.+)/);

      if (match && !match[1].startsWith('data:'))
        assert(fs.existsSync(path.join(require('./helpers/package-root'), 'dist', match[1].trim())));
    }
  });
});
