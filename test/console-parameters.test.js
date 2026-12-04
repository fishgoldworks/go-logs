'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');

for (const entry of [
  '..',
  require('node:path').join(require('./helpers/package-root'), 'dist/go-logs.js'),
  require('node:path').join(require('./helpers/package-root'), 'dist/go-logs.min.js')
]) {
  for (const spreadable of [false, 'throw']) {
    test(`${entry} forwards lazy parameter elements without reading concat spreadability (${spreadable})`, () => {
      const { Logger, consoleHandler } = require(entry);
      const params = [1, undefined, 2];

      Object.defineProperty(
        params,
        Symbol.isConcatSpreadable,
        spreadable === 'throw'
          ? {
              get() {
                throw new Error('concat hook must not run');
              }
            }
          : { value: false }
      );
      // Parameters are indexed arguments, including arrays with custom iterators.
      params[Symbol.iterator] = function* () {
        yield 'unexpected iterator value';
      };

      const original = global.console;
      const calls = [];
      const sink = {
        info(...args) {
          assert.equal(this, sink);
          calls.push(args);
        }
      };

      try {
        global.console = sink;
        assert.equal(
          new Logger({ handlers: [consoleHandler] }).logLazy('info', () => ({ message: 'message', params })),
          true
        );
      } finally {
        global.console = original;
      }

      assert.deepEqual(calls, [['message', 1, undefined, 2]]);
    });
  }
}
