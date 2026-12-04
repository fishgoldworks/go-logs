'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { root, packageRoot } = require('../scripts/package-layout');
const capabilities = require('./consumer/optional-capabilities');

for (const [name, directory, bundles] of [
  ['source', root, false],
  ['package', process.env.GO_LOGS_PACKAGE_ROOT || packageRoot, true]
]) {
  for (const entry of capabilities.entries(directory, bundles)) {
    for (const scenario of capabilities.cases) {
      test(name + ' / ' + entry.name + ' / before-load ' + scenario.name, function () {
        capabilities.check(directory, entry, scenario);
      });
    }
  }
}

test('absence checks detect an eager optional-global dereference', function () {
  assert.throws(
    function () {
      capabilities.check(root, { file: 'index.js' }, { console: 'deleted' }, function (filename, source) {
        return filename === path.join(root, 'src/consoleHandler.js') ? 'console.info;\n' + source : source;
      });
    },
    function (error) {
      return error.name === 'ReferenceError' && /console/.test(error.message);
    }
  );
});

test('absence checks detect a lost method fallback independently of the global guard', function () {
  let changed = false;

  assert.throws(function () {
    capabilities.check(root, { file: 'index.js' }, { missing: ['info'] }, function (filename, source) {
      if (filename !== path.join(root, 'src/consoleHandler.js')) return source;
      const replacement = source.replace(/const output = [^;]+;/, 'const output = selected;');

      changed = replacement !== source;

      return replacement;
    });
  }, /Console dispatch count changed for info/);
  assert.equal(changed, true, 'The negative control must alter the real handler');
});

test('absence checks detect loss of the bundle global fallback', function () {
  const directory = process.env.GO_LOGS_PACKAGE_ROOT || packageRoot;

  for (const file of ['dist/go-logs.js', 'dist/go-logs.min.js']) {
    assert.throws(
      function () {
        capabilities.check(directory, { file, mode: 'global' }, { globals: ['globalThis'] }, function (_, source) {
          return 'globalThis;\n' + source;
        });
      },
      function (error) {
        return error.name === 'ReferenceError' && /globalThis/.test(error.message);
      }
    );
  }
});
