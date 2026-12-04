'use strict';

const assert = require('node:assert/strict');
const { describe, it, beforeEach } = require('node:test');
const levels = ['off', 'all', 'trace', 'debug', 'info', 'warn', 'error', 'fatal'];
const typeError = (error) => error && error.name === 'TypeError';
const rangeError = (error) => error && error.name === 'RangeError';
const plain = (value) => Object.assign({}, value);

module.exports = function additionsContract(label, load) {
  describe(label, function () {
    let api, defaultLogger, Logger, LogLevel, LogRequest;

    beforeEach(() => {
      api = load();
      ({ defaultLogger, Logger, LogLevel, LogRequest } = api);
    });
    it('exports the approved operations without clone or an unnecessary console factory', () => {
      for (const name of ['logLazy', 'consoleHandler', 'createHandler', 'createMemoryHandler'])
        assert.equal(typeof api[name], 'function');
      assert.equal(typeof Logger.prototype.withContext, 'function');
      assert.equal(Logger.prototype.clone, undefined);
      assert.equal(api.createConsoleHandler, undefined);
    });
    it('uses exactly the exported console handler for the default logger', () => {
      assert.equal(typeof api.consoleHandler, 'function');
      assert.equal(defaultLogger.getAllHandlers()[0], api.consoleHandler);
      assert.equal(new Logger({ handlers: [api.consoleHandler] }).info('independent'), true);
      assert.equal(defaultLogger.getAllHandlers().length, 1);
    });

    describe('lazy logging', () => {
      for (const minimum of levels)
        for (const severity of levels) {
          it(`lazy severity matrix: ${minimum}/${severity}`, () => {
            let calls = 0;
            const records = [];
            const logger = new Logger({
              level: minimum,
              handlers: [
                (r) => {
                  records.push(r);
                }
              ]
            });
            const expected =
              minimum !== 'off' && severity !== 'off' && LogLevel.get(severity).value >= LogLevel.get(minimum).value;

            assert.equal(
              logger.logLazy(severity, () => {
                calls++;

                return { message: 'lazy', params: [42] };
              }),
              expected
            );
            assert.equal(calls, expected ? 1 : 0);
            assert.equal(records.length, calls);
            if (expected) {
              assert.equal(records[0].level, LogLevel.get(severity));
              assert.deepEqual(Array.from(records[0].params), [42]);
            }
          });
        }

      for (const severity of [
        undefined,
        null,
        false,
        true,
        'bad',
        'INFO',
        '',
        NaN,
        Infinity,
        {},
        [],
        Symbol('bad'),
        1n
      ]) {
        it(`does not evaluate a factory for invalid severity ${String(severity)}`, () => {
          let count = 0;

          assert.equal(
            new Logger({ handlers: [() => {}] }).logLazy(severity, () => {
              count++;

              return { message: 'bad' };
            }),
            false
          );
          assert.equal(count, 0);
        });
      }

      for (const factory of [undefined, null, 42, {}, [], 'factory']) {
        it(`invalid factory ${String(factory)} is a programming error even when disabled`, () => {
          for (const level of ['off', 'info'])
            assert.throws(() => new Logger({ level }).logLazy('debug', factory), typeError);
        });
      }

      for (const result of [undefined, null, 42, [], 'message', {}, { params: [] }]) {
        it(`rejects invalid factory result ${String(result)}`, () => {
          assert.throws(() => new Logger({ handlers: [() => {}] }).logLazy('info', () => result), typeError);
        });
      }

      for (const params of [null, false, 'params', {}, 3]) {
        it(`rejects non-array params ${String(params)}`, () => {
          assert.throws(
            () => new Logger({ handlers: [() => {}] }).logLazy('info', () => ({ message: 'x', params })),
            typeError
          );
        });
      }

      for (const message of [
        undefined,
        null,
        false,
        0,
        -0,
        NaN,
        '',
        [1, 2],
        { message: 'nested' },
        Symbol('message'),
        1n,
        () => 42
      ]) {
        it(`retains arbitrary message data (${typeof message}, ${String(message)})`, () => {
          let record;
          const logger = new Logger({
            handlers: [
              (r) => {
                record = r;
              }
            ]
          });

          assert.equal(
            logger.logLazy('info', () => ({ message })),
            true
          );
          assert.equal(Object.is(record.message, message), true);
          assert.deepEqual(Array.from(record.params), []);
        });
      }

      it('calls factory once with the logger receiver and no arguments before the normal pipeline', () => {
        const events = [],
          records = [];
        const params = [{ id: 42 }];
        const logger = new Logger({
          filters: [
            (r) => {
              events.push('filter');

              return r.message === 'before';
            }
          ],
          formatter: (r) => {
            events.push('formatter');

            return 'after';
          },
          handlers: [
            (r) => {
              events.push('one');
              records.push(r);
            },
            (r) => {
              events.push('two');
              records.push(r);
            }
          ]
        });

        assert.equal(
          logger.logLazy('warn', function () {
            assert.equal(this, logger);
            assert.equal(arguments.length, 0);
            events.push('factory');

            return { message: 'before', params };
          }),
          true
        );
        assert.deepEqual(events, ['factory', 'filter', 'formatter', 'one', 'two']);
        assert.equal(records[0], records[1]);
        assert.equal(records[0].params, params);
        assert.equal(records[0].message, 'after');
      });
      it('runs a factory before content rejection but not the formatter or handlers', () => {
        let count = 0;
        const logger = new Logger({
          filters: [() => false],
          formatter: () => assert.fail(),
          handlers: [() => assert.fail()]
        });

        assert.equal(
          logger.logLazy('info', () => {
            count++;

            return { message: 'rejected' };
          }),
          false
        );
        assert.equal(count, 1);
      });
      it('skips factory in an entirely empty pipeline', () => {
        assert.equal(
          new Logger().logLazy('info', () => assert.fail('empty')),
          false
        );
      });
      for (const stage of ['filters', 'formatter']) {
        it(`still evaluates factory and ${stage} with no handlers`, () => {
          const events = [];
          const options =
            stage === 'filters'
              ? {
                  filters: [
                    () => {
                      events.push(stage);

                      return true;
                    }
                  ]
                }
              : {
                  formatter: (r) => {
                    events.push(stage);

                    return r.message;
                  }
                };

          assert.equal(
            new Logger(options).logLazy('info', () => {
              events.push('factory');

              return { message: 'x' };
            }),
            false
          );
          assert.deepEqual(events, ['factory', stage]);
        });
      }

      it('propagates a factory exception unchanged', () => {
        const error = new Error('factory');

        assert.throws(
          () =>
            new Logger({ handlers: [() => assert.fail()] }).logLazy('info', () => {
              throw error;
            }),
          (e) => e === error
        );
      });
      it('rejects async factories and observes their rejection', async () => {
        const logger = new Logger({ handlers: [() => assert.fail()] });

        assert.throws(
          () =>
            logger.logLazy('info', async () => {
              throw new Error('async factory');
            }),
          typeError
        );
        assert.throws(
          () =>
            logger.logLazy('info', () => ({
              then(resolve) {
                resolve({ message: 'no' });
              }
            })),
          typeError
        );
        await new Promise((resolve) => setImmediate(resolve));
      });
      it('propagates a throwing then getter unchanged', () => {
        const error = new Error('then getter');

        assert.throws(
          () =>
            new Logger({ handlers: [() => {}] }).logLazy('info', () => ({
              get then() {
                throw error;
              }
            })),
          (e) => e === error
        );
      });
      it('captures config before the factory and exposes updates to a nested call', () => {
        const events = [];
        const logger = new Logger({
          name: 'before',
          context: { id: 1 },
          handlers: [
            (r) => {
              events.push(['old', r.message, r.loggerName]);
            }
          ]
        });

        logger.logLazy('info', function () {
          this.clearHandlers()
            .addHandler((r) => {
              events.push(['new', r.message, r.loggerName]);
            })
            .setName('after')
            .setFormatter((r) => 'changed ' + r.message);
          this.info('nested');

          return { message: 'outer' };
        });
        assert.deepEqual(events, [
          ['new', 'changed nested', 'after'],
          ['old', 'outer', 'before']
        ]);
      });
      it('result getters run once and cannot change the captured outer dispatch', () => {
        let messages = 0,
          parameters = 0;
        const output = [];
        const logger = new Logger({
          handlers: [
            (r) => {
              output.push(r.message);
            }
          ]
        });

        logger.logLazy('info', () => ({
          get message() {
            messages++;
            logger.clearHandlers();

            return 'outer';
          },
          get params() {
            parameters++;

            return [];
          }
        }));
        assert.deepEqual(output, ['outer']);
        assert.equal(messages, 1);
        assert.equal(parameters, 1);
      });
      it('preserves custom instance identity and produces fresh custom numeric levels', () => {
        const records = [],
          custom = LogLevel(350, 'notice');
        const logger = new Logger({
          handlers: [
            (r) => {
              records.push(r);
            }
          ]
        });

        for (const level of [custom, 350, 350]) logger.logLazy(level, () => ({ message: 'x' }));
        assert.equal(records[0].level, custom);
        assert.notEqual(records[1].level, records[2].level);
      });
      for (const style of ['namespace', 'detached namespace', 'package', 'detached package']) {
        it(`supports ${style} lazy facade`, () => {
          const records = [];

          defaultLogger.clearHandlers().addHandler((r) => {
            records.push(r);
          });
          const fn = style.includes('namespace') ? api.default.logLazy : api.logLazy;

          assert.equal(
            fn.call(style.includes('detached') ? null : api, 'info', () => ({ message: style })),
            true
          );
          assert.equal(records[0].message, style);
        });
      }

      it('does not change ordinary function-valued messages', () => {
        let record;
        const message = () => assert.fail('must remain data');

        new Logger({
          handlers: [
            (r) => {
              record = r;
            }
          ]
        }).info(message);
        assert.equal(record.message, message);
      });
      it('takes independent requests and default parameter arrays for separate calls', () => {
        const records = [];
        const logger = new Logger({
          handlers: [
            (r) => {
              records.push(r);
            }
          ]
        });

        for (let i = 0; i < 3; i++) logger.logLazy('info', () => ({ message: i }));
        assert.equal(new Set(records).size, 3);
        assert.equal(new Set(records.map((r) => r.params)).size, 3);
        assert.deepEqual(
          records.map((r) => r.message),
          [0, 1, 2]
        );
      });
    });

    describe('lazy evaluation and eager/lazy parity', () => {
      it('matches explicit eager outcomes across rejected, observer-only and delivered entries', () => {
        const scenarios = [
          { minimum: 'warn', severity: 'debug', filter: true, format: true, handlers: 2, expected: [] },
          { minimum: 'off', severity: 'error', filter: true, format: true, handlers: 2, expected: [] },
          { minimum: 'info', severity: 'info', handlers: 0, expected: [] },
          { minimum: 'info', severity: 'info', filter: false, format: true, handlers: 2, expected: ['filter'] },
          { minimum: 'info', severity: 'info', filter: true, handlers: 0, expected: ['filter'] },
          { minimum: 'info', severity: 'info', format: true, handlers: 0, expected: ['format'] },
          {
            minimum: 'info',
            severity: 'info',
            filter: true,
            format: true,
            handlers: 2,
            expected: ['filter', 'format', 'handler 0', 'handler 1']
          }
        ];

        for (const scenario of scenarios) {
          for (const lazy of [false, true]) {
            const events = [],
              records = [],
              payload = { id: 42 },
              params = [payload];
            let calls = 0;
            const logger = new Logger({ name: 'operation', context: { id: 'OP1' }, level: scenario.minimum });

            if (scenario.filter !== undefined)
              logger.addFilter(function (request) {
                assert.equal(this, logger);
                assert.equal(request.message, 'entry');
                events.push('filter');

                return scenario.filter;
              });
            if (scenario.format)
              logger.setFormatter(function (request) {
                assert.equal(this, logger);
                events.push('format');

                return 'formatted ' + request.message;
              });
            for (let i = 0; i < scenario.handlers; i++)
              logger.addHandler(function (request) {
                assert.equal(this, logger);
                events.push('handler ' + i);
                records.push(request);

                return false; // A registered handler's return value does not veto later handlers.
              });
            const accepted = lazy
              ? logger.logLazy(scenario.severity, () => {
                  calls++;

                  return { message: 'entry', params };
                })
              : logger.log(scenario.severity, 'entry', payload);

            assert.equal(accepted, scenario.expected.includes('handler 0'));
            assert.deepEqual(events, scenario.expected);
            assert.equal(calls, lazy && scenario.expected.length > 0 ? 1 : 0);
            for (const record of records) {
              assert.equal(record.message, 'formatted entry');
              assert.equal(record.level, LogLevel.INFO);
              assert.equal(record.loggerName, 'operation');
              assert.equal(record.context.id, 'OP1');
              assert.equal(record.params[0], payload);
              assert.equal(Number.isFinite(record.timestamp), true);
              if (lazy) assert.equal(record.params, params);
            }

            if (records.length > 1) assert.equal(records[0], records[1]);
          }
        }
      });

      it('validates a non-function factory before observing a candidate severity', () => {
        let reads = 0;
        const severity = Object.create(LogLevel.prototype, {
          value: {
            get() {
              reads++;
              throw new Error('must not read severity');
            }
          }
        });

        for (const level of ['off', 'all']) {
          const logger = new Logger({ level, handlers: [() => assert.fail('must not dispatch')] });

          assert.throws(
            () => logger.logLazy(severity, null),
            (error) => typeError(error) && /factory must be a function/.test(error.message)
          );
        }

        assert.equal(reads, 0);
      });

      it('rejects invalid envelopes before callbacks without disabling a subsequent valid call', () => {
        const events = [];
        const logger = new Logger({
          filters: [
            () => {
              events.push('filter');

              return true;
            }
          ],
          formatter: (request) => {
            events.push('format');

            return request.message;
          },
          handlers: [
            (request) => {
              events.push(request.message);
            }
          ]
        });
        const missingMessage = {
          get params() {
            return assert.fail('invalid envelope must not read params');
          }
        };

        for (const result of [missingMessage, { message: 'invalid', params: null }]) {
          assert.throws(() => logger.logLazy('info', () => result), typeError);
          assert.deepEqual(events, []);
          assert.equal(
            logger.logLazy('info', () => ({ message: 'valid' })),
            true
          );
          assert.deepEqual(events, ['filter', 'format', 'valid']);
          events.length = 0;
        }
      });

      it('requires a plain envelope but permits the same non-plain values as messages', () => {
        class Entry {
          constructor() {
            this.message = 'nested';
          }
        }
        const records = [];
        const logger = new Logger({
          handlers: [
            (request) => {
              records.push(request);
            }
          ]
        });

        for (const value of [new Entry(), Object.assign([], { message: 'nested' }), new Date(0)]) {
          const count = records.length;

          assert.throws(() => logger.logLazy('info', () => value), typeError);
          assert.equal(records.length, count);
          assert.equal(
            logger.logLazy('info', () => ({ message: value })),
            true
          );
          assert.equal(records.length, count + 1);
          assert.equal(records[count].message, value);
        }
      });

      it('does not observe extra envelope metadata getters or allow them to replace bound fields', () => {
        let record;
        const logger = new Logger({
          name: 'bound',
          context: { id: 'OP1' },
          handlers: [
            (r) => {
              record = r;
            }
          ]
        });
        const result = { message: 'entry' };

        for (const key of ['level', 'timestamp', 'loggerName', 'context']) {
          Object.defineProperty(result, key, {
            enumerable: true,
            get() {
              return assert.fail('unexpected ' + key);
            }
          });
        }

        assert.equal(
          logger.logLazy('warn', () => result),
          true
        );
        assert.equal(record.level, LogLevel.WARN);
        assert.equal(record.loggerName, 'bound');
        assert.equal(record.context.id, 'OP1');
        assert.equal(Number.isFinite(record.timestamp), true);
      });

      it('keeps thenable-shaped messages and parameters as opaque data in both entry points', () => {
        let reads = 0;
        const payload = {
          get then() {
            reads++;
            throw new Error('data must not be assimilated');
          }
        };
        const records = [];
        const logger = new Logger({
          handlers: [
            (r) => {
              records.push(r);
            }
          ]
        });

        assert.equal(logger.log('info', payload, payload), true);
        assert.equal(
          logger.logLazy('info', () => ({ message: payload, params: [payload] })),
          true
        );
        for (const record of records) {
          assert.equal(record.message, payload);
          assert.equal(record.params[0], payload);
        }

        assert.equal(reads, 0);
      });

      it('preserves a supplied sparse frozen parameter array without iterating or reading its elements', () => {
        const params = new Array(3);

        Object.defineProperty(params, 1, {
          get() {
            return assert.fail('must not evaluate a parameter');
          }
        });
        Object.defineProperty(params, Symbol.iterator, {
          value() {
            assert.fail('must not iterate params');
          }
        });
        Object.freeze(params);
        let record;
        const logger = new Logger({
          handlers: [
            (r) => {
              record = r;
            }
          ]
        });

        assert.equal(
          logger.logLazy('info', () => ({ message: 'entry', params })),
          true
        );
        assert.equal(record.params, params);
        assert.equal(record.params.length, 3);
        assert.equal(0 in record.params, false);
        assert.equal(2 in record.params, false);
      });

      for (const trap of ['getPrototypeOf', 'getOwnPropertyDescriptor']) {
        it(`propagates an envelope ${trap} failure without running content callbacks`, () => {
          const failure = new Error(trap);
          const result = new Proxy(
            { message: 'entry' },
            {
              [trap]() {
                throw failure;
              }
            }
          );
          const logger = new Logger({
            filters: [() => assert.fail('must not filter')],
            formatter: () => assert.fail('must not format'),
            handlers: [() => assert.fail('must not deliver')]
          });

          assert.throws(
            () => logger.logLazy('info', () => result),
            (error) => error === failure
          );
        });
      }

      it('retains the outer snapshot when envelope materialisation performs nested lazy and eager calls', () => {
        const output = [],
          input = { id: 'OP1' };
        const oldHandler = (r) => {
          output.push(['old', r.message, r.loggerName, r.context.id]);
        };

        const newHandler = (r) => {
          output.push(['new', r.message, r.loggerName, r.context.id]);
        };

        const logger = new Logger({ name: 'outer', context: input, handlers: [oldHandler] });
        let factories = 0;

        assert.equal(
          logger.logLazy('info', function () {
            factories++;
            this.setName('factory')
              .clearHandlers()
              .addHandler(newHandler)
              .setFormatter((r) => 'new ' + r.message);
            this.info('nested eager');

            return {
              get message() {
                logger.setName('getter');
                logger.logLazy('info', function () {
                  factories++;
                  assert.equal(this, logger);

                  return { message: 'nested lazy' };
                });

                return 'outer entry';
              },
              get params() {
                logger.clearHandlers().setLevel('off');

                return [input];
              }
            };
          }),
          true
        );
        assert.deepEqual(output, [
          ['new', 'new nested eager', 'factory', 'OP1'],
          ['new', 'new nested lazy', 'getter', 'OP1'],
          ['old', 'outer entry', 'outer', 'OP1']
        ]);
        assert.equal(factories, 2);
        assert.equal(
          logger.logLazy('info', () => assert.fail('subsequent call is disabled')),
          false
        );
      });

      it('supplies the default logger receiver and no arguments through detached lazy facades', () => {
        const owner = defaultLogger,
          records = [];

        owner.clearHandlers().addHandler((r) => {
          records.push(r);
        });
        for (const invoke of [api.logLazy, api.default.logLazy]) {
          assert.equal(
            invoke('info', function () {
              assert.equal(this, owner);
              assert.equal(arguments.length, 0);

              return { message: 'facade' };
            }),
            true
          );
        }

        assert.equal(records.length, 2);
      });
    });

    describe('context and event metadata', () => {
      it('merges nested scopes without mutating parent metadata', () => {
        const records = [];
        const root = new Logger({
          name: 'orders',
          context: { app: 'shop', component: 'root' },
          handlers: [
            (r) => {
              records.push(r);
            }
          ]
        });
        const child = root.withContext({ component: 'payment', id: 42 });
        const nested = child.withContext({ id: 43 });

        root.info('root');
        child.info('child');
        nested.info('nested');
        assert.deepEqual(
          records.map((r) => plain(r.context)),
          [
            { app: 'shop', component: 'root' },
            { app: 'shop', component: 'payment', id: 42 },
            { app: 'shop', component: 'payment', id: 43 }
          ]
        );
        assert.equal(child instanceof Logger, true);
        assert.notEqual(root, child);
        assert.equal(records[1].loggerName, 'orders');
      });
      it('copies and shallow freezes context once, preserving nested references', () => {
        const records = [],
          nested = { id: 1 },
          context = { nested, tag: 'original' };
        const logger = new Logger({
          context,
          handlers: [
            (r) => {
              records.push(r);
            }
          ]
        });

        context.tag = 'changed';
        logger.info('one');
        logger.info('two');
        nested.id = 2;
        assert.equal(records[0].context, records[1].context);
        assert.notEqual(records[0].context, context);
        assert.equal(Object.isFrozen(records[0].context), true);
        assert.equal(records[0].context.tag, 'original');
        assert.equal(records[0].context.nested, nested);
        assert.equal(records[0].context.nested.id, 2);
        assert.throws(() => {
          records[0].context.tag = 'bad';
        }, typeError);
      });
      it('reads context getters once at binding, not on every log event', () => {
        let count = 0;
        const records = [];
        const logger = new Logger({
          context: {
            get id() {
              count++;

              return count;
            }
          },
          handlers: [
            (r) => {
              records.push(r);
            }
          ]
        });

        logger.info('one');
        logger.info('two');
        assert.equal(count, 1);
        assert.equal(records[1].context.id, 1);
      });
      it('snapshots frozen input accessors rather than trusting Object.isFrozen', () => {
        let count = 0;
        const context = Object.freeze({
            get id() {
              return ++count;
            }
          }),
          records = [];
        const logger = new Logger({
          context,
          handlers: [
            (r) => {
              records.push(r);
            }
          ]
        });

        logger.info('one');
        logger.info('two');
        assert.equal(count, 1);
        assert.equal(records[1].context.id, 1);
      });
      it('safely handles own __proto__, constructor and symbol keys', () => {
        const symbol = Symbol('key'),
          context = JSON.parse('{"__proto__":{"polluted":true},"constructor":"metadata"}');

        context[symbol] = 42;
        let record;

        new Logger({
          handlers: [
            (r) => {
              record = r;
            }
          ]
        })
          .withContext(context)
          .info('safe');
        assert.equal(Object.prototype.hasOwnProperty.call(record.context, '__proto__'), true);
        assert.equal(record.context.__proto__.polluted, true);
        assert.equal(record.context.polluted, undefined);
        assert.equal(record.context[symbol], 42);
        assert.equal(record.context.constructor, 'metadata');
        assert.equal({}.polluted, undefined);
      });
      it('does not merge metadata into the event envelope', () => {
        let r;

        new Logger({
          handlers: [
            (x) => {
              r = x;
            }
          ]
        })
          .withContext({ level: 'metadata', message: 'not the message', timestamp: 0 })
          .warn('real');
        assert.equal(r.level, LogLevel.WARN);
        assert.equal(r.message, 'real');
        assert.equal(r.context.level, 'metadata');
        assert.notEqual(r.timestamp, 0);
      });
      it('copies config independently but shares callback functions', () => {
        const records = [],
          handler = (r) => {
            records.push(r);
          };

        const root = new Logger({ name: 'original', level: 'warn', handlers: [handler] });
        const child = root.withContext({ id: 1 });

        root.setName('changed').setLevel('off').clearHandlers();
        assert.equal(child.getName(), 'original');
        assert.equal(child.getLevel(), LogLevel.WARN);
        assert.equal(child.getAllHandlers()[0], handler);
        assert.equal(child.warn('child'), true);
        assert.equal(records[0].context.id, 1);
        child.clearHandlers();
        assert.equal(root.getAllHandlers().length, 0);
      });
      it('preserves context in copy constructor and callable identity', () => {
        let r;
        const child = new Logger({
          context: { id: 42 },
          handlers: [
            (x) => {
              r = x;
            }
          ]
        }).withContext({ part: 'a' });
        const copy = new Logger(child);

        assert.equal(Logger(child), child);
        copy.info('copy');
        assert.deepEqual(plain(r.context), { id: 42, part: 'a' });
      });
      it('exposes context binding through the explicit default instance', () => {
        const records = [];

        defaultLogger.clearHandlers().addHandler((r) => {
          records.push(r);
        });
        const child = defaultLogger.withContext({ id: 42 });

        child.info('x');
        assert.equal(records[0].context.id, 42);
        assert.notEqual(child, defaultLogger);
      });
      it('captures a name before callbacks can rename the logger', () => {
        let r;
        const logger = new Logger({
          name: 'before',
          filters: [
            () => {
              logger.setName('after');

              return true;
            }
          ],
          handlers: [
            (x) => {
              r = x;
            }
          ]
        });

        logger.info('x');
        assert.equal(r.loggerName, 'before');
        assert.equal(logger.getName(), 'after');
      });
      it('preserves metadata through global formatting and direct record copies', () => {
        let before, after;

        new Logger({
          name: 'name',
          context: { id: 42 },
          filters: [
            (r) => {
              before = r;

              return true;
            }
          ],
          formatter: () => 'formatted',
          handlers: [
            (r) => {
              after = r;
            }
          ]
        }).info('original');
        assert.notEqual(before, after);
        assert.equal(before.context, after.context);
        assert.equal(after.loggerName, 'name');
        assert.equal(new LogRequest(after).context, after.context);
        assert.equal(new LogRequest(after).loggerName, 'name');
      });
      it('keeps ordinary unbound record shape unchanged', () => {
        let r;

        new Logger({
          handlers: [
            (x) => {
              r = x;
            }
          ]
        }).info('x');
        assert.deepEqual(Object.keys(r), ['message', 'level', 'params', 'timestamp']);
        assert.equal(r.context, undefined);
        assert.equal(r.loggerName, undefined);
      });
      it('supports explicitly empty context and empty name', () => {
        let r;

        new Logger({
          name: '',
          context: {},
          handlers: [
            (x) => {
              r = x;
            }
          ]
        }).info('x');
        assert.equal(r.loggerName, '');
        assert.equal(Object.isFrozen(r.context), true);
        assert.equal(Object.keys(r.context).length, 0);
      });
      it('omits nullish metadata and snapshots direct input metadata', () => {
        const none = new LogRequest({ context: null, loggerName: null });

        assert.equal(none.context, undefined);
        assert.equal(none.loggerName, undefined);
        const context = { id: 42 };
        const r = new LogRequest({ context, loggerName: 42 });

        context.id = 43;
        assert.equal(r.context.id, 42);
        assert.equal(r.loggerName, '42');
      });
      for (const context of [null, undefined, 42, 'metadata', [], new Date(), () => ({})]) {
        it(`rejects invalid withContext argument ${String(context)}`, () =>
          assert.throws(() => new Logger().withContext(context), typeError));
        if (context != null)
          it(`rejects invalid configured/direct context ${String(context)}`, () => {
            assert.throws(() => new Logger({ context }), typeError);
            assert.throws(() => new LogRequest({ context }), typeError);
          });
      }

      it('supports null-prototype context and ignores nonenumerable input keys', () => {
        const context = Object.create(null);

        context.id = 42;
        Object.defineProperty(context, 'hidden', { value: 1 });
        let r;

        new Logger({
          handlers: [
            (x) => {
              r = x;
            }
          ]
        })
          .withContext(context)
          .info('x');
        assert.deepEqual(Object.keys(r.context), ['id']);
      });
      it('makes optional metadata fields shallow readonly', () => {
        const r = new LogRequest({ context: { id: 1 }, loggerName: 'a' });

        for (const key of ['context', 'loggerName']) {
          const d = Object.getOwnPropertyDescriptor(r, key);

          assert.equal(d.writable, false);
          assert.equal(d.configurable, false);
          assert.equal(d.enumerable, true);
          assert.throws(() => {
            r[key] = 'bad';
          }, typeError);
        }
      });
    });

    describe('per-handler control', () => {
      for (const minimum of levels)
        for (const severity of levels.filter((x) => x !== 'off')) {
          it(`destination threshold ${minimum}/${severity}`, () => {
            let count = 0;
            const wrapped = api.createHandler(
              () => {
                count++;
              },
              { level: minimum }
            );
            const logger = new Logger({ handlers: [wrapped] });

            assert.equal(logger.log(severity, 'x'), true);
            assert.equal(
              count,
              minimum !== 'off' && LogLevel.get(severity).value >= LogLevel.get(minimum).value ? 1 : 0
            );
          });
        }

      it('absent threshold passes custom negative levels unchanged', () => {
        let record;

        new Logger({
          level: -10,
          handlers: [
            api.createHandler((r) => {
              record = r;
            })
          ]
        }).log(-5, 'x');
        assert.equal(record.level.value, -5);
      });
      it('captures options once, preserves callback receiver and local ordering', () => {
        const events = [];
        let logger;
        const wrapped = api.createHandler(
          function (r) {
            assert.equal(this, logger);
            events.push(r.message);
          },
          {
            level: 'warn',
            filter: function (r) {
              assert.equal(this, logger);
              events.push('filter');

              return true;
            },
            formatter: function (r) {
              assert.equal(this, logger);
              events.push('formatter');

              return 'local';
            }
          }
        );

        logger = new Logger({ handlers: [wrapped] });
        logger.info('skip');
        assert.deepEqual(events, []);
        logger.warn('x');
        assert.deepEqual(events, ['filter', 'formatter', 'local']);
      });
      it('local formatting cannot rewrite the record seen by another destination', () => {
        const records = [];
        const logger = new Logger({
          name: 'checkout',
          context: { id: 42 },
          formatter: (r) => 'global ' + r.message,
          handlers: [
            api.createHandler(
              (r) => {
                records.push(r);
              },
              { formatter: (r) => 'local ' + r.message }
            ),
            (r) => {
              records.push(r);
            }
          ]
        });

        logger.info('original', { id: 1 });
        assert.deepEqual(
          records.map((r) => r.message),
          ['local global original', 'global original']
        );
        assert.notEqual(records[0], records[1]);
        for (const key of ['level', 'params', 'timestamp', 'context', 'loggerName'])
          assert.equal(records[0][key], records[1][key]);
      });
      it('identity formatting reuses the record', () => {
        let input, output;

        new Logger({
          filters: [
            (r) => {
              input = r;

              return true;
            }
          ],
          handlers: [
            api.createHandler(
              (r) => {
                output = r;
              },
              { formatter: (r) => r.message }
            )
          ]
        }).info(NaN);
        assert.equal(input, output);
      });
      it('treats a returned object as a message, not a replacement envelope', () => {
        const message = { message: 'data', params: [1] };
        let r;

        new Logger({
          handlers: [
            api.createHandler(
              (x) => {
                r = x;
              },
              { formatter: () => message }
            )
          ]
        }).info('x', 2);
        assert.equal(r.message, message);
        assert.deepEqual(Array.from(r.params), [2]);
      });
      it('rejects a destination filter without running its formatter or underlying handler', () => {
        const wrapped = api.createHandler(() => assert.fail(), { filter: () => false, formatter: () => assert.fail() });

        assert.equal(new Logger({ handlers: [wrapped] }).info('x'), true);
      });
      it('global rejection prevents destination callbacks', () => {
        const wrapped = api.createHandler(() => assert.fail(), { filter: () => assert.fail() });

        assert.equal(new Logger({ filters: [() => false], handlers: [wrapped] }).info('x'), false);
      });
      it('cannot override the global logger threshold', () => {
        let count = 0;
        const logger = new Logger({
          level: 'error',
          handlers: [
            api.createHandler(
              () => {
                count++;
              },
              { level: 'debug' }
            )
          ]
        });

        assert.equal(logger.debug('x'), false);
        assert.equal(count, 0);
      });
      it("observes an underlying handler result's then getter only once", () => {
        let reads = 0;
        const result = {
          get then() {
            reads++;

            return undefined;
          }
        };

        new Logger({ handlers: [api.createHandler(() => result)] }).info('x');
        assert.equal(reads, 1);
      });
      it('captures external option changes at creation time', () => {
        let count = 0;
        const options = { level: 'error', filter: () => true };
        const handler = api.createHandler(() => {
          count++;
        }, options);

        options.level = 'off';
        options.filter = () => false;
        new Logger({ handlers: [handler] }).error('x');
        assert.equal(count, 1);
      });
      it('supports nested wrappers without losing context or double delivery', () => {
        const records = [];
        const wrapped = api.createHandler(
          api.createHandler(
            (r) => {
              records.push(r);
            },
            { formatter: (r) => r.message + ' inner' }
          ),
          { formatter: (r) => r.message + ' outer' }
        );

        new Logger({ context: { id: 42 }, handlers: [wrapped] }).info('x');
        assert.equal(records.length, 1);
        assert.equal(records[0].message, 'x outer inner');
        assert.equal(records[0].context.id, 42);
      });
      for (const stage of ['filter', 'formatter', 'handler']) {
        it(`propagates local ${stage} exceptions and stops later handlers`, () => {
          const error = new Error(stage),
            throws = () => {
              throw error;
            };

          const options = {};

          if (stage !== 'handler') options[stage] = throws;
          const wrapped = api.createHandler(stage === 'handler' ? throws : () => assert.fail(), options);

          assert.throws(
            () => new Logger({ handlers: [wrapped, () => assert.fail()] }).info('x'),
            (e) => e === error
          );
        });
        it(`rejects async ${stage} callbacks and observes rejections`, async () => {
          const asyncFn = async () => {
            throw new Error(stage);
          };

          const options = {};

          if (stage !== 'handler') options[stage] = asyncFn;
          const wrapped = api.createHandler(stage === 'handler' ? asyncFn : () => assert.fail(), options);

          assert.throws(() => new Logger({ handlers: [wrapped] }).info('x'), typeError);
          await new Promise((r) => setImmediate(r));
        });
      }

      for (const invalid of [42, 'options', [], () => {}, new Date()])
        it(`rejects invalid options ${String(invalid)}`, () =>
          assert.throws(() => api.createHandler(() => {}, invalid), typeError));
      for (const invalid of [undefined, null, 42, 'handler', {}])
        it(`rejects invalid handler ${String(invalid)}`, () =>
          assert.throws(() => api.createHandler(invalid), typeError));
      for (const key of ['level', 'filter', 'formatter'])
        it(`validates ${key} at creation`, () =>
          assert.throws(() => api.createHandler(() => {}, { [key]: 'not valid' }), typeError));
      it('accepts nullish optional callbacks and options', () => {
        const records = [];
        const wrapped = api.createHandler(
          (r) => {
            records.push(r);
          },
          { filter: null, formatter: null }
        );

        new Logger({ handlers: [wrapped, api.createHandler(() => {}, null)] }).info('x');
        assert.equal(records.length, 1);
      });
    });

    describe('composition and defensive boundaries', () => {
      it('composes scoped lazy logging, local formatting, thresholds and bounded history', () => {
        const formatted = api.createMemoryHandler({ capacity: 2 }),
          raw = api.createMemoryHandler({ capacity: 2 });
        const root = new Logger({
          name: 'import',
          level: 'info',
          handlers: [
            api.createHandler(formatted, { level: 'warn', formatter: (r) => '[' + r.context.id + '] ' + r.message }),
            raw
          ]
        });
        const scope = root.withContext({ id: 'JOB-42' });
        let calls = 0;

        for (const severity of ['debug', 'info', 'warn', 'error']) {
          scope.logLazy(severity, () => {
            calls++;

            return { message: severity, params: [42] };
          });
        }

        assert.equal(calls, 3);
        assert.deepEqual(
          Array.from(formatted.getRecords(), (r) => r.message),
          ['[JOB-42] warn', '[JOB-42] error']
        );
        assert.deepEqual(
          Array.from(raw.getRecords(), (r) => r.message),
          ['warn', 'error']
        );
        for (let i = 0; i < 2; i++) {
          const a = formatted.getRecords()[i],
            b = raw.getRecords()[i];

          assert.notEqual(a, b);
          assert.equal(a.context, b.context);
          assert.equal(a.params, b.params);
          assert.equal(a.timestamp, b.timestamp);
          assert.equal(a.loggerName, 'import');
        }
      });
      it('destination callbacks can reenter without changing the outer dispatch', () => {
        const events = [];
        let logger;
        const first = api.createHandler(function (r) {
          events.push('first ' + r.message);
          this.clearHandlers().addHandler((r) => {
            events.push('new ' + r.message);
          });
          this.info('nested');
        });

        logger = new Logger({
          handlers: [
            first,
            (r) => {
              events.push('last ' + r.message);
            }
          ]
        });
        logger.info('outer');
        assert.deepEqual(events, ['first outer', 'new nested', 'last outer']);
      });
      it('context getter reentrancy does not contaminate the copied configuration', () => {
        const records = [];
        const parent = new Logger({
          name: 'original',
          handlers: [
            (r) => {
              records.push(r);
            }
          ]
        });
        const child = parent.withContext({
          get id() {
            parent.setName('changed').clearHandlers();

            return 42;
          }
        });

        child.info('child');
        assert.equal(child.getName(), 'original');
        assert.equal(records[0].loggerName, 'original');
        assert.equal(records[0].context.id, 42);
        assert.equal(parent.getAllHandlers().length, 0);
      });
      it('lazy logging is a separate entry point, not an invocation of a subclass log override', () => {
        const records = [];

        class Custom extends Logger {
          log() {
            throw new Error('custom log');
          }
        }
        const logger = new Custom({
          handlers: [
            (r) => {
              records.push(r);
            }
          ]
        });

        assert.throws(() => logger.info('ordinary'), /custom log/);
        assert.equal(
          logger.logLazy('info', () => ({ message: 'lazy' })),
          true
        );
        assert.equal(records[0].message, 'lazy');
      });
      it('withContext returns a base Logger rather than pretending to clone subclass state', () => {
        class CustomLogger extends Logger {
          extra() {
            return 42;
          }
        }
        const custom = new CustomLogger({ context: { id: 1 } });
        const bound = custom.withContext({ part: 'a' });

        assert.equal(bound instanceof Logger, true);
        assert.equal(bound instanceof CustomLogger, false);
        assert.equal(bound.extra, undefined);
      });
      it('explicit undefined context values override inherited metadata', () => {
        let record;

        new Logger({
          context: { id: 1, other: 2 },
          handlers: [
            (r) => {
              record = r;
            }
          ]
        })
          .withContext({ id: undefined })
          .info('x');
        assert.equal(Object.prototype.hasOwnProperty.call(record.context, 'id'), true);
        assert.equal(record.context.id, undefined);
        assert.equal(record.context.other, 2);
      });
      it('context operations preserve symbol metadata across copies and formatting', () => {
        const key = Symbol('trace');
        let record;
        const parent = new Logger({
          context: { [key]: 42 },
          formatter: () => 'formatted',
          handlers: [
            (r) => {
              record = r;
            }
          ]
        });

        new Logger(parent.withContext({ id: 1 })).info('x');
        assert.equal(record.context[key], 42);
        assert.equal(Object.getOwnPropertySymbols(record.context).length, 1);
      });
      it('context errors propagate without modifying parent configuration', () => {
        const parent = new Logger({ level: 'warn' }),
          error = new Error('context');

        assert.throws(
          () =>
            parent.withContext({
              get id() {
                throw error;
              }
            }),
          (e) => e === error
        );
        assert.equal(parent.getLevel(), LogLevel.WARN);
      });
      for (const key of ['loggerName', 'context']) {
        it(`a throwing direct ${key} getter leaves the request receiver uninitialized`, () => {
          const target = Object.create(LogRequest.prototype),
            error = new Error(key),
            source = { message: 'x', level: 'info', timestamp: 1 };

          Object.defineProperty(source, key, {
            get() {
              throw error;
            }
          });
          assert.throws(
            () => LogRequest.call(target, source),
            (e) => e === error
          );
          assert.equal(Object.keys(target).length, 0);
        });
      }

      it('reentrant metadata conversion cannot mix fields between records', () => {
        let inner;
        const outer = new LogRequest({
          message: 'outer',
          timestamp: 1,
          loggerName: {
            toString() {
              inner = new LogRequest({ message: 'inner', timestamp: 2, context: { id: 2 }, loggerName: 'inner' });

              return 'outer';
            }
          },
          context: { id: 1 }
        });

        assert.equal(outer.loggerName, 'outer');
        assert.equal(outer.context.id, 1);
        assert.equal(inner.loggerName, 'inner');
        assert.equal(inner.context.id, 2);
      });
      it('proxy receiver reentrancy preserves optional metadata descriptors', () => {
        let inner;
        const target = Object.create(LogRequest.prototype);
        const proxy = new Proxy(target, {
          defineProperty(o, k, d) {
            if (k === 'loggerName') inner = new LogRequest({ loggerName: 'inner', context: { id: 2 } });

            return Reflect.defineProperty(o, k, d);
          }
        });

        LogRequest.call(proxy, { loggerName: 'outer', context: { id: 1 } });
        assert.equal(proxy.loggerName, 'outer');
        assert.equal(proxy.context.id, 1);
        assert.equal(inner.context.id, 2);
      });
      for (const key of ['message', 'params']) {
        it(`propagates a lazy result ${key} getter failure without delivery`, () => {
          const error = new Error(key),
            result = { message: 'x' };

          Object.defineProperty(result, key, {
            get() {
              throw error;
            }
          });
          assert.throws(
            () => new Logger({ handlers: [() => assert.fail()] }).logLazy('info', () => result),
            (e) => e === error
          );
        });
      }

      it('lazy result fields cannot replace severity, timestamp or bound context', () => {
        let record;
        const logger = new Logger({
          context: { id: 1 },
          handlers: [
            (r) => {
              record = r;
            }
          ]
        });

        logger.logLazy('warn', () => ({
          message: 'x',
          level: 'off',
          timestamp: 0,
          context: { id: 2 },
          loggerName: 'fake'
        }));
        assert.equal(record.level, LogLevel.WARN);
        assert.notEqual(record.timestamp, 0);
        assert.equal(record.context.id, 1);
        assert.equal(record.loggerName, undefined);
      });
      it('lazy result can be a null-prototype object with a nonenumerable own message', () => {
        const result = Object.create(null);

        Object.defineProperty(result, 'message', { value: 'x' });
        let record;

        new Logger({
          handlers: [
            (r) => {
              record = r;
            }
          ]
        }).logLazy('info', () => result);
        assert.equal(record.message, 'x');
      });
      it('an inherited lazy message property is not an explicit result envelope', () => {
        assert.throws(
          () => new Logger({ handlers: [() => assert.fail()] }).logLazy('info', () => Object.create({ message: 'x' })),
          typeError
        );
      });
      it('factory result is ignored entirely when the severity is rejected', () => {
        const result = new Proxy(
          {},
          {
            get() {
              assert.fail('must not inspect result');
            }
          }
        );
        let calls = 0;
        const logger = new Logger({ level: 'warn', handlers: [() => assert.fail()] });

        assert.equal(
          logger.logLazy('debug', () => {
            calls++;

            return result;
          }),
          false
        );
        assert.equal(calls, 0);
      });
      it('captured filters and formatting survive factory reconfiguration', () => {
        const events = [];
        const logger = new Logger({
          filters: [
            () => {
              events.push('old filter');

              return true;
            }
          ],
          formatter: (r) => 'old ' + r.message,
          handlers: [
            (r) => {
              events.push(r.message);
            }
          ]
        });

        assert.equal(
          logger.logLazy('info', function () {
            this.clearFilters()
              .addFilter(() => false)
              .setFormatter(() => assert.fail())
              .setLevel('off');

            return { message: 'outer' };
          }),
          true
        );
        assert.deepEqual(events, ['old filter', 'old outer']);
        assert.equal(logger.info('later'), false);
      });
      it('numeric-string handler thresholds compare numerically', () => {
        const records = [];
        const logger = new Logger({
          handlers: [
            api.createHandler(
              (r) => {
                records.push(r);
              },
              { level: '500' }
            )
          ]
        });

        logger.log('90', 'low');
        logger.log('1000', 'high');
        assert.deepEqual(
          records.map((r) => r.message),
          ['high']
        );
      });
      it('wrapper configuration getters are evaluated once at construction', () => {
        const reads = { level: 0, filter: 0, formatter: 0 };
        let count = 0;
        const options = {
          get level() {
            reads.level++;

            return 'info';
          },
          get filter() {
            reads.filter++;

            return () => true;
          },
          get formatter() {
            reads.formatter++;

            return (r) => r.message;
          }
        };
        const wrapped = api.createHandler(() => {
            count++;
          }, options),
          logger = new Logger({ handlers: [wrapped] });

        logger.info('a');
        logger.info('b');
        assert.deepEqual(reads, { level: 1, filter: 1, formatter: 1 });
        assert.equal(count, 2);
      });
      it('underlying non-thenable handler return values never reject dispatch', () => {
        for (const result of [false, 0, null, undefined, 'ignored', {}]) {
          let called = false;
          const logger = new Logger({
            handlers: [
              api.createHandler(() => result),
              () => {
                called = true;
              }
            ]
          });

          assert.equal(logger.info('x'), true);
          assert.equal(called, true);
        }
      });
      it('local formatting distinguishes positive and negative zero', () => {
        let r;

        new Logger({
          handlers: [
            api.createHandler(
              (x) => {
                r = x;
              },
              { formatter: () => -0 }
            )
          ]
        }).info(0);
        assert.equal(Object.is(r.message, -0), true);
      });
      it('handler wrappers accept null-prototype options', () => {
        const options = Object.assign(Object.create(null), { level: 'warn' });
        let count = 0;
        const logger = new Logger({
          handlers: [
            api.createHandler(() => {
              count++;
            }, options)
          ]
        });

        logger.info('x');
        logger.warn('x');
        assert.equal(count, 1);
      });
      it('buffer capacity getters are read once', () => {
        let count = 0;
        const history = api.createMemoryHandler({
          get capacity() {
            count++;

            return 2;
          }
        });
        const logger = new Logger({ handlers: [history] });

        for (let i = 0; i < 5; i++) logger.info(i);
        assert.equal(count, 1);
        assert.equal(history.getRecords().length, 2);
      });
      it('duplicate history registrations retain duplicate references', () => {
        const history = api.createMemoryHandler({ capacity: 3 });

        new Logger({ handlers: [history, history] }).info('x');
        const records = history.getRecords();

        assert.equal(records.length, 2);
        assert.equal(records[0], records[1]);
      });
      it('global filtering prevents history retention', () => {
        const history = api.createMemoryHandler({ capacity: 2 });

        assert.equal(new Logger({ filters: [() => false], handlers: [history] }).info('rejected'), false);
        assert.equal(history.getRecords().length, 0);
      });
    });

    describe('memory registration lifecycle', () => {
      it('shares callback state across logger copies but not their registrations', () => {
        const memory = api.createMemoryHandler({ capacity: 3 });
        const parent = new Logger({ handlers: [memory] });
        const copy = new Logger(parent);
        const scoped = parent.withContext({ operation: 'import' });

        parent.info('parent');
        copy.info('copy');
        const retained = memory.getRecords();

        parent.removeHandler(memory);
        assert.equal(parent.info('not retained'), false);
        scoped.info('scoped');
        assert.deepEqual(
          Array.from(memory.getRecords(), (entry) => entry.message),
          ['parent', 'copy', 'scoped']
        );
        assert.equal(memory.getRecords()[2].context.operation, 'import');
        copy.clearHandlers();
        memory.clear();
        assert.equal(copy.info('also not retained'), false);
        assert.equal(scoped.info('later'), true);
        assert.equal(memory.getRecords()[0].message, 'later');
        assert.deepEqual(
          Array.from(retained, (entry) => entry.message),
          ['parent', 'copy']
        );
        assert.equal(scoped.getAllHandlers()[0], memory);
      });

      it('stores nested events in actual handler order after a mid-dispatch clear', () => {
        const memory = api.createMemoryHandler({ capacity: 2 });
        const seen = [];
        const logger = new Logger({
          handlers: [
            function (request) {
              seen.push(request);
              if (request.message === 'outer') {
                memory.clear();
                this.info('inner');
              }
            },
            memory
          ]
        });

        logger.info('before');
        const before = memory.getRecords();

        logger.info('outer');
        assert.deepEqual(
          seen.map((entry) => entry.message),
          ['before', 'outer', 'inner']
        );
        assert.equal(before[0], seen[0]);
        assert.equal(before.length, 1);
        const after = memory.getRecords();

        assert.equal(after.length, 2);
        assert.equal(after[0], seen[2]);
        assert.equal(after[1], seen[1]);
      });

      it('clear after insertion affects current history without cancelling later events', () => {
        const memory = api.createMemoryHandler({ capacity: 2 });
        let saved;
        const logger = new Logger({
          handlers: [
            memory,
            function (request) {
              if (request.message === 'clear') {
                saved = memory.getRecords();
                memory.clear();
              }
            }
          ]
        });

        assert.equal(logger.info('clear'), true);
        assert.equal(saved[0].message, 'clear');
        assert.equal(memory.getRecords().length, 0);
        assert.equal(logger.info('later'), true);
        assert.equal(memory.getRecords()[0].message, 'later');
        assert.equal(saved.length, 1);
        assert.equal(logger.getAllHandlers()[0], memory);
      });
    });

    describe('bounded memory handler', () => {
      it('is directly usable as a handler with snapshot and clear operations', () => {
        const history = api.createMemoryHandler({ capacity: 3 });

        assert.equal(typeof history, 'function');
        assert.equal(typeof history.getRecords, 'function');
        assert.equal(typeof history.clear, 'function');
        const logger = new Logger({ handlers: [history] });

        for (let i = 0; i < 5; i++) logger.info(i);
        assert.deepEqual(
          Array.from(history.getRecords(), (r) => r.message),
          [2, 3, 4]
        );
        history.clear();
        assert.equal(history.getRecords().length, 0);
      });
      for (const capacity of [1, 2, 3, 7, 31]) {
        it(`matches a bounded array oracle through wraparound and clear (capacity ${capacity})`, () => {
          const history = api.createMemoryHandler({ capacity }),
            oracle = [];
          const logger = new Logger({ handlers: [history] });

          for (let i = 0; i < 300; i++) {
            if (i % 53 === 52) {
              history.clear();
              oracle.length = 0;
            } else {
              logger.info(i);
              oracle.push(i);
              if (oracle.length > capacity) oracle.shift();
            }

            assert.deepEqual(
              Array.from(history.getRecords(), (r) => r.message),
              oracle
            );
          }
        });
      }

      it('defaults to retaining 100 records', () => {
        const history = api.createMemoryHandler(),
          logger = new Logger({ handlers: [history] });

        for (let i = 0; i < 110; i++) logger.info(i);
        assert.equal(history.getRecords().length, 100);
        assert.equal(history.getRecords()[0].message, 10);
      });
      it('returns independent arrays but preserves record and nested-payload references', () => {
        const history = api.createMemoryHandler({ capacity: 2 }),
          payload = { id: 1 };

        new Logger({ handlers: [history] }).info(payload);
        const a = history.getRecords(),
          b = history.getRecords();

        assert.notEqual(a, b);
        assert.equal(a[0], b[0]);
        payload.id = 2;
        assert.equal(b[0].message.id, 2);
        a.pop();
        assert.equal(history.getRecords().length, 1);
      });
      it('clear does not mutate previous snapshots and does not unregister the handler', () => {
        const history = api.createMemoryHandler({ capacity: 2 }),
          logger = new Logger({ handlers: [history] });

        logger.info('old');
        const before = history.getRecords();

        history.clear();
        history.clear();
        logger.info('new');
        assert.equal(before[0].message, 'old');
        assert.equal(history.getRecords()[0].message, 'new');
        assert.equal(logger.getAllHandlers()[0], history);
      });
      it('keeps insertion order, not timestamp order', () => {
        const history = api.createMemoryHandler({ capacity: 3 });

        for (const timestamp of [30, 10, 20]) history(new LogRequest({ message: timestamp, timestamp }));
        assert.deepEqual(
          Array.from(history.getRecords(), (r) => r.timestamp),
          [30, 10, 20]
        );
      });
      it('can be shared by independent loggers and nested scopes', () => {
        const history = api.createMemoryHandler({ capacity: 5 });
        const logger = new Logger({ handlers: [history] });

        logger.info('root');
        logger.withContext({ id: 1 }).info('context');
        assert.equal(history.getRecords().length, 2);
        assert.equal(history.getRecords()[1].context.id, 1);
      });
      it('snapshots capacity at creation and grows storage on demand', () => {
        const options = { capacity: 2 },
          history = api.createMemoryHandler(options);

        options.capacity = 10;
        const logger = new Logger({ handlers: [history] });

        for (let i = 0; i < 4; i++) logger.info(i);
        assert.equal(history.getRecords().length, 2);
        const huge = api.createMemoryHandler({ capacity: 4294967295 });

        huge({ message: 'single' });
        assert.equal(huge.getRecords().length, 1);
      });
      for (const capacity of [0, -1, 1.5, NaN, Infinity, 4294967296, Number.MAX_SAFE_INTEGER])
        it(`rejects out-of-range capacity ${capacity}`, () =>
          assert.throws(() => api.createMemoryHandler({ capacity }), rangeError));
      for (const capacity of [null, '3', true, {}, 1n])
        it(`rejects nonnumeric capacity ${String(capacity)}`, () =>
          assert.throws(() => api.createMemoryHandler({ capacity }), typeError));
      for (const options of [3, [], 'buffer', () => {}])
        it(`rejects invalid memory options ${String(options)}`, () =>
          assert.throws(() => api.createMemoryHandler(options), typeError));
      it('supports an undefined capacity and nullish options as defaults', () => {
        for (const options of [{ capacity: undefined }, null])
          assert.equal(api.createMemoryHandler(options).getRecords().length, 0);
      });
      it('supports destructured getRecords and clear without receiver dependence', () => {
        const history = api.createMemoryHandler({ capacity: 1 });
        const { getRecords, clear } = history;

        history({ message: 1 });
        assert.equal(getRecords().length, 1);
        clear();
        assert.equal(getRecords().length, 0);
      });
    });
  });
};
