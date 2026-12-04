'use strict';

const assert = require('node:assert/strict');
const { describe, it, beforeEach } = require('node:test');

module.exports = function defaultLoggerContract(label, load) {
  describe(label, () => {
    let api;

    beforeEach(() => {
      api = load();
    });

    it('exports LogLevel independently and retains callable/copy construction', () => {
      assert.ok(api.defaultLogger instanceof api.Logger);
      assert.equal(Object.prototype.hasOwnProperty.call(api, 'getDefaultLogger'), false);
      assert.equal(typeof api.LogLevel, 'function');
      assert.equal(Object.prototype.hasOwnProperty.call(api, 'Level'), false);
      assert.equal(Object.prototype.hasOwnProperty.call(api.Logger, 'Level'), false);
      assert.deepEqual(Object.keys(api.Logger), []);
      assert.equal(api.LogLevel.name, 'LogLevel');
      const custom = api.LogLevel(350, 'notice');

      assert.ok(custom instanceof api.LogLevel);
      assert.equal(custom.value, 350);
      for (const name of [...Object.keys(api.Logger.prototype), 'getDefault'])
        assert.equal(api.Logger[name], undefined, name);
      const instance = new api.Logger();

      assert.equal(api.Logger(instance), instance);
      assert.notEqual(new api.Logger(instance), instance);
    });

    it('exposes a real stable instance with the default configuration', () => {
      const { defaultLogger } = api;

      assert.equal(typeof defaultLogger, 'object');
      assert.ok(defaultLogger instanceof api.Logger);
      assert.equal(api.defaultLogger, defaultLogger);
      assert.equal(defaultLogger.getName(), 'default');
      assert.equal(defaultLogger.getLevel(), api.LogLevel.ALL);
      assert.equal(defaultLogger.getAllHandlers().length, 1);
      assert.equal(defaultLogger.getAllHandlers()[0], api.consoleHandler);
      assert.equal(defaultLogger.getAllFilters().length, 0);
      assert.equal(defaultLogger.getAllTransformers().length, 0);
      assert.equal(defaultLogger.getFormatter(), null);
    });

    it('shares configuration while named functions preserve receivers and clearing', () => {
      assert.ok(api.defaultLogger instanceof api.Logger);
      assert.equal(Object.prototype.hasOwnProperty.call(api, 'getDefaultLogger'), false);
      const instance = api.defaultLogger;
      const observed = [];

      instance
        .clearHandlers()
        .setLevel(api.LogLevel.WARN)
        .addHandler(function (record) {
          observed.push([this, record]);
        });
      const { info, warn, isLevelEnabled } = api;

      assert.equal(isLevelEnabled.call({}, api.LogLevel.INFO), false);
      assert.equal(info.call({}, 'hidden'), false);
      assert.equal(warn.call({}, 'accepted'), true);
      assert.equal(observed[0][0], instance);
      assert.equal(observed[0][1].message, 'accepted');
      instance.clearHandlers();
      assert.equal(warn('silent'), false);
      assert.equal(api.defaultLogger, instance);
      assert.equal(instance.getAllHandlers().length, 0);
      assert.equal(new api.Logger().getLevel(), api.LogLevel.ALL);
      assert.equal(new api.Logger().getAllHandlers().length, 0);
    });

    it('keeps late prototype dispatch and bypasses own default method overrides', () => {
      assert.ok(api.defaultLogger instanceof api.Logger);
      assert.equal(Object.prototype.hasOwnProperty.call(api, 'getDefaultLogger'), false);
      const instance = api.defaultLogger;

      instance.clearHandlers().addHandler(() => {});
      instance.info = () => assert.fail('own info must not replace named info');
      assert.equal(api.info('original prototype'), true);
      const original = api.Logger.prototype.info;
      let seen;

      api.Logger.prototype.info = function (...args) {
        seen = [this, args];

        return 'patched';
      };

      try {
        assert.equal(api.info.call({}, 'value', 7), 'patched');
        assert.deepEqual(seen, [instance, ['value', 7]]);
      } finally {
        api.Logger.prototype.info = original;
      }
    });

    it('preserves internal log overrides through named severity methods', () => {
      assert.ok(api.defaultLogger instanceof api.Logger);
      assert.equal(Object.prototype.hasOwnProperty.call(api, 'getDefaultLogger'), false);
      const instance = api.defaultLogger;

      instance.clearHandlers().addHandler(() => {});
      let seen;

      instance.log = function (...args) {
        seen = [this, args];

        return 'instance log';
      };

      assert.equal(api.warn('value', 42), 'instance log');
      assert.deepEqual(seen, [instance, [api.LogLevel.WARN, 'value', 42]]);
      assert.equal(api.log(api.LogLevel.INFO, 'prototype log'), true);
    });
  });
};
