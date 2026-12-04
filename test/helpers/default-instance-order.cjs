'use strict';

const assert = require('assert');
const path = require('path');
const root = path.resolve(process.argv[2]);
const order = process.argv[3];
const Logger = require(path.join(root, 'src/Logger.js'));
const originalSetName = Logger.prototype.setName;
let constructions = 0;

Logger.prototype.setName = function (name) {
  constructions++;

  return originalSetName.call(this, name);
};

Object.defineProperty(global, 'console', {
  configurable: true,
  get: function () {
    throw new Error('Import touched console');
  }
});

require(path.join(root, 'src/LogLevel.js'));
const logging = require(path.join(root, 'src/internal/defaultLogging.js'));

assert.strictEqual(constructions, 0, 'independent and function-only imports must stay cold');
let first;

if (order === 'function-first') {
  const originalInfo = Logger.prototype.info;

  Logger.prototype.info = function () {
    first = this;
    this.setLevel('warn');

    return 'configured';
  };

  assert.strictEqual(logging.info(), 'configured');
  Logger.prototype.info = originalInfo;
} else if (order === 'query-first') {
  const originalQuery = Logger.prototype.isLevelEnabled;

  Logger.prototype.isLevelEnabled = function (level) {
    first = this;
    this.setLevel('warn');

    return originalQuery.call(this, level);
  };

  assert.strictEqual(logging.isLevelEnabled('warn'), true);
  Logger.prototype.isLevelEnabled = originalQuery;
} else if (order === 'instance-first') {
  first = require(path.join(root, 'src/defaultLogger.js'));
  first.setLevel('warn');
} else {
  assert.strictEqual(order, 'root-first');
}

const api = require(root);

assert.strictEqual(constructions, 1, 'root must expose one initialized default');
assert.strictEqual(typeof api.defaultLogger, 'object');
assert.ok(api.defaultLogger instanceof Logger);
assert.strictEqual(api.getDefaultLogger, undefined);
assert.strictEqual(require(path.join(root, 'src/defaultLogger.js')), api.defaultLogger);
if (first) {
  assert.strictEqual(api.defaultLogger, first);
  assert.strictEqual(api.defaultLogger.getLevel(), api.LogLevel.WARN);
} else {
  api.defaultLogger.setLevel('warn');
}

const observed = [];

api.defaultLogger.clearHandlers().addHandler(function (record) {
  observed.push([this, record.message]);
});
assert.strictEqual(logging.info('hidden'), false);
assert.strictEqual(api.warn('accepted'), true);
assert.strictEqual(observed[0][0], api.defaultLogger);
assert.strictEqual(observed[0][1], 'accepted');
assert.strictEqual(constructions, 1);
