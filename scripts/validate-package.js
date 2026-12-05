'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { root, consumerManifest, inventory, sourceFiles, generatedEntries } = require('./package-layout');
const normalise = (text) => text.replace(/\r\n/g, '\n');

module.exports = function validate(directory) {
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8'));

  assert.deepEqual(manifest, consumerManifest(), 'Consumer metadata differs');
  const entries = generatedEntries();
  const expectedFiles = sourceFiles()
    .concat(Object.keys(entries))
    .concat([
      'package.json',
      'dist/go-logs.js',
      'dist/go-logs.js.map',
      'dist/go-logs.min.js',
      'dist/go-logs.min.js.map'
    ])
    .sort();

  assert.deepEqual(inventory(directory), expectedFiles, 'Unexpected package inventory');
  for (const file of sourceFiles()) {
    if (file.endsWith('.png')) {
      assert.deepEqual(
        fs.readFileSync(path.join(directory, file)),
        fs.readFileSync(path.join(root, file)),
        'Stale packaged source: ' + file
      );
      continue;
    }

    assert.equal(
      normalise(fs.readFileSync(path.join(directory, file), 'utf8')),
      normalise(fs.readFileSync(path.join(root, file), 'utf8')),
      'Stale packaged source: ' + file
    );
  }

  for (const [file, source] of Object.entries(entries)) {
    assert.equal(
      normalise(fs.readFileSync(path.join(directory, file), 'utf8')),
      source,
      'Stale generated entry: ' + file
    );
  }

  const api = require('../index.js');
  const expected = Object.keys(api).sort();
  const entrySubpaths = expected.map((name) => './' + name);
  const publishedSubpaths = Object.keys(manifest.exports)
    .filter((name) => name !== '.' && manifest.exports[name].import?.default?.endsWith('.mjs'))
    .sort();

  assert.deepEqual(publishedSubpaths, entrySubpaths, 'Focused subpaths differ from root exports');
  const license = normalise(fs.readFileSync(path.join(root, 'LICENSE.md'), 'utf8')).trim();

  for (const suffix of ['.js', '.min.js']) {
    const source = fs.readFileSync(path.join(directory, 'dist/go-logs' + suffix), 'utf8');

    assert(normalise(source).includes(license), 'Missing own MIT licence');
    const scope = {},
      commonjs = { exports: {} },
      exportsOnly = { exports: {} };

    vm.runInNewContext(source, scope, { timeout: 5000 });
    vm.runInNewContext(source, { module: commonjs, exports: commonjs.exports }, { timeout: 5000 });
    vm.runInNewContext(source, exportsOnly, { timeout: 5000 });
    assert.deepEqual(Object.keys(scope), ['goLogs'], 'Unexpected browser/worker global in ' + suffix);
    assert.deepEqual(Object.keys(exportsOnly.exports), ['goLogs'], 'Unexpected exports-only UMD property in ' + suffix);
    let amd;
    const define = (dependencies, factory) => {
      assert.equal(dependencies.length, 0);
      amd = factory();
    };

    define.amd = {};
    vm.runInNewContext(source, { define }, { timeout: 5000 });
    for (const api of [scope.goLogs, commonjs.exports, amd, exportsOnly.exports.goLogs]) {
      assert.deepEqual(Object.keys(api).sort(), expected);
      assert.equal(api.default, api);
      const history = api.createMemoryHandler({ capacity: 2 });
      const logger = new api.Logger({ handlers: [history] }).withContext({ component: 'build' });

      assert.equal(
        logger.logLazy('info', () => ({ message: 'smoke', params: [42] })),
        true
      );
      const [record] = history.getRecords();

      assert.equal(record.message, 'smoke');
      assert.equal(record.level, api.LogLevel.INFO);
      assert.equal(record.params[0], 42);
      assert.equal(record.context.component, 'build');
    }
  }

  const readable = fs.readFileSync(path.join(directory, 'dist/go-logs.js'), 'utf8');
  const compressed = fs.readFileSync(path.join(directory, 'dist/go-logs.min.js'), 'utf8');

  assert(compressed.length < readable.length * 0.75, 'Minified artefact must materially compress the readable bundle');
  require('./lib/source-maps')(
    directory,
    sourceFiles().filter((file) => file.endsWith('.js'))
  );
  const documents = {};

  for (const file of ['README.md', 'docs/API.md', 'CHANGELOG.md', 'docs/migration.md']) {
    const document = fs.readFileSync(path.join(directory, file), 'utf8');

    documents[file] = document;
    for (const [, target] of document.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(?:https?:|mailto:|#)/.test(target)) continue;
      assert(
        fs.existsSync(path.resolve(directory, path.dirname(file), target.split('#')[0])),
        'Missing packaged link: ' + target
      );
    }
  }

  require('./documentation-documents').validateLinks(documents, directory);
};
