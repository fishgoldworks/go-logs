'use strict';

const assert = require('node:assert/strict');
const { describe, it, beforeEach } = require('node:test');

// These characterise observable behaviour at the optimised boundaries. Timing
// belongs in benchmarks/, not in flaky wall-clock assertions in the unit suite.
module.exports = function performanceContract(label, load) {
  describe(label, function () {
    let api, defaultLogger, Logger, LogLevel, LogRequest;

    beforeEach(function () {
      api = load();
      ({ defaultLogger, Logger, LogLevel, LogRequest } = api);
    });
    it('an entirely empty pipeline returns false without sampling the clock', function () {
      const logger = new Logger();
      const clock = Date.now;
      let samples = 0;

      Date.now = () => {
        samples++;

        return 12345;
      };

      try {
        assert.equal(logger.info('unobserved'), false);
      } finally {
        Date.now = clock;
      }

      assert.equal(samples, 0);
    });
    for (const formatter of [false, true]) {
      it(`no handlers still executes configured filters${formatter ? ' and formatter' : ''}`, function () {
        const events = [];
        const logger = new Logger({
          filters: [
            (r) => {
              events.push(['filter', r.message]);

              return true;
            }
          ],
          formatter: formatter
            ? (r) => {
                events.push(['formatter', r.message]);

                return 'changed';
              }
            : null
        });

        assert.equal(logger.info('message'), false);
        assert.deepEqual(
          events,
          formatter
            ? [
                ['filter', 'message'],
                ['formatter', 'message']
              ]
            : [['filter', 'message']]
        );
      });
    }

    it('a formatter alone still runs with no handlers', function () {
      let seen;
      const logger = new Logger({
        formatter: (r) => {
          seen = r;

          return 'changed';
        }
      });

      assert.equal(logger.log(350, 'message', 42), false);
      assert.equal(seen.level.value, 350);
      assert.equal(seen.message, 'message');
      assert.deepEqual(Array.from(seen.params), [42]);
    });
    it('a filter installing a handler affects only the next dispatch', function () {
      const seen = [];
      let first = true;
      const logger = new Logger({
        filters: [
          () => {
            if (first) {
              first = false;
              logger.addHandler((r) => {
                seen.push(r.message);
              });
            }

            return true;
          }
        ]
      });

      assert.equal(logger.info('first'), false);
      assert.equal(logger.info('second'), true);
      assert.deepEqual(seen, ['second']);
    });
    for (const count of [0, 1, 2, 3, 8, 64, 1024]) {
      it(`forwards ${count} parameters through native and overridable methods`, function () {
        const params = Array.from({ length: count }, (_, i) => (i % 2 ? { index: i } : undefined));
        let req;
        const logger = new Logger({
          handlers: [
            (r) => {
              req = r;
            }
          ]
        });

        assert.equal(logger.info('message', ...params), true);
        assert.deepEqual(Array.from(req.params), params);
        let forwarded;

        logger.log = function (...args) {
          assert.equal(this, logger);
          forwarded = args;

          return 'overridden';
        };

        assert.equal(logger.warn('override', ...params), 'overridden');
        assert.equal(forwarded[0], LogLevel.WARN);
        assert.equal(forwarded[1], 'override');
        assert.deepEqual(forwarded.slice(2), params);
      });
    }

    it('subclass log overrides remain observable through convenience methods', function () {
      class Custom extends Logger {
        log(...args) {
          this.last = args;

          return 'subclass';
        }
      }
      const logger = new Custom();

      assert.equal(logger.error('failure', 42), 'subclass');
      assert.deepEqual(logger.last, [LogLevel.ERROR, 'failure', 42]);
    });
    it('named wrappers still consult the current prototype method', function () {
      const old = Logger.prototype.info;
      const logger = defaultLogger;
      let seen;

      try {
        Logger.prototype.info = function (...args) {
          seen = [this, ...args];

          return 'patched';
        };

        assert.equal(api.info('value', 7), 'patched');
        assert.deepEqual(seen, [logger, 'value', 7]);
      } finally {
        Logger.prototype.info = old;
      }
    });
    for (const level of [350, '350', ' 3.5e2 ', -350, Number.MIN_VALUE, Number.MAX_VALUE]) {
      it(`numeric custom level ${String(level)} has fresh identity per accepted record`, function () {
        const records = [];
        const logger = new Logger({
          level: -Number.MAX_VALUE,
          handlers: [
            (r) => {
              records.push(r);
            }
          ]
        });

        assert.equal(logger.log(level, 'first'), true);
        assert.equal(logger.log(level, 'second'), true);
        assert.equal(records[0].level.value, Number(level));
        assert.equal(records[1].level.value, Number(level));
        assert.notEqual(records[0].level, records[1].level);
        assert.equal(LogLevel.get(records[0].level), undefined);
      });
    }

    it('an explicit custom LogLevel keeps identity through checks and formatting', function () {
      const custom = LogLevel(350, 'notice');
      let req;
      const logger = new Logger({
        formatter: (r) => r.message + '!',
        handlers: [
          (r) => {
            req = r;
          }
        ]
      });

      assert.equal(logger.isLevelEnabled(custom), true);
      assert.equal(logger.log(custom, 'message'), true);
      assert.equal(req.level, custom);
    });
    for (const input of [
      '__proto__',
      'constructor',
      'toString',
      'valueOf',
      'hasOwnProperty',
      '  info  ',
      'INFO',
      '1_000',
      '0b100',
      '0o100',
      '0x100',
      Symbol('level'),
      {},
      []
    ]) {
      it(`lookup does not coerce or inherit a map entry for ${String(input)}`, function () {
        assert.equal(LogLevel.get(input), undefined);
        assert.equal(new Logger().isLevelEnabled(input), false);
        assert.equal(
          new Logger({ handlers: [() => assert.fail('invalid level dispatched')] }).log(input, 'message'),
          false
        );
      });
    }

    it('lookup misses never invoke arbitrary coercion hooks', function () {
      const bad = {
        valueOf() {
          throw Error('valueOf');
        },
        toString() {
          throw Error('toString');
        },
        [Symbol.toPrimitive]() {
          throw Error('toPrimitive');
        }
      };

      assert.equal(LogLevel.get(bad), undefined);
      assert.equal(new Logger().isLevelEnabled(bad), false);
    });
    it('built-in lookup remains tied to the immutable enumeration', function () {
      const original = LogLevel.INFO;

      try {
        LogLevel.INFO = LogLevel(350, 'replacement');
        assert.equal(LogLevel.get(300), original);
        assert.equal(LogLevel.get('info'), original);
        assert.equal(LogLevel.get(original), original);
        assert.equal(LogLevel.get(LogLevel.INFO), undefined);
      } finally {
        LogLevel.INFO = original;
      }
    });
    it('custom objects with a built-in numeric value are not canonicalized by identity lookup', function () {
      const custom = LogLevel(300, 'custom info');
      let request;

      assert.equal(LogLevel.get(custom), undefined);
      new Logger({
        handlers: [
          (r) => {
            request = r;
          }
        ]
      }).log(custom, 'message');
      assert.equal(request.level, custom);
    });
    it('record fields retain exact descriptors while annotations remain writable', function () {
      let record;

      new Logger({
        handlers: [
          (r) => {
            record = r;
          }
        ]
      }).info('message', 42);
      assert.equal(record instanceof LogRequest, true);
      assert.deepEqual(Object.keys(record), ['message', 'level', 'params', 'timestamp']);
      for (const key of Object.keys(record))
        assert.deepEqual(Object.getOwnPropertyDescriptor(record, key), {
          value: record[key],
          enumerable: true,
          configurable: false,
          writable: false
        });
      assert.equal(Object.isExtensible(record), true);
      record.context = 'first';
      record.context = 'second';
      assert.equal(record.context, 'second');
      record.params.push(43);
      assert.deepEqual(Array.from(record.params), [42, 43]);
    });
    it('constructor preserves source getter order before defining any fields', function () {
      const events = [],
        target = Object.create(LogRequest.prototype);
      const source = {};

      for (const [key, value] of [
        ['level', 'info'],
        ['message', 'hello'],
        ['params', [42]],
        ['timestamp', 123]
      ]) {
        Object.defineProperty(source, key, {
          get() {
            assert.equal(Object.keys(target).length, 0);
            events.push(key);

            return value;
          }
        });
      }

      LogRequest.call(target, source);
      assert.deepEqual(events, ['level', 'message', 'params', 'timestamp']);
      assert.equal(target.message, 'hello');
      assert.equal(target.timestamp, 123);
    });
    for (const key of ['level', 'message', 'params', 'timestamp']) {
      it(`a throwing ${key} getter leaves the receiver uninitialized`, function () {
        const target = Object.create(LogRequest.prototype);
        const expected = new Error('source getter');
        const source = { level: 'info' };

        Object.defineProperty(source, key, {
          get() {
            throw expected;
          }
        });
        assert.throws(
          () => LogRequest.call(target, source),
          (e) => e === expected
        );
        assert.deepEqual(Object.keys(target), []);
      });
    }

    it('an invalid timestamp leaves the receiver uninitialized', function () {
      const target = Object.create(LogRequest.prototype);

      assert.throws(
        () => LogRequest.call(target, { message: 'outer', timestamp: Infinity }),
        (e) => e.name === 'RangeError'
      );
      assert.deepEqual(Object.keys(target), []);
    });
    it('constructor getter reentrancy cannot mix record values', function () {
      let inner;
      const outer = new LogRequest({
        level: 'info',
        get message() {
          inner = new LogRequest({ message: 'inner', level: 'warn', params: ['inner'], timestamp: 2 });

          return 'outer';
        },
        params: ['outer'],
        timestamp: 1
      });

      assert.equal(outer.message, 'outer');
      assert.equal(outer.level, LogLevel.INFO);
      assert.equal(outer.timestamp, 1);
      assert.equal(inner.message, 'inner');
      assert.equal(inner.level, LogLevel.WARN);
      assert.equal(inner.timestamp, 2);
      assert.deepEqual(Array.from(outer.params), ['outer']);
      assert.deepEqual(Array.from(inner.params), ['inner']);
    });
    it('proxy receiver reentrancy cannot overwrite another record descriptor', function () {
      const target = Object.create(LogRequest.prototype);
      let inner;
      const keys = [];
      const proxy = new Proxy(target, {
        defineProperty(object, key, descriptor) {
          keys.push(key);
          if (key === 'message')
            inner = new LogRequest({ message: 'inner', level: 'error', params: ['i'], timestamp: 2 });

          return Reflect.defineProperty(object, key, descriptor);
        }
      });

      LogRequest.call(proxy, { message: 'outer', level: 'info', params: ['o'], timestamp: 1 });
      assert.deepEqual(keys, ['message', 'level', 'params', 'timestamp']);
      assert.equal(target.message, 'outer');
      assert.equal(target.level, LogLevel.INFO);
      assert.equal(target.timestamp, 1);
      assert.equal(inner.message, 'inner');
      assert.equal(inner.level, LogLevel.ERROR);
      assert.equal(inner.timestamp, 2);
    });
    it('new LogRequest subclass keeps its prototype and extra fields', function () {
      class ExtraRequest extends LogRequest {
        constructor(data) {
          super(data);
          this.extra = 42;
        }
      }
      const req = new ExtraRequest({ message: 'message', level: 'info' });

      assert.equal(req instanceof ExtraRequest, true);
      assert.equal(req instanceof LogRequest, true);
      assert.equal(req.extra, 42);
      assert.equal(req.message, 'message');
    });
    it('retained records and parameter arrays are never reused between calls', function () {
      const records = [];
      const logger = new Logger({
        handlers: [
          (r) => {
            records.push(r);
          }
        ]
      });

      for (let i = 0; i < 512; i++) logger.info(i);
      assert.equal(new Set(records).size, 512);
      assert.equal(new Set(records.map((r) => r.params)).size, 512);
      records[0].params.push('only first');
      for (let i = 0; i < 512; i++) {
        assert.equal(records[i].message, i);
        assert.equal(records[i].params.length, i === 0 ? 1 : 0);
      }
    });
    it('reentrant formatting keeps each request, timestamp and params isolated', function () {
      const inputs = [],
        outputs = [];
      let logger;

      logger = new Logger({
        filters: [
          (r) => {
            inputs.push(r);

            return true;
          }
        ],
        formatter: (r) => {
          if (r.message === 'outer') logger.info('inner', 'i');

          return r.message + '!';
        },
        handlers: [
          (r) => {
            outputs.push(r);
          }
        ]
      });
      logger.info('outer', 'o');
      assert.deepEqual(
        outputs.map((r) => r.message),
        ['inner!', 'outer!']
      );
      assert.equal(inputs[0].message, 'outer');
      assert.equal(inputs[1].message, 'inner');
      assert.equal(outputs[1].params, inputs[0].params);
      assert.equal(outputs[0].params, inputs[1].params);
      assert.equal(outputs[1].timestamp, inputs[0].timestamp);
      assert.equal(outputs[0].timestamp, inputs[1].timestamp);
      assert.notEqual(outputs[0], inputs[1]);
      assert.notEqual(outputs[1], inputs[0]);
    });
  });
};
