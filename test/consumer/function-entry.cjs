'use strict';

const assert = require('assert');

const name = process.argv[2];
let completed = name !== 'createAsyncDelivery';

process.on('beforeExit', function () {
  assert.strictEqual(completed, true, 'Focused adapter child exited before completion');
});
const specifier = 'go-logs/' + name;
const root = require.resolve('go-logs');

delete global.console;

const entry = require(specifier);

assert.strictEqual(require.cache[root], undefined, specifier + ' loaded the package root');
assert.strictEqual(typeof entry, name === 'defaultLogger' ? 'object' : 'function');

if (name === 'createAsyncDelivery')
  assert.strictEqual(require.cache[require.resolve('go-logs/src/Logger.js')], undefined, 'adapter imported Logger');

const Constructor = require('go-logs/Logger');
const originalSetName = Constructor.prototype.setName;
let constructions = 0;

Constructor.prototype.setName = function (name) {
  constructions++;

  return originalSetName.call(this, name);
};

const api = require('go-logs');

const rootConstructions = name === 'defaultLogger' ? 0 : 1;

assert.strictEqual(constructions, rootConstructions, 'root must expose an initialized default');
if (name === 'createAsyncDelivery') {
  const delivery = entry(function () {});

  delivery.consume('cold');
  delivery
    .close()
    .then(function (report) {
      assert.strictEqual(report.succeeded, 1);
      completed = true;
    })
    .catch(function (error) {
      process.stderr.write(String(error.stack || error));
      process.exitCode = 1;
    });
  assert.strictEqual(constructions, rootConstructions, 'adapter changed the default');
}

assert.strictEqual(entry, api[name]);
const history = api.createMemoryHandler();

api.defaultLogger.clearHandlers().addHandler(history);
assert.strictEqual(constructions, rootConstructions, 'configuration must reuse the default');
assert.strictEqual(require('go-logs/src/defaultLogger.js'), api.defaultLogger);
assert.strictEqual(api.getDefaultLogger, undefined);
for (const retired of [
  'go-logs/getDefaultLogger',
  'go-logs/src/getDefaultLogger.js',
  'go-logs/isEnabled',
  'go-logs/isEnabled.js'
]) {
  assert.throws(() => require(retired), /Cannot find module|not defined by "exports"/);
}

Constructor.prototype.setName = originalSetName;
assert.strictEqual(require('go-logs/info')('subpath'), true);
assert.strictEqual(history.getRecords()[0].message, 'subpath');
