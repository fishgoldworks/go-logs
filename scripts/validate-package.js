'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { root, consumerManifest, inventory, sourceFiles } = require('./package-layout');
const normalise = (text) => text.replace(/\r\n/g, '\n');
module.exports = function validate(directory) {
  assert.deepEqual(
    JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8')),
    consumerManifest(),
    'Consumer metadata differs'
  );
  const expectedFiles = sourceFiles()
    .concat(['package.json', 'dist/go-logs.js', 'dist/go-logs.min.js', 'dist/go-logs.min.js.map'])
    .sort();
  assert.deepEqual(inventory(directory), expectedFiles, 'Unexpected package inventory');
  for (const file of sourceFiles()) {
    assert.equal(
      normalise(fs.readFileSync(path.join(directory, file), 'utf8')),
      normalise(fs.readFileSync(path.join(root, file), 'utf8')),
      'Stale packaged source: ' + file
    );
  }
  const expected = Object.keys(require('../index.js')).sort();
  for (const suffix of ['.js', '.min.js']) {
    const source = fs.readFileSync(path.join(directory, 'dist/go-logs' + suffix), 'utf8');
    assert(source.includes(fs.readFileSync(path.join(root, 'LICENSE.md'), 'utf8').trim()), 'Missing own MIT licence');
    assert(
      source.includes(fs.readFileSync(path.join(root, 'THIRD-PARTY-NOTICES.txt'), 'utf8').trim()),
      'Missing bundled dependency notice'
    );
    const scope = {},
      commonjs = { exports: {} },
      exportsOnly = { exports: {} };
    vm.runInNewContext(source, scope, { timeout: 5000 });
    vm.runInNewContext(source, { module: commonjs, exports: commonjs.exports }, { timeout: 5000 });
    vm.runInNewContext(source, exportsOnly, { timeout: 5000 });
    let amd;
    const define = (dependencies, factory) => {
      assert.equal(dependencies.length, 0);
      amd = factory();
    };
    define.amd = {};
    vm.runInNewContext(source, { define }, { timeout: 5000 });
    for (const api of [scope.Logs, commonjs.exports, amd, exportsOnly.exports.Logs]) {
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
      assert.equal(record.level, api.Level.INFO);
      assert.equal(record.params[0], 42);
      assert.equal(record.context.component, 'build');
    }
  }
  const readable = fs.readFileSync(path.join(directory, 'dist/go-logs.js'), 'utf8');
  const compressed = fs.readFileSync(path.join(directory, 'dist/go-logs.min.js'), 'utf8');
  assert(compressed.length < readable.length * 0.75, 'Minified artefact must materially compress the readable bundle');
  assert.match(compressed, /\/\/# sourceMappingURL=go-logs\.min\.js\.map\s*$/);
  const map = JSON.parse(fs.readFileSync(path.join(directory, 'dist/go-logs.min.js.map'), 'utf8'));
  assert.equal(map.file, 'go-logs.min.js');
  assert.deepEqual(map.sources, ['go-logs.js']);
  assert.equal(map.sourcesContent.length, 1);
  assert.equal(normalise(map.sourcesContent[0]), normalise(readable), 'Stale embedded source-map content');
  const documents = {};
  for (const file of ['README.md', 'docs/API.md', 'CHANGELOG.md', 'migration.md']) {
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
