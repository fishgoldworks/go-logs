'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { describe, it } = require('node:test');
const publicContract = require('./helpers/public-contract');

for (const file of ['go-logs.js', 'go-logs.min.js']) {
  const fullPath = path.join(require('./helpers/package-root'), 'dist', file);

  function load(mode = 'browser', consoleValue = {}) {
    const context = { console: consoleValue };
    let amd;

    if (mode === 'amd') {
      context.define = function (dependencies, factory) {
        assert.equal(dependencies.length, 0);
        amd = factory();
      };

      context.define.amd = {};
    }

    if (mode === 'commonjs') context.exports = (context.module = { exports: {} }).exports;
    if (mode === 'exports-only') context.exports = {};
    vm.runInNewContext(fs.readFileSync(fullPath, 'utf8'), context, { filename: file, timeout: 1000 });

    return mode === 'amd'
      ? amd
      : mode === 'commonjs'
        ? context.module.exports
        : mode === 'exports-only'
          ? context.exports.goLogs
          : context.goLogs;
  }

  publicContract(`${file} browser-global public contract`, () => load());
  describe(`${file} loading and default console parity`, function () {
    it('ships an MIT-only bundle without go-constant', function () {
      const text = fs.readFileSync(fullPath, 'utf8');

      assert.doesNotMatch(text, /go-constant|GNU LESSER GENERAL PUBLIC LICENSE/);
      assert.match(text, /Copyright \(c\) 2022 Michael Ko/);
      assert.match(text, /^MIT License$/m);
    });
    for (const mode of ['browser', 'amd', 'commonjs', 'exports-only']) {
      it(`loads through ${mode} without dependencies, window, or document`, function () {
        const { Logger, LogLevel, LogRequest } = load(mode);
        let record;

        new Logger({
          handlers: [
            (req) => {
              record = req;
            }
          ]
        }).warn('hello', 42);
        assert.equal(record instanceof LogRequest, true);
        assert.equal(record.level, LogLevel.WARN);
        assert.equal(record.message, 'hello');
        assert.deepEqual(Array.from(record.params), [42]);
      });
    }

    it('can be required directly from Node', function () {
      delete require.cache[require.resolve(fullPath)];
      const api = require(fullPath);
      let request;

      api.defaultLogger.clearHandlers().addHandler((req) => {
        request = req;
      });
      assert.equal(api.info('CJS'), true);
      assert.equal(request.message, 'CJS');
    });
    it('has one console handler and preserves routing and arguments over repeated calls', function () {
      const calls = [];
      const consoleValue = {};

      for (const method of ['log', 'trace', 'debug', 'info', 'warn', 'error']) {
        consoleValue[method] = function (...args) {
          assert.equal(this, consoleValue);
          calls.push({ method, args });
        };
      }

      const { defaultLogger, log } = load('browser', consoleValue);

      for (let round = 0; round < 3; round++) {
        for (const level of ['all', 'trace', 'debug', 'info', 'warn', 'error', 'fatal']) {
          const params = { round };

          assert.equal(log(level, level + ' message', params), true);
          assert.deepEqual(calls.at(-1), {
            method: level === 'fatal' ? 'error' : level === 'all' ? 'log' : level,
            args: [level + ' message', params]
          });
        }
      }

      assert.equal(calls.length, 21);
      assert.equal(defaultLogger.getAllHandlers().length, 1);
    });
    it('loads and logs without a console', function () {
      const context = { console: undefined };

      vm.runInNewContext(fs.readFileSync(fullPath, 'utf8'), context, { filename: file, timeout: 1000 });
      assert.equal(context.goLogs.info('no console'), true);
    });
    it('works when the surrounding script uses strict mode', function () {
      const context = { console: {} };

      vm.runInNewContext('"use strict";\n' + fs.readFileSync(fullPath, 'utf8'), context, {
        filename: file,
        timeout: 1000
      });
      assert.equal(context.goLogs.LogLevel.INFO.value, 300);
    });
  });
}
