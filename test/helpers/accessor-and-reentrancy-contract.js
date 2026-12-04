'use strict';

const assert = require('node:assert/strict');
const vm = require('node:vm');
const { describe, it, beforeEach } = require('node:test');

// Public-behaviour regressions and optimisation safety checks. No timing assertions.
module.exports = function finalReviewContract(label, load) {
  describe(label, () => {
    let api, environment;

    beforeEach(() => {
      ({ api, environment } = load());
    });

    for (const kind of ['Filter', 'Handler']) {
      const key = kind.toLowerCase() + 's';
      const getter = 'getAll' + kind + 's';

      it(`${key} shortened by an entry getter fail during construction`, () => {
        let calls = 0;
        const callback = () => {
          calls++;

          return true;
        };

        const entries = [callback, callback];

        Object.defineProperty(entries, 0, {
          get() {
            entries.length = 1;

            return callback;
          }
        });
        assert.throws(() => new api.Logger({ [key]: entries }), { name: 'TypeError' });
        assert.equal(calls, 0);
      });

      it(`${key} appended by an entry getter are outside the captured collection`, () => {
        const events = [];
        const first = () => {
          events.push('first');

          return true;
        };

        const late = () => {
          events.push('late');

          return true;
        };

        const entries = [first];

        Object.defineProperty(entries, 0, {
          get() {
            entries.push(late);

            return first;
          }
        });
        const logger = new api.Logger({ [key]: entries });

        assert.deepEqual(Array.from(logger[getter]()), [first]);
        if (kind === 'Filter') logger.addHandler(() => {});
        assert.equal(logger.info('accepted'), true);
        assert.deepEqual(events, ['first']);
      });

      it(`proxy ${key} use one length read for allocation and validation`, () => {
        let lengthReads = 0;
        const first = () => true;
        const second = () => true;
        const entries = new Proxy([first, second], {
          get(target, property, receiver) {
            if (property === 'length') return ++lengthReads === 1 ? 2 : 1;

            return Reflect.get(target, property, receiver);
          }
        });
        const logger = new api.Logger({ [key]: entries });

        assert.deepEqual(Array.from(logger[getter]()), [first, second]);
        assert.equal(lengthReads, 1);
        if (kind === 'Filter') logger.addHandler(() => {});
        assert.equal(logger.info('accepted'), true);
      });

      it(`invalid proxy ${key} lengths fail before reading entries`, () => {
        const invalidLengths = [undefined, null, true, '2', NaN, Infinity, -1, 1.5, 4294967296, 1n, Symbol('length')];

        for (const length of invalidLengths) {
          let entryReads = 0;
          const entries = new Proxy([() => true], {
            get(target, property, receiver) {
              if (property === 'length') return length;
              if (property === '0') entryReads++;

              return Reflect.get(target, property, receiver);
            }
          });

          assert.throws(() => new api.Logger({ [key]: entries }), { name: 'TypeError' });
          assert.equal(entryReads, 0);
        }
      });

      it(`${key} entry accessors are read once in order without invoking callbacks`, () => {
        const reads = [];
        const events = [];
        const first = () => {
          events.push('first');

          return true;
        };

        const original = () => assert.fail('replaced entry must not be registered');
        const replacement = () => {
          events.push('replacement');

          return true;
        };

        let second = original;
        const entries = [first, original];

        Object.defineProperties(entries, {
          0: {
            get() {
              reads.push(0);
              second = replacement;

              return first;
            }
          },
          1: {
            get() {
              reads.push(1);

              return second;
            }
          }
        });
        const logger = new api.Logger({ [key]: entries });

        assert.deepEqual(reads, [0, 1]);
        assert.deepEqual(events, []);
        assert.deepEqual(Array.from(logger[getter]()), [first, replacement]);
        entries.length = 0;
        if (kind === 'Filter') logger.addHandler(() => {});
        assert.equal(logger.info('accepted'), true);
        assert.deepEqual(events, ['first', 'replacement']);
      });

      it(`${key} entry errors propagate and prevent later option evaluation`, () => {
        const error = new Error('entry getter');
        const entries = [() => true, () => true];

        Object.defineProperty(entries, 1, {
          get() {
            throw error;
          }
        });
        const options = {
          [key]: entries,
          get context() {
            return assert.fail('construction must stop at the callback error');
          }
        };

        assert.throws(
          () => new api.Logger(options),
          (thrown) => thrown === error
        );
      });

      it(`nested construction from a ${key} entry keeps configuration independent`, () => {
        let nested;
        const events = [];
        const callback = () => {
          events.push('outer');

          return true;
        };

        const entries = [callback];

        Object.defineProperty(entries, 0, {
          get() {
            nested = new api.Logger({
              handlers: [
                () => {
                  events.push('nested');
                }
              ]
            });

            return callback;
          }
        });
        const logger = new api.Logger({ [key]: entries });

        if (kind === 'Filter') logger.addHandler(() => {});
        assert.equal(logger.info('accepted'), true);
        assert.equal(nested.info('accepted'), true);
        assert.deepEqual(events, ['outer', 'nested']);
        assert.deepEqual(Array.from(logger[getter]()), [callback]);
      });
    }

    it('a genuine Date with an own display tag is a valid timestamp', () => {
      const date = new Date(1234);

      Object.defineProperty(date, Symbol.toStringTag, { value: 'RecordedDate' });
      assert.equal(new api.LogRequest({ timestamp: date }).timestamp, 1234);
    });
    it('tagged Date timestamps are accepted across realms', () => {
      const date = vm.runInNewContext(`
        Object.defineProperty(new Date(5678), Symbol.toStringTag, { value: 'ForeignDate' })
      `);

      assert.equal(new api.LogRequest({ timestamp: date }).timestamp, 5678);
    });
    it('Date subclasses with an inherited display tag preserve their time value', () => {
      class AuditDate extends Date {}
      Object.defineProperty(AuditDate.prototype, Symbol.toStringTag, { value: 'AuditDate' });
      assert.equal(new api.LogRequest({ timestamp: new AuditDate(9012) }).timestamp, 9012);
    });
    it('timestamp validation does not let a display-tag getter mutate the date', () => {
      const date = new Date(42);
      let reads = 0;

      Object.defineProperty(date, Symbol.toStringTag, {
        get() {
          reads++;
          date.setTime(99);

          return 'Date';
        }
      });
      assert.equal(new api.LogRequest({ timestamp: date }).timestamp, 42);
      assert.equal(reads, 0);
      assert.equal(Date.prototype.getTime.call(date), 42);
    });
    it('a throwing display-tag getter is not consulted for a genuine Date', () => {
      const date = new Date(100);

      Object.defineProperty(date, Symbol.toStringTag, {
        get() {
          throw Error('display hook must not run');
        }
      });
      assert.equal(new api.LogRequest({ timestamp: date }).timestamp, 100);
    });
    it('invalid tagged Dates fail with RangeError before fields are installed', () => {
      const date = new Date(NaN);

      Object.defineProperty(date, Symbol.toStringTag, { value: 'AuditDate' });
      const receiver = Object.create(api.LogRequest.prototype);

      assert.throws(
        () => api.LogRequest.call(receiver, { message: 'not installed', timestamp: date }),
        (error) => error.name === 'RangeError'
      );
      assert.deepEqual(Reflect.ownKeys(receiver), []);
    });
    it('Date-looking objects and proxies are not genuine Date timestamps', () => {
      const revoked = Proxy.revocable(new Date(1), {});

      revoked.revoke();
      const unsupported = [
        { [Symbol.toStringTag]: 'Date', getTime: () => 1 },
        Object.create(Date.prototype),
        new Proxy(new Date(1), {}),
        revoked.proxy
      ];

      for (const value of unsupported) {
        assert.throws(
          () => new api.LogRequest({ timestamp: value }),
          (error) => error.name === 'TypeError'
        );
      }
    });
    it('Date extraction ignores overridden instance conversion methods', () => {
      const date = new Date(2468);

      for (const key of ['getTime', 'valueOf', 'toString', Symbol.toPrimitive]) {
        Object.defineProperty(date, key, {
          get() {
            throw Error('instance conversion must not run');
          }
        });
      }

      assert.equal(new api.LogRequest({ timestamp: date }).timestamp, 2468);
    });
    it('finite numeric timestamps are not date-clipped or rounded', () => {
      for (const value of [-0, 0, -1.25, Number.MIN_VALUE, 8640000000000001, -Number.MAX_VALUE, Number.MAX_VALUE]) {
        assert.equal(Object.is(new api.LogRequest({ timestamp: value }).timestamp, value), true);
      }
    });
    it('external frozen contexts are captured per construction while owned snapshots are reused', () => {
      const nested = { id: 1 };
      let reads = 0;
      const external = Object.freeze({
        nested,
        get sequence() {
          return ++reads;
        }
      });
      const first = new api.LogRequest({ context: external, timestamp: 0 });
      const second = new api.LogRequest({ context: external, timestamp: 0 });
      const copy = new api.LogRequest(first);

      assert.equal(reads, 2);
      assert.equal(first.context.sequence, 1);
      assert.equal(second.context.sequence, 2);
      assert.notEqual(first.context, second.context);
      assert.equal(copy.context, first.context);
      assert.notEqual(copy, first);
      nested.id = 2;
      assert.equal(copy.context.nested, nested);
      assert.equal(second.context.nested.id, 2);
      assert.equal(Object.isFrozen(first.context), true);
    });
    it('enumerable context display tags are metadata copied once as readonly data', () => {
      let reads = 0;
      const context = {
        get [Symbol.toStringTag]() {
          reads++;

          return 'TraceContext';
        }
      };
      const request = new api.LogRequest({ context, timestamp: 0 });
      const copy = new api.LogRequest(request);

      assert.equal(reads, 1);
      assert.equal(copy.context, request.context);
      assert.deepEqual(Object.getOwnPropertyDescriptor(copy.context, Symbol.toStringTag), {
        value: 'TraceContext',
        enumerable: true,
        configurable: false,
        writable: false
      });
    });
    it('direct destination replacements preserve null time and arbitrary parameter references', () => {
      const params = { nested: { id: 1 } };
      const symbol = Symbol('trace');
      const original = new api.LogRequest({
        level: api.LogLevel.WARN,
        message: 'original',
        params,
        timestamp: null,
        loggerName: 'direct',
        context: { [symbol]: 42 }
      });
      const records = [];
      const destination = api.createHandler(
        (request) => {
          records.push(request);
        },
        { formatter: (request) => 'formatted ' + request.message }
      );

      destination(original);
      destination(original);
      assert.equal(original.message, 'original');
      assert.notEqual(records[0], records[1]);
      for (const request of records) {
        assert.notEqual(request, original);
        assert.equal(request.message, 'formatted original');
        assert.equal(request.level, original.level);
        assert.equal(request.timestamp, null);
        assert.equal(request.params, params);
        assert.equal(request.loggerName, original.loggerName);
        assert.equal(request.context, original.context);
        assert.equal(request.context[symbol], 42);
        for (const key of Object.keys(original)) {
          const descriptor = Object.getOwnPropertyDescriptor(request, key);

          assert.equal(descriptor.enumerable, true);
          assert.equal(descriptor.writable, false);
          assert.equal(descriptor.configurable, false);
        }
      }

      params.nested.id = 2;
      assert.equal(records[0].params.nested.id, 2);
    });

    for (const key of ['name', 'level', 'formatter']) {
      it(`reads the configured ${key} accessor once and uses that value`, () => {
        let reads = 0,
          record;
        const first = key === 'name' ? 'first' : key === 'level' ? 'warn' : () => 'first';
        const second = key === 'name' ? 'second' : key === 'level' ? 'error' : () => 'second';
        const options = {
          handlers: [
            (r) => {
              record = r;
            }
          ],
          get [key]() {
            return ++reads === 1 ? first : second;
          }
        };
        const logger = new api.Logger(options);

        assert.equal(reads, 1);
        assert.equal(logger.warn('message'), true);
        if (key === 'name') assert.equal(record.loggerName, 'first');
        if (key === 'level') assert.equal(logger.getLevel(), api.LogLevel.WARN);
        if (key === 'formatter') assert.equal(record.message, 'first');
      });
    }

    it('reads each plain logger option once in deterministic order', () => {
      const reads = [];
      const options = {};
      const values = { filters: [], handlers: [], context: {}, name: 'orders', level: 'info', formatter: null };

      for (const key of Object.keys(values))
        Object.defineProperty(options, key, {
          get() {
            reads.push(key);

            return values[key];
          }
        });
      new api.Logger(options);
      assert.deepEqual(reads, Object.keys(values));
    });
    for (const key of ['name', 'level', 'formatter']) {
      it(`does not trigger a second throwing ${key} read`, () => {
        let calls = 0;
        const value = key === 'name' ? 'orders' : key === 'level' ? 'info' : (r) => r.message;
        const options = {
          get [key]() {
            if (++calls > 1) throw Error('second read');

            return value;
          }
        };

        assert.doesNotThrow(() => new api.Logger(options));
        assert.equal(calls, 1);
      });
    }

    for (const configurable of [false, true]) {
      it(`initializing an existing receiver makes writable fields readonly (configurable=${configurable})`, () => {
        const target = Object.create(api.LogRequest.prototype);
        const data = {
          message: 'new',
          level: api.LogLevel.WARN,
          params: [],
          timestamp: 42,
          loggerName: 'orders',
          context: { id: 1 }
        };

        for (const key of Object.keys(data))
          Object.defineProperty(target, key, { value: 'old', writable: true, enumerable: true, configurable });
        api.LogRequest.call(target, data);
        for (const key of Object.keys(data)) {
          const descriptor = Object.getOwnPropertyDescriptor(target, key);

          assert.equal(descriptor.writable, false, key);
          assert.equal(descriptor.configurable, false, key);
          assert.equal(descriptor.enumerable, true, key);
        }

        assert.equal(target.message, 'new');
        assert.equal(target.context.id, 1);
        assert(Object.isExtensible(target));
      });
    }

    it('cannot overwrite an already immutable receiver with a different message', () => {
      const target = new api.LogRequest({ message: 'old', timestamp: 42 });

      assert.throws(
        () => api.LogRequest.call(target, { message: 'new', timestamp: 42 }),
        (e) => e.name === 'TypeError'
      );
      assert.equal(target.message, 'old');
    });
    describe('console and destination adapters', () => {
      it('fallback uses the original console receiver after method lookup replaces the global', () => {
        const old = environment.console;
        const calls = [];
        let selectedReads = 0;
        let fallbackReads = 0;
        const target = {
          get warn() {
            selectedReads++;
            environment.console = { log: () => assert.fail('replacement console used') };

            return undefined;
          },
          get log() {
            fallbackReads++;

            return function (...args) {
              assert.equal(this, target);
              calls.push(args);
            };
          }
        };
        const message = { text: 'retry' };
        const parameter = { attempt: 2 };

        try {
          environment.console = target;
          const logger = new api.Logger({ handlers: [api.consoleHandler] });

          assert.equal(logger.warn(message, parameter, undefined), true);
        } finally {
          environment.console = old;
        }

        assert.equal(selectedReads, 1);
        assert.equal(fallbackReads, 1);
        assert.deepEqual(calls, [[message, parameter, undefined]]);
        assert.equal(calls[0][0], message);
        assert.equal(calls[0][1], parameter);
      });

      for (const method of ['warn', 'log']) {
        it(`a ${method} console accessor error stops output and later handlers unchanged`, () => {
          const old = environment.console;
          const error = new Error(method + ' accessor');
          const target = { log: () => assert.fail('output after lookup failure') };

          Object.defineProperty(target, method, {
            get() {
              throw error;
            }
          });
          try {
            environment.console = target;
            const logger = new api.Logger({
              handlers: [api.consoleHandler, () => assert.fail('dispatch continued after lookup failure')]
            });

            assert.throws(
              () => logger.warn('entry'),
              (thrown) => thrown === error
            );
          } finally {
            environment.console = old;
          }
        });
      }

      it('unavailable console output does not inspect lazy parameters or coerce the message', () => {
        const old = environment.console;
        const fail = () => assert.fail('payload inspected without an output function');
        const params = new Proxy([], { get: fail });
        const message = { toString: fail };

        try {
          environment.console = { warn: null, log: 1 };
          const logger = new api.Logger({ handlers: [api.consoleHandler] });

          assert.equal(
            logger.logLazy('warn', () => ({ message, params })),
            true
          );
        } finally {
          environment.console = old;
        }
      });

      it('parameter getter errors occur before output and stop later handlers', () => {
        const old = environment.console;
        const error = new Error('parameter read');
        let reads = 0;
        const params = [];

        Object.defineProperty(params, 0, {
          get() {
            reads++;
            throw error;
          }
        });
        try {
          environment.console = { info: () => assert.fail('partial output') };
          const logger = new api.Logger({
            handlers: [api.consoleHandler, () => assert.fail('later handler ran')]
          });

          assert.throws(
            () => logger.logLazy('info', () => ({ message: 'entry', params })),
            (thrown) => thrown === error
          );
        } finally {
          environment.console = old;
        }

        assert.equal(reads, 1);
      });

      it('console return values remain opaque while later handlers still run', () => {
        const old = environment.console;
        const result = {
          get then() {
            return assert.fail('console return value inspected');
          }
        };
        let outputs = 0;
        let later = 0;

        try {
          environment.console = {
            info() {
              outputs++;

              return result;
            }
          };
          const logger = new api.Logger({
            handlers: [api.consoleHandler, () => later++]
          });

          assert.equal(logger.info('entry'), true);
        } finally {
          environment.console = old;
        }

        assert.equal(outputs, 1);
        assert.equal(later, 1);
      });

      it('one wrapper can serve multiple loggers without capturing an earlier receiver or context', () => {
        const events = [];
        const records = [];
        let expectedOwner;
        const wrapped = api.createHandler(
          function (request) {
            assert.equal(this, expectedOwner);
            events.push(['handler', this.getName()]);
            records.push(request);
          },
          {
            filter: function (request) {
              assert.equal(this, expectedOwner);
              events.push(['filter', this.getName()]);
              assert.equal(request.loggerName, this.getName());

              return true;
            },
            formatter: function (request) {
              assert.equal(this, expectedOwner);
              events.push(['formatter', this.getName()]);

              return request.context.id + ':' + request.message;
            }
          }
        );
        const first = new api.Logger({ name: 'first', context: { id: 1 }, handlers: [wrapped] });
        const second = new api.Logger({ name: 'second', context: { id: 2 }, handlers: [wrapped] });
        const parameter = {};

        expectedOwner = first;
        assert.equal(first.info('a', parameter), true);
        expectedOwner = second;
        assert.equal(second.warn('b', parameter), true);
        expectedOwner = first;
        assert.equal(first.info('c', parameter), true);
        assert.deepEqual(events, [
          ['filter', 'first'],
          ['formatter', 'first'],
          ['handler', 'first'],
          ['filter', 'second'],
          ['formatter', 'second'],
          ['handler', 'second'],
          ['filter', 'first'],
          ['formatter', 'first'],
          ['handler', 'first']
        ]);
        assert.deepEqual(
          records.map((r) => r.message),
          ['1:a', '2:b', '1:c']
        );
        assert.deepEqual(
          records.map((r) => r.loggerName),
          ['first', 'second', 'first']
        );
        assert.equal(records[0].context, records[2].context);
        assert.notEqual(records[0].context, records[1].context);
        for (const record of records) assert.equal(record.params[0], parameter);
        assert.equal(records[0].level, api.LogLevel.INFO);
        assert.equal(records[1].level, api.LogLevel.WARN);
      });

      it('local severity or filter rejection never stops the remaining destinations', () => {
        for (const severityRejected of [true, false]) {
          const events = [];
          const wrapped = api.createHandler(() => assert.fail('rejected destination delivered'), {
            level: severityRejected ? 'error' : 'info',
            filter: () => {
              events.push('filter');

              return false;
            },
            formatter: () => assert.fail('rejected destination formatted')
          });
          const logger = new api.Logger({
            handlers: [() => events.push('before'), wrapped, () => events.push('after')]
          });

          assert.equal(logger.info('entry'), true);
          assert.deepEqual(events, severityRejected ? ['before', 'after'] : ['before', 'filter', 'after']);
        }
      });

      it('local filters use documented JavaScript truthiness, not strict boolean equality', () => {
        for (const [result, accepted] of [
          [undefined, false],
          [null, false],
          [false, false],
          [0, false],
          ['', false],
          [NaN, false],
          [1, true],
          ['yes', true],
          [{}, true],
          [[], true]
        ]) {
          const events = [];
          const wrapped = api.createHandler(() => events.push('handler'), {
            filter: () => result,
            formatter: (request) => {
              events.push('formatter');

              return request.message;
            }
          });

          assert.equal(new api.Logger({ handlers: [wrapped] }).info('entry'), true);
          assert.deepEqual(events, accepted ? ['formatter', 'handler'] : []);
        }
      });

      it('falsy local formatter results are messages and do not remove or alter other destinations', () => {
        for (const message of [undefined, null, false, 0, '']) {
          const records = [];
          const logger = new api.Logger({
            name: 'shared',
            context: { operation: 'formatting' },
            handlers: [
              api.createHandler((request) => records.push(request), { formatter: () => message }),
              (request) => records.push(request)
            ]
          });

          assert.equal(logger.warn('original', { id: 1 }), true);
          assert.equal(records.length, 2);
          assert.equal(records[0].message, message);
          assert.equal(records[1].message, 'original');
          assert.notEqual(records[0], records[1]);
          for (const key of ['level', 'params', 'timestamp', 'loggerName', 'context']) {
            assert.equal(records[0][key], records[1][key]);
          }
        }
      });

      it('invalid early configuration stops before later option accessors', () => {
        let reads = 0;
        const fail = () => {
          reads++;
          assert.fail('read options after an earlier validation failure');
        };

        assert.throws(
          () =>
            api.createHandler(null, {
              get level() {
                return fail();
              }
            }),
          { name: 'TypeError' }
        );
        assert.throws(
          () =>
            api.createHandler(() => {}, {
              level: 'invalid',
              get filter() {
                return fail();
              }
            }),
          { name: 'TypeError' }
        );
        assert.throws(
          () =>
            api.createHandler(() => {}, {
              filter: 1,
              get formatter() {
                return fail();
              }
            }),
          { name: 'TypeError' }
        );
        assert.equal(reads, 0);
        const events = [];
        const wrapper = api.createHandler(() => events.push('handler'), {
          get level() {
            events.push('level');

            return 'info';
          },
          get filter() {
            events.push('filter option');

            return () => true;
          },
          get formatter() {
            events.push('formatter option');

            return (request) => request.message;
          }
        });

        assert.deepEqual(events, ['level', 'filter option', 'formatter option']);
        assert.equal(new api.Logger({ handlers: [wrapper] }).info('entry'), true);
        assert.deepEqual(events, ['level', 'filter option', 'formatter option', 'handler']);
      });
    });

    it('a console method accessor is evaluated once per event', () => {
      const old = environment.console;
      let reads = 0,
        observed;
      const target = {
        get warn() {
          if (++reads !== 1) return undefined;

          return function (...args) {
            observed = [this, ...args];
          };
        }
      };

      environment.console = target;
      try {
        api.consoleHandler(new api.LogRequest({ level: 'warn', message: 'warning', params: [42] }));
      } finally {
        environment.console = old;
      }

      assert.equal(reads, 1);
      assert.deepEqual(observed, [target, 'warning', 42]);
    });
    it('a reentrant console replacement does not change the selected method receiver', () => {
      const old = environment.console,
        replacement = {};
      let receiver;
      const target = {
        get info() {
          environment.console = replacement;

          return function () {
            receiver = this;
          };
        }
      };

      environment.console = target;
      try {
        api.consoleHandler(new api.LogRequest({ level: 'info', message: 'entry', params: [] }));
      } finally {
        environment.console = old;
      }

      assert.equal(receiver, target);
    });
    it('fallback console.log access is not repeated for an unknown custom name', () => {
      const old = environment.console;
      let reads = 0;

      environment.console = {
        get log() {
          reads++;

          return undefined;
        }
      };
      try {
        api.consoleHandler(new api.LogRequest({ level: api.LogLevel(350, 'notice'), message: 'entry', params: [] }));
      } finally {
        environment.console = old;
      }

      assert.equal(reads, 1);
    });
    for (const location of ['filter', 'formatter', 'handler', 'factory', 'wrapped-handler']) {
      it(`observes the original then method once from a ${location} result`, async () => {
        let reads = 0,
          calls = 0,
          receiver;
        const result = {
          get then() {
            reads++;

            return function (resolve) {
              calls++;
              receiver = this;
              resolve();
            };
          }
        };
        const logger = new api.Logger({ handlers: [() => {}] });

        if (location === 'filter') logger.addFilter(() => result);
        if (location === 'formatter') logger.setFormatter(() => result);
        if (location === 'handler') logger.addHandler(() => result);
        if (location === 'wrapped-handler') logger.addHandler(api.createHandler(() => result));
        assert.throws(
          () => (location === 'factory' ? logger.logLazy('info', () => result) : logger.info('entry')),
          (e) => e.name === 'TypeError'
        );
        await new Promise((resolve) => setImmediate(resolve));
        assert.equal(reads, 1);
        assert.equal(calls, 1);
        assert.equal(receiver, result);
      });
    }

    for (const location of [
      'filter',
      'formatter',
      'handler',
      'factory',
      'wrapped-filter',
      'wrapped-formatter',
      'wrapped-handler'
    ]) {
      it(`rejected ${location} results do not observe fulfillment payloads or continue dispatch`, async () => {
        let calls = 0,
          nestedReads = 0,
          nestedCalls = 0,
          laterCalls = 0,
          receiver;
        const nested = {
          get then() {
            nestedReads++;

            return (resolve) => {
              nestedCalls++;
              resolve('unused');
            };
          }
        };
        const result = {
          then(resolve) {
            calls++;
            receiver = this;
            resolve(nested);
          }
        };
        const callback = () => result;
        const later = () => {
          laterCalls++;
        };

        const logger = new api.Logger({ handlers: [later] });

        if (location === 'filter') logger.addFilter(callback);
        if (location === 'formatter') logger.setFormatter(callback);
        if (location === 'handler') logger.clearHandlers().addHandler(callback).addHandler(later);
        if (location.startsWith('wrapped-')) {
          const stage = location.slice('wrapped-'.length);
          const handler = stage === 'handler' ? callback : later;
          const options = stage === 'handler' ? {} : { [stage]: callback };

          logger.clearHandlers().addHandler(api.createHandler(handler, options)).addHandler(later);
        }

        assert.throws(() => (location === 'factory' ? logger.logLazy('info', callback) : logger.info('entry')), {
          name: 'TypeError'
        });
        assert.equal(calls, 0, 'thenable observation must not run synchronously');
        assert.equal(laterCalls, 0);
        await new Promise((resolve) => setImmediate(resolve));
        assert.equal(calls, 1);
        assert.equal(receiver, result);
        assert.equal(nestedReads, 0, 'unused fulfillment values must not be inspected');
        assert.equal(nestedCalls, 0);
        assert.equal(laterCalls, 0);
      });
    }

    for (const kind of ['object', 'function']) {
      it(`self-resolving ${kind} results are observed once without re-reading then`, async () => {
        let reads = 0,
          calls = 0,
          receiver;
        const result = kind === 'function' ? () => assert.fail('function body is data') : {};

        Object.defineProperty(result, 'then', {
          get() {
            reads++;

            return function (resolve) {
              calls++;
              receiver = this;
              // Stop a defective observer deterministically: never let a test
              // spin an unlimited microtask loop in the shared test process.
              resolve(calls < 3 ? result : undefined);
            };
          }
        });
        const logger = new api.Logger({ handlers: [() => result] });

        assert.throws(() => logger.info('entry'), { name: 'TypeError' });
        assert.equal(reads, 1);
        assert.equal(calls, 0);
        await new Promise((resolve) => setImmediate(resolve));
        assert.equal(calls, 1);
        assert.equal(reads, 1);
        assert.equal(receiver, result);
      });
    }

    it('the same returned thenable is observed once per rejected logging call', async () => {
      let reads = 0,
        calls = 0;
      const result = {
        get then() {
          reads++;

          return (resolve) => {
            calls++;
            resolve(42);
          };
        }
      };
      const logger = new api.Logger({ handlers: [() => result] });

      assert.throws(() => logger.info('one'), { name: 'TypeError' });
      assert.throws(() => logger.info('two'), { name: 'TypeError' });
      assert.equal(calls, 0);
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(reads, 2);
      assert.equal(calls, 2);
    });

    for (const first of ['resolve', 'reject']) {
      it(`${first}-first thenables ignore repeated settlement and post-settlement errors`, async () => {
        let calls = 0,
          reads = 0;
        const payload = {
          get then() {
            reads++;
            throw new Error('unused payload must not be inspected');
          }
        };
        const result = {
          then(resolve, reject) {
            calls++;
            const settle = { resolve, reject };

            settle[first](payload);
            resolve(payload);
            reject(payload);
            throw new Error('after settlement');
          }
        };
        const logger = new api.Logger({ handlers: [() => result] });

        assert.throws(() => logger.info('entry'), { name: 'TypeError' });
        await new Promise((resolve) => setImmediate(resolve));
        assert.equal(calls, 1);
        assert.equal(reads, 0);
      });
    }

    it('delayed native rejection is observed after the synchronous logging error', async () => {
      const result = new Promise((resolve, reject) => {
        setImmediate(() => reject(new Error('delayed unsupported callback')));
      });
      const logger = new api.Logger({ handlers: [() => result] });

      assert.throws(() => logger.info('entry'), { name: 'TypeError' });
      await new Promise((resolve) => setImmediate(resolve));
      await new Promise((resolve) => setImmediate(resolve));
    });

    for (const stage of ['formatter', 'handler']) {
      it(`a ${stage} result then getter error propagates unchanged and stops dispatch`, () => {
        const error = new Error('getter failed');
        let laterCalls = 0;
        const later = () => {
          laterCalls++;
        };

        const result = {
          get then() {
            throw error;
          }
        };
        const logger = new api.Logger({ handlers: [later] });

        if (stage === 'formatter') logger.setFormatter(() => result);
        else
          logger
            .clearHandlers()
            .addHandler(() => result)
            .addHandler(later);
        assert.throws(
          () => logger.info('entry'),
          (thrown) => thrown === error
        );
        assert.equal(laterCalls, 0);
      });
    }

    it('callback-result accessors can reenter without replacing the outer dispatch snapshot', () => {
      const seen = [];
      const logger = new api.Logger({
        name: 'outer',
        formatter: (request) => 'old:' + request.message,
        handlers: [(request) => seen.push([request.loggerName, request.message])]
      });
      const result = {
        get then() {
          logger
            .clearFilters()
            .clearHandlers()
            .setName('inner')
            .setFormatter((request) => 'new:' + request.message)
            .addHandler((request) => seen.push([request.loggerName, request.message]));
          logger.info('nested');

          return undefined;
        }
      };

      logger.addFilter(() => result);
      assert.equal(logger.info('entry'), true);
      assert.deepEqual(seen, [
        ['inner', 'new:nested'],
        ['outer', 'old:entry']
      ]);
    });

    it('a non-callable then value is read once and is not invoked', () => {
      let reads = 0;
      const value = {
        get then() {
          reads++;

          return 42;
        }
      };
      const logger = new api.Logger({ handlers: [() => value] });

      assert.equal(logger.info('message'), true);
      assert.equal(reads, 1);
    });
    it('an ignored rejected native promise does not produce an unhandled rejection', async () => {
      const logger = new api.Logger({ handlers: [() => Promise.reject(Error('unsupported async'))] });

      assert.throws(
        () => logger.info('entry'),
        (e) => e.name === 'TypeError'
      );
      await new Promise((resolve) => setImmediate(resolve));
    });
    it('thenable observation invokes the captured function even if its .call property is overridden', async () => {
      let calls = 0;

      function then(resolve) {
        calls++;
        resolve();
      }

      then.call = () => {
        throw Error('must use the actual function');
      };

      const logger = new api.Logger({ handlers: [() => ({ then })] });

      assert.throws(
        () => logger.info('entry'),
        (e) => e.name === 'TypeError'
      );
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(calls, 1);
    });
    it('a then method that throws is observed without an additional unhandled rejection', async () => {
      let calls = 0;
      const logger = new api.Logger({
        handlers: [
          () => ({
            then() {
              calls++;
              throw Error('observation error');
            }
          })
        ]
      });

      assert.throws(
        () => logger.info('entry'),
        (e) => e.name === 'TypeError'
      );
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(calls, 1);
    });
    it('invalid input does not partially lock an existing receiver', () => {
      const target = Object.create(api.LogRequest.prototype);

      target.message = 'original';
      assert.throws(
        () => api.LogRequest.call(target, { message: 'new', timestamp: Infinity }),
        (e) => e.name === 'RangeError'
      );
      assert.equal(target.message, 'original');
      assert.equal(Object.getOwnPropertyDescriptor(target, 'message').writable, true);
    });
    it('a selected console function error propagates unchanged and stops later handlers', () => {
      const error = new Error('console output failed'),
        old = environment.console;

      environment.console = {
        error() {
          throw error;
        }
      };
      try {
        const logger = new api.Logger({ handlers: [api.consoleHandler, () => assert.fail('must stop dispatch')] });

        assert.throws(
          () => logger.error('entry'),
          (e) => e === error
        );
      } finally {
        environment.console = old;
      }
    });
    it('an OFF wrapper does not inspect the request or invoke any callbacks', () => {
      const fail = () => assert.fail('disabled destination evaluated a callback');
      const wrapper = api.createHandler(fail, { level: 'off', filter: fail, formatter: fail });

      assert.equal(wrapper(new Proxy({}, { get: fail })), undefined);
    });
    for (const result of [false, 0, 'ignored', null, undefined, {}]) {
      it(`an unconfigured wrapper discards a synchronous ${String(result)} return`, () => {
        const wrapped = api.createHandler(() => result);

        assert.equal(wrapped(new api.LogRequest({ level: 'info', params: [] })), undefined);
      });
    }

    for (const capacity of [1, 2, 3, 8, 31, 256]) {
      it(`history snapshots match an array oracle at every wrap position, capacity ${capacity}`, () => {
        const history = api.createMemoryHandler({ capacity }),
          oracle = [];

        for (let i = 0; i < capacity * 3 + 5; i++) {
          const record = new api.LogRequest({ message: i, level: 'info', params: [], timestamp: i });

          history(record);
          oracle.push(record);
          if (oracle.length > capacity) oracle.shift();
          const snapshot = history.getRecords();

          assert.deepEqual(Array.from(snapshot), oracle);
          snapshot.reverse();
          assert.deepEqual(Array.from(history.getRecords()), oracle);
        }

        const previous = history.getRecords();

        history.clear();
        assert.equal(history.getRecords().length, 0);
        assert.equal(previous.length, capacity);
      });
    }

    for (const input of [
      '300',
      ' 300 ',
      '3e2',
      '+300.00',
      '\u00a0300\u00a0',
      '350',
      '3.5e2',
      '-350',
      '1e309',
      '0x12',
      '',
      'INFO',
      ' info '
    ]) {
      it(`preserves level resolution and enabled/log agreement for ${JSON.stringify(input)}`, () => {
        const logger = new api.Logger({ level: -1000, handlers: [() => {}] });

        assert.equal(logger.log(input, 'entry'), logger.isLevelEnabled(input));
        const builtin = api.LogLevel.get(input);

        if (Number(input) === 300) assert.equal(builtin, api.LogLevel.INFO);
        else assert.equal(builtin, undefined);
      });
    }
  });
};
