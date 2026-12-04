'use strict';

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function fresh() {
  for (const file of Object.keys(require.cache)) {
    if (file === path.join(root, 'index.js') || file.startsWith(path.join(root, 'src') + path.sep))
      delete require.cache[file];
  }

  return require('..');
}

function withConsole(fake, fn) {
  const original = global.console;

  try {
    global.console = fake;

    return fn();
  } finally {
    global.console = original;
  }
}

function spyConsole() {
  const calls = [];
  const fake = {};

  for (const method of ['log', 'trace', 'debug', 'info', 'warn', 'error']) {
    fake[method] = function (...args) {
      assert.equal(this, fake);
      calls.push({ method, args });
    };
  }

  return { fake, calls };
}

describe('default console integration', function () {
  for (const level of ['all', 'trace', 'debug', 'info', 'warn', 'error', 'fatal']) {
    it(`routes ${level} with exact message/parameters and console receiver`, function () {
      const { fake, calls } = spyConsole();

      withConsole(fake, function () {
        const { log } = fresh();
        const error = new Error('message'),
          param = { id: 2 };

        assert.equal(log(level, error, undefined, null, false, param), true);
        assert.deepEqual(calls, [
          {
            method: level === 'fatal' ? 'error' : level === 'all' ? 'log' : level,
            args: [error, undefined, null, false, param]
          }
        ]);
      });
    });
  }

  for (const name of [undefined, 'notice', '__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
    it(`custom level name ${String(name)} safely falls back to console.log`, function () {
      const { fake, calls } = spyConsole();

      withConsole(fake, function () {
        const { defaultLogger, LogLevel } = fresh();

        defaultLogger.log(LogLevel(350, name), 'hello', 42);
        assert.deepEqual(calls, [{ method: 'log', args: ['hello', 42] }]);
      });
    });
  }

  it('uses the current console even when it is replaced after import', function () {
    const old = spyConsole(),
      replacement = spyConsole();

    withConsole(old.fake, function () {
      const { info } = fresh();

      withConsole(replacement.fake, () => info('new console'));
    });
    assert.equal(old.calls.length, 0);
    assert.deepEqual(replacement.calls, [{ method: 'info', args: ['new console'] }]);
  });
  for (const missing of [undefined, null, false, 'not a function']) {
    it(`a noncallable console method falls back to log: ${String(missing)}`, function () {
      const { fake, calls } = spyConsole();

      fake.warn = missing;
      withConsole(fake, () => fresh().warn('warning'));
      assert.deepEqual(calls, [{ method: 'log', args: ['warning'] }]);
    });
  }

  for (const fake of [undefined, null, {}, { log: 1, info: false }]) {
    it('import and logging are safe with absent console output functions', function () {
      withConsole(fake, () => assert.equal(fresh().info('no sink'), true));
    });
  }

  it('an initially missing console can be supplied later', function () {
    const spy = spyConsole();

    withConsole(undefined, function () {
      const api = fresh();

      withConsole(spy.fake, () => api.info('late console'));
    });
    assert.deepEqual(spy.calls, [{ method: 'info', args: ['late console'] }]);
  });
  it('repeated access never duplicates the default console handler', function () {
    const { fake, calls } = spyConsole();

    withConsole(fake, function () {
      const { defaultLogger, info } = fresh();
      const instance = defaultLogger;

      for (let i = 0; i < 100; i++) {
        assert.equal(defaultLogger, instance);
        assert.equal(info(i), true);
      }

      assert.equal(instance.getAllHandlers().length, 1);
    });
    assert.equal(calls.length, 100);
    assert.deepEqual(
      calls.map((call) => call.args[0]),
      Array.from({ length: 100 }, (_, index) => index)
    );
  });
  it('clearing default handlers does not silently reinstall them', function () {
    const { fake, calls } = spyConsole();

    withConsole(fake, function () {
      const { defaultLogger, info } = fresh();

      defaultLogger.clearHandlers();
      assert.equal(defaultLogger.getAllHandlers().length, 0);
      assert.equal(info('silent'), false);
    });
    assert.equal(calls.length, 0);
  });
  it('OFF produces no output', function () {
    const { fake, calls } = spyConsole();

    withConsole(fake, function () {
      const { defaultLogger, info } = fresh();

      defaultLogger.setLevel('off');
      assert.equal(info('silent'), false);
    });
    assert.equal(calls.length, 0);
  });
  it('console failures propagate unchanged', function () {
    const error = new Error('console output failed');

    withConsole(
      {
        info() {
          throw error;
        }
      },
      () =>
        assert.throws(
          () => fresh().info('message'),
          (thrown) => thrown === error
        )
    );
  });
});
