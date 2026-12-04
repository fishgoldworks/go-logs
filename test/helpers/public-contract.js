'use strict';

const assert = require('node:assert/strict');
const { describe, it, beforeEach } = require('node:test');

const methodNames = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'];
const levelNames = ['off', 'all', ...methodNames];
const invalidLevels = [
  undefined,
  null,
  false,
  true,
  '',
  ' ',
  'erorr',
  'INFO',
  '0x100',
  'Infinity',
  'NaN',
  NaN,
  Infinity,
  -Infinity,
  {},
  [],
  () => {},
  Symbol('level'),
  1n
];

// The same black-box contract is used for source and both browser deliverables.
module.exports = function publicContract(label, load) {
  describe(label, function () {
    let api, defaultLogger, Logger, LogLevel, LogRequest;

    beforeEach(function () {
      api = load();
      ({ defaultLogger, Logger, LogLevel, LogRequest } = api);
    });

    it('exports the complete public API', function () {
      assert.deepEqual(
        Object.keys(api).sort(),
        [
          'Logger',
          'defaultLogger',
          'LogLevel',
          'LogRequest',
          'isLevelEnabled',
          'log',
          'logLazy',
          'consoleHandler',
          'createHandler',
          'createMemoryHandler',
          'createOutputHandler',
          'createAsyncDelivery',
          ...methodNames
        ].sort()
      );
      assert.equal(Object.prototype.hasOwnProperty.call(Logger, 'Level'), false);
      assert.deepEqual(Object.keys(Logger), []);
      assert.equal(Logger.getDefault, undefined);
      for (const name of Object.keys(Logger.prototype)) assert.equal(Logger[name], undefined, name);
      assert.equal(typeof LogRequest, 'function');
    });

    for (const name of ['log', ...methodNames]) {
      for (const style of ['namespace', 'destructured', 'arbitrary receiver', 'default namespace detached']) {
        it(`${name}: ${style} forwards message, level, params and boolean`, function () {
          const records = [];

          defaultLogger.clearHandlers().addHandler((req) => {
            records.push(req);
          });
          const message = { text: 'hello' };
          const params = [undefined, null, false, 0, { id: 1 }];
          const args = name === 'log' ? [LogLevel.WARN, message, ...params] : [message, ...params];
          let result;

          if (style === 'namespace') result = api[name](...args);
          else if (style === 'arbitrary receiver') result = api[name].apply({}, args);
          else {
            const fn = style === 'default namespace detached' ? api.default[name] : api[name];

            result = fn(...args);
          }

          assert.equal(result, true);
          assert.equal(records.length, 1);
          assert.equal(records[0].message, message);
          assert.deepEqual(Array.from(records[0].params), params);
          assert.equal(records[0].level, name === 'log' ? LogLevel.WARN : LogLevel[name.toUpperCase()]);
        });
      }
    }

    it('explicit configuration methods target the singleton', function () {
      const owner = defaultLogger;
      const filter = () => true;
      const handler = () => {};

      const formatter = (req) => req.message;

      assert.equal(owner.setName('named'), owner);
      assert.equal(owner.getName(), 'named');
      assert.equal(owner.setLevel('warn'), owner);
      assert.equal(owner.getLevel(), LogLevel.WARN);
      assert.equal(owner.clearFilters(), owner);
      assert.equal(owner.addFilter(filter), owner);
      assert.deepEqual(Array.from(owner.getAllFilters()), [filter]);
      assert.equal(owner.removeFilter(filter), owner);
      assert.equal(owner.getAllFilters().length, 0);
      assert.equal(owner.clearHandlers(), owner);
      assert.equal(owner.addHandler(handler), owner);
      assert.deepEqual(Array.from(owner.getAllHandlers()), [handler]);
      assert.equal(owner.removeHandler(handler), owner);
      assert.equal(owner.getAllHandlers().length, 0);
      assert.equal(owner.setFormatter(formatter), owner);
      assert.equal(owner.getFormatter(), formatter);
      assert.equal(owner.setFormatter(null), owner);
      assert.equal(owner.getFormatter(), null);
    });

    for (const thresholdName of levelNames) {
      for (const messageName of levelNames) {
        it(`level matrix: threshold ${thresholdName}, message ${messageName}`, function () {
          const threshold = LogLevel[thresholdName.toUpperCase()];
          const messageLevel = LogLevel[messageName.toUpperCase()];
          let count = 0;
          const logger = new Logger({
            level: threshold,
            handlers: [
              () => {
                count++;
              }
            ]
          });
          const expected = threshold.value !== 0 && messageLevel.value !== 0 && messageLevel.value >= threshold.value;

          assert.equal(logger.log(messageLevel, 'message'), expected);
          assert.equal(logger.isLevelEnabled(messageLevel), expected);
          assert.equal(count, expected ? 1 : 0);
        });
      }
    }

    for (const name of levelNames) {
      it(`level ${name} resolves consistently from every supported representation`, function () {
        const level = LogLevel[name.toUpperCase()];

        for (const input of [level, level.value, level.name, String(level.value)]) {
          assert.equal(LogLevel.get(input), level);
          assert.equal(new Logger({ level: input }).getLevel(), level);
        }
      });
    }

    for (let i = 0; i < invalidLevels.length; i++) {
      it(`invalid level case ${i}: lookup/navigation fail normally, configuration throws`, function () {
        const invalid = invalidLevels[i];

        assert.equal(LogLevel.get(invalid), undefined);
        assert.equal(LogLevel.above(invalid), undefined);
        assert.equal(LogLevel.below(invalid), undefined);
        const logger = new Logger({ handlers: [() => assert.fail('must not dispatch')] });

        assert.equal(logger.log(invalid, 'ignored'), false);
        assert.equal(logger.isLevelEnabled(invalid), false);
        assert.throws(() => logger.setLevel(invalid), { name: 'TypeError' });
        assert.equal(logger.getLevel(), LogLevel.ALL);
      });
    }

    // navigation must reject malformed LogLevel members just as admission does.
    function assertInvalidMember(value) {
      const input = Object.create(LogLevel.prototype);

      input.value = value;
      const logger = new Logger({ level: 'info', handlers: [() => assert.fail('invalid severity dispatched')] });

      assert.equal(LogLevel.get(input), undefined);
      assert.equal(LogLevel.above(input), undefined);
      assert.equal(LogLevel.below(input), undefined);
      assert.equal(logger.isLevelEnabled(input), false);
      assert.equal(logger.log(input, 'ignored'), false);
      assert.equal(
        logger.logLazy(input, () => assert.fail('invalid severity evaluated its factory')),
        false
      );
      assert.throws(() => logger.setLevel(input), { name: 'TypeError' });
      assert.equal(logger.getLevel(), LogLevel.INFO);
    }

    it('numeric strings inside malformed LogLevel instances are not numeric members', function () {
      for (const value of ['350', '0', '1e2']) assertInvalidMember(value);
    });

    it('non-finite LogLevel members are rejected by navigation and admission', function () {
      for (const value of [NaN, Infinity, -Infinity]) assertInvalidMember(value);
    });

    it('nullish and boolean LogLevel members are not coerced into severities', function () {
      for (const value of [undefined, null, false, true]) assertInvalidMember(value);
    });

    it('bigint and symbol LogLevel members are rejected without comparison errors', function () {
      for (const value of [350n, Symbol('invalid severity')]) assertInvalidMember(value);
    });

    it('navigation never coerces an object stored in a malformed LogLevel member', function () {
      const value = {
        get [Symbol.toPrimitive]() {
          return assert.fail('must not inspect numeric coercion hooks');
        }
      };

      assertInvalidMember(value);
    });

    it('errors from LogLevel value accessors still propagate unchanged', function () {
      const error = new Error('application accessor');
      const input = Object.create(LogLevel.prototype, {
        value: {
          get() {
            throw error;
          }
        }
      });
      const logger = new Logger();

      for (const read of [
        () => LogLevel.above(input),
        () => LogLevel.below(input),
        () => logger.isLevelEnabled(input),
        () => logger.log(input, 'ignored'),
        () => logger.logLazy(input, () => assert.fail('must not evaluate factory')),
        () => logger.setLevel(input)
      ])
        assert.throws(read, (thrown) => thrown === error);
    });

    it('navigation reads a valid LogLevel member once and preserves inherited valid values', function () {
      let reads = 0;
      const input = Object.create(LogLevel.prototype, {
        value: {
          get() {
            reads++;

            return 350;
          }
        }
      });

      assert.equal(LogLevel.above(input), LogLevel.WARN);
      assert.equal(reads, 1);
      reads = 0;
      assert.equal(LogLevel.below(input), LogLevel.INFO);
      assert.equal(reads, 1);
      const custom = LogLevel(350, 'notice');

      for (const value of [custom, Object.create(custom)]) {
        assert.equal(LogLevel.above(value), LogLevel.WARN);
        assert.equal(LogLevel.below(value), LogLevel.INFO);
        assert.equal(new Logger({ level: value }).getLevel(), value);
      }
    });

    function changingLevel(first, later) {
      let reads = 0;

      return {
        level: Object.create(LogLevel.prototype, {
          value: {
            get() {
              return ++reads === 1 ? first : later;
            }
          }
        }),
        get reads() {
          return reads;
        }
      };
    }

    for (const method of ['isLevelEnabled', 'log', 'logLazy']) {
      for (const first of [NaN, Infinity, -Infinity]) {
        it(method + ' rejects the first non-finite severity without rereading it: ' + first, function () {
          const input = changingLevel(first, 350);
          const logger = new Logger({ handlers: [() => assert.fail('invalid severity dispatched')] });
          const payload =
            method === 'logLazy' ? () => assert.fail('invalid severity evaluated its factory') : 'ignored';

          assert.equal(logger[method](input.level, payload), false);
          assert.equal(input.reads, 1);
        });
      }

      for (const later of [NaN, 350]) {
        it(method + ' uses one valid severity capture even when its next value is ' + later, function () {
          const input = changingLevel(350, later);
          let factories = 0;
          const records = [];
          const logger = new Logger({
            name: 'captured',
            context: { id: 7 },
            formatter: (request) => 'global ' + request.message,
            handlers: [
              api.createHandler(
                (request) => {
                  records.push(request);
                },
                {
                  formatter: (request) => 'local ' + request.message
                }
              )
            ]
          });
          const payload =
            method === 'logLazy'
              ? () => {
                  factories++;

                  return { message: 'entry', params: [42] };
                }
              : 'entry';

          assert.equal(logger[method](input.level, payload, 42), true);
          assert.equal(input.reads, 1);
          assert.equal(factories, method === 'logLazy' ? 1 : 0);
          assert.equal(records.length, method === 'isLevelEnabled' ? 0 : 1);
          if (records.length) {
            assert.equal(records[0].level, input.level);
            assert.equal(records[0].message, 'local global entry');
            assert.deepEqual(Array.from(records[0].params), [42]);
            assert.equal(records[0].loggerName, 'captured');
            assert.equal(records[0].context.id, 7);
          }
        });
      }
    }

    it('configuration and direct records reject the first non-finite severity value', function () {
      for (const create of [
        (level) => new Logger({ level }),
        (level) => new Logger().setLevel(level),
        (level) => new LogRequest({ level }),
        (level) => api.createHandler(() => {}, { level })
      ]) {
        const input = changingLevel(NaN, 350);

        assert.throws(() => create(input.level), { name: 'TypeError' });
        assert.equal(input.reads, 1);
      }
    });

    it('configuration and direct records retain valid getter-backed LogLevel identities after one read', function () {
      for (const create of [
        (level) => new Logger({ level }).getLevel(),
        (level) => new Logger().setLevel(level).getLevel(),
        (level) => new LogRequest({ level }).level
      ]) {
        const input = changingLevel(350, NaN);

        assert.equal(create(input.level), input.level);
        assert.equal(input.reads, 1);
      }
    });

    it('destination thresholds retain their first numeric value', function () {
      const input = changingLevel(350, NaN);
      const records = [];
      const destination = api.createHandler(
        (request) => {
          records.push(request);
        },
        { level: input.level }
      );

      assert.equal(input.reads, 1);
      const logger = new Logger({ handlers: [destination] });

      assert.equal(logger.info('below'), true);
      assert.equal(logger.warn('above'), true);
      assert.deepEqual(
        records.map((request) => request.message),
        ['above']
      );
      assert.equal(input.reads, 1);
    });

    it('destination admission compares one captured request severity', function () {
      let reads = 0;
      const level = Object.create(LogLevel.prototype, {
        value: {
          get() {
            return ++reads <= 2 ? 350 : NaN;
          }
        }
      });
      const request = new LogRequest({ level });
      const records = [];
      const destination = api.createHandler(
        (record) => {
          records.push(record);
        },
        { level: 'warn' }
      );

      destination(request);
      assert.equal(reads, 2);
      assert.equal(records.length, 0);
    });

    for (const method of ['isLevelEnabled', 'log', 'logLazy']) {
      it(method + ' compares one captured configured threshold', function () {
        let reads = 0;
        const level = Object.create(LogLevel.prototype, {
          value: {
            get() {
              return ++reads <= 2 ? 350 : NaN;
            }
          }
        });
        const logger = new Logger({ level, handlers: [() => assert.fail('below-threshold severity dispatched')] });
        const payload = method === 'logLazy' ? () => assert.fail('below-threshold factory ran') : 'ignored';

        assert.equal(logger[method]('info', payload), false);
        assert.equal(reads, 2);
        assert.equal(logger[method]('error', payload), false);
        assert.equal(reads, 3);
      });
    }

    it('valid inherited levels retain identity through logging and formatting', function () {
      const level = Object.create(LogLevel(350, 'notice'));
      const records = [];
      const logger = new Logger({
        formatter: (request) => 'formatted ' + request.message,
        handlers: [
          (request) => {
            records.push(request);
          }
        ]
      });

      assert.equal(logger.log(level, 'eager'), true);
      assert.equal(
        logger.logLazy(level, () => ({ message: 'lazy' })),
        true
      );
      assert.equal(records[0].level, level);
      assert.equal(records[1].level, level);
    });

    it('destination replacement normalizes external numeric and named severities', function () {
      for (const level of [LogLevel.INFO, 'info', 300, '300', null, undefined]) {
        let record;
        const destination = api.createHandler(
          (request) => {
            record = request;
          },
          { formatter: () => 'changed' }
        );

        destination({ level, message: 'original', params: [], timestamp: 42 });
        assert.equal(record.level, level == null ? level : LogLevel.INFO);
        assert.equal(record.message, 'changed');
        assert.ok(record instanceof LogRequest);
      }
    });

    it('destination replacement rejects invalid external severity before delivery', function () {
      for (const level of [NaN, Infinity, false, 'invalid']) {
        const destination = api.createHandler(() => assert.fail('invalid replacement delivered'), {
          formatter: () => 'changed'
        });

        assert.throws(() => destination({ level, message: 'original', params: [], timestamp: 42 }), {
          name: 'TypeError'
        });
      }
    });

    it('destination replacement still normalizes external metadata and copies frozen accessor contexts', function () {
      let reads = 0;
      const context = Object.freeze({
        get sequence() {
          return ++reads;
        }
      });
      const input = {
        level: LogLevel.INFO,
        message: 'original',
        params: [],
        timestamp: new Date(42),
        loggerName: 7,
        context
      };
      let record;
      const destination = api.createHandler(
        (request) => {
          record = request;
        },
        { formatter: () => 'formatted' }
      );

      destination(input);
      assert(record instanceof LogRequest);
      assert.equal(record.level, LogLevel.INFO);
      assert.equal(record.message, 'formatted');
      assert.equal(record.params, input.params);
      assert.equal(record.timestamp, 42);
      assert.equal(record.loggerName, '7');
      assert.equal(record.context.sequence, 1);
      assert.notEqual(record.context, context);
      assert.equal(Object.isFrozen(record.context), true);
      assert.equal(reads, 1);
    });

    it('zero and sub-ALL severities agree across eager, lazy and enabled checks', function () {
      const values = [-Number.MAX_VALUE, -1, -Number.MIN_VALUE, -0, 0, Number.MIN_VALUE, 0.5, 1, 300, Number.MAX_VALUE];
      const records = [];
      const logger = new Logger({
        handlers: [
          (request) => {
            records.push(request);
          }
        ]
      });

      for (const threshold of values) {
        logger.setLevel(threshold);
        for (const value of values) {
          const expected = threshold !== 0 && value !== 0 && value >= threshold;

          for (const input of [value, String(value), LogLevel(value, 'custom')]) {
            let calls = 0;

            records.length = 0;
            assert.equal(logger.isLevelEnabled(input), expected);
            assert.equal(logger.log(input, 'eager'), expected);
            assert.equal(
              logger.logLazy(input, () => {
                calls++;

                return { message: 'lazy' };
              }),
              expected
            );
            assert.equal(calls, expected ? 1 : 0);
            assert.equal(records.length, expected ? 2 : 0);
            for (const request of records) assert.equal(request.level.value, value);
          }
        }
      }
    });

    it('decimal boundary parsing preserves underflow, signed zero and overflow rules', function () {
      for (const [text, number] of [
        ['1e-324', 0],
        ['-1e-324', -0],
        ['5e-324', Number.MIN_VALUE],
        ['1.7976931348623157e308', Number.MAX_VALUE],
        [' \t+3.00e2\n', 300]
      ]) {
        assert.equal(LogLevel(text).value, number);
        assert.equal(new Logger({ level: text }).getLevel().value, number === 0 ? 0 : number);
      }

      for (const text of ['1.7976931348623159e308', '-1e309', '0x12', '0b10', '0o10', '1_000', '2e', '\u200b300']) {
        assert.equal(LogLevel.get(text), undefined);
        assert.equal(LogLevel.above(text), undefined);
        assert.equal(LogLevel.below(text), undefined);
        assert.throws(() => LogLevel(text), { name: 'TypeError' });
        assert.equal(new Logger().isLevelEnabled(text), false);
      }
    });

    it('factory reuse, explicit construction and named lookup remain distinct', function () {
      const custom = LogLevel('350', 'notice');

      assert.equal(LogLevel(custom), custom);
      assert.throws(() => new LogLevel(custom), { name: 'TypeError' });
      for (const name of [undefined, null, '']) {
        const explicit = new LogLevel('300', name);

        assert.equal(explicit.value, 300);
        assert.equal(explicit.name, name);
        assert.notEqual(explicit, LogLevel.INFO);
        assert.equal(LogLevel.get(explicit), undefined);
      }

      assert.throws(() => LogLevel('info'), { name: 'TypeError' });
      assert.equal(LogLevel.get('info'), LogLevel.INFO);
    });

    it('arbitrary input objects are rejected without numeric coercion', function () {
      const input = {
        get [Symbol.toPrimitive]() {
          return assert.fail('must not coerce arbitrary input');
        },
        valueOf() {
          assert.fail('must not invoke valueOf');
        }
      };

      assert.equal(LogLevel.get(input), undefined);
      assert.equal(LogLevel.above(input), undefined);
      assert.equal(LogLevel.below(input), undefined);
      assert.equal(new Logger().isLevelEnabled(input), false);
      assert.throws(() => LogLevel(input), { name: 'TypeError' });
    });

    it('compares numeric string thresholds numerically', function () {
      const messages = [];
      const logger = new Logger({
        level: '500',
        handlers: [
          (req) => {
            messages.push(req.message);
          }
        ]
      });

      assert.equal(logger.log('1000', 'high'), true);
      assert.equal(logger.log('90', 'low'), false);
      assert.deepEqual(messages, ['high']);
      assert.equal(logger.getLevel(), LogLevel.ERROR);
    });

    it('preserves custom level identity and supports neighboring built-in levels', function () {
      const custom = LogLevel(350, 'notice');
      const requests = [];
      const logger = new Logger({
        level: custom,
        handlers: [
          (req) => {
            requests.push(req);
          }
        ]
      });

      assert.equal(logger.getLevel(), custom);
      assert.equal(logger.log(custom, 'custom'), true);
      assert.equal(requests[0].level, custom);
      assert.equal(LogLevel.get(custom), undefined); // get only searches the built-in list.
      assert.equal(LogLevel.above(custom), LogLevel.WARN);
      assert.equal(LogLevel.below(custom), LogLevel.INFO);
      assert.equal(+custom, 350);
      assert.equal(LogLevel(custom), custom);
    });

    it('uses the renamed severity query and OFF without a separate enabled state', function () {
      const fail = () => assert.fail('severity query must not invoke pipeline callbacks');
      const logger = new Logger({
        level: LogLevel.WARN,
        transformers: [fail],
        filters: [fail],
        handlers: [fail],
        formatter: fail
      });

      assert.equal(api.isEnabled, undefined);
      assert.equal(logger.isEnabled, undefined);
      assert.equal(logger.setEnabled, undefined);
      assert.equal(Object.prototype.hasOwnProperty.call(logger, 'enabled'), false);
      assert.equal(logger.isLevelEnabled(LogLevel.DEBUG), false);
      assert.equal(logger.isLevelEnabled(LogLevel.ERROR), true);

      logger.setLevel(LogLevel.OFF);
      assert.equal(logger.getLevel(), LogLevel.OFF);
      assert.equal(logger.isLevelEnabled(LogLevel.FATAL), false);
      assert.equal(logger.fatal('disabled'), false);
      assert.equal(logger.logLazy(LogLevel.FATAL, fail), false);

      logger.setLevel(LogLevel.WARN);
      assert.equal(logger.isLevelEnabled(LogLevel.ERROR), true);
      assert.equal(logger.isLevelEnabled(LogLevel.DEBUG), false);
      assert.equal(logger.isLevelEnabled(LogLevel.OFF), false);
    });

    it('named severity queries retain late prototype lookup and the default receiver', function () {
      const original = Logger.prototype.isLevelEnabled;
      const query = api.isLevelEnabled;
      const observed = [];

      defaultLogger.isLevelEnabled = () => assert.fail('own overrides must not replace named dispatch');
      Logger.prototype.isLevelEnabled = function (level) {
        observed.push([this, level]);

        return original.call(this, level);
      };

      try {
        defaultLogger.setLevel(LogLevel.WARN);
        assert.equal(query.call({}, LogLevel.ERROR), true);
        assert.equal(query(LogLevel.DEBUG), false);
        assert.equal(observed.length, 2);
        assert.equal(observed[0][0], defaultLogger);
        assert.equal(observed[0][1], LogLevel.ERROR);

        defaultLogger.setLevel(LogLevel.OFF);
        assert.equal(query(LogLevel.FATAL), false);
      } finally {
        Logger.prototype.isLevelEnabled = original;
        delete defaultLogger.isLevelEnabled;
      }
    });

    it('isLevelEnabled only checks severity without invoking callbacks', function () {
      const fail = () => assert.fail('must not invoke callbacks');
      const logger = new Logger({ level: 'warn', filters: [fail], handlers: [fail], formatter: fail });

      assert.equal(logger.isLevelEnabled('warn'), true);
      assert.equal(logger.isLevelEnabled('info'), false);
      assert.equal(new Logger().isLevelEnabled('info'), true);
      const check = api.isLevelEnabled;

      defaultLogger.setLevel('error');
      assert.equal(check('error'), true);
      assert.equal(check('warn'), false);
    });

    it('callbacks get a single request and the owning logger as this', function () {
      const seen = [];
      let logger;

      function observe(stage, req, args) {
        assert.equal(args.length, 1);
        assert.equal(req instanceof LogRequest, true);
        seen.push(stage);
      }

      logger = new Logger({
        filters: [
          function (req) {
            assert.equal(this, logger);
            observe('filter', req, arguments);

            return true;
          }
        ],
        formatter: function (req) {
          assert.equal(this, logger);
          observe('formatter', req, arguments);

          return req.message;
        },
        handlers: [
          function (req) {
            assert.equal(this, logger);
            observe('handler', req, arguments);
          }
        ]
      });
      assert.equal(logger.info('hello', 42), true);
      assert.deepEqual(seen, ['filter', 'formatter', 'handler']);
    });

    it('formatting replaces only the message and preserves the original request', function () {
      let original, formatted;
      const param = { id: 42 };
      const logger = new Logger({
        filters: [
          (req) => {
            original = req;

            return true;
          }
        ],
        formatter: (req) => `${req.level.name}:${req.message}`,
        handlers: [
          (req) => {
            formatted = req;
          }
        ]
      });

      logger.warn('hello', param);
      assert.notEqual(formatted, original);
      assert.equal(original.message, 'hello');
      assert.equal(formatted.message, 'warn:hello');
      assert.equal(formatted.level, original.level);
      assert.equal(formatted.timestamp, original.timestamp);
      assert.equal(formatted.params, original.params);
      assert.equal(formatted.params[0], param);
    });

    for (const mode of ['global', 'local']) {
      for (const lazy of [false, true]) {
        it(`${mode} formatting preserves annotations for ${lazy ? 'lazy' : 'ordinary'} logging`, function () {
          const symbol = Symbol('correlation');
          const metadata = { id: 42 };
          const records = [];
          let original;
          const formatter = (request) => 'formatted ' + request.message;
          const sink = (request) => {
            records.push(request);
          };

          const logger = new Logger({
            filters: [
              (request) => {
                original = request;
                request.correlationId = 'REQ-42';
                request[symbol] = metadata;

                return true;
              }
            ],
            formatter: mode === 'global' ? formatter : undefined,
            handlers: [mode === 'local' ? api.createHandler(sink, { formatter }) : sink, sink]
          });

          assert.equal(lazy ? logger.logLazy('info', () => ({ message: 'event' })) : logger.info('event'), true);
          assert.equal(records[0].message, 'formatted event');
          assert.equal(records[0].correlationId, 'REQ-42');
          assert.equal(records[0][symbol], metadata);
          assert.equal(records[1].correlationId, 'REQ-42');
          assert.equal(original.message, 'event');
          assert.notEqual(records[0], original);
          records[0].correlationId = 'destination';
          assert.equal(original.correlationId, 'REQ-42');
          if (mode === 'local') {
            assert.equal(records[1], original);
            assert.equal(records[1].correlationId, 'REQ-42');
          }
        });
      }

      it(`${mode} formatting preserves annotation descriptors without invoking getters`, function () {
        let original,
          delivered,
          reads = 0;
        const symbol = Symbol('hidden');
        const formatter = (request) => 'formatted ' + request.message;
        const sink = (request) => {
          delivered = request;
        };

        const logger = new Logger({
          filters: [
            (request) => {
              original = request;
              Object.defineProperties(request, {
                hidden: { value: 'secret', enumerable: false, writable: false, configurable: false },
                derived: {
                  get() {
                    reads++;

                    return this.message;
                  },
                  enumerable: true,
                  configurable: true
                },
                ['__proto__']: { value: 'annotation', enumerable: true, writable: true, configurable: true },
                toString: { value: 'display annotation', enumerable: true, writable: true, configurable: true },
                [symbol]: { value: 'symbol metadata', enumerable: false, writable: false, configurable: false }
              });

              return true;
            }
          ],
          formatter: mode === 'global' ? formatter : undefined,
          handlers: [mode === 'local' ? api.createHandler(sink, { formatter }) : sink]
        });

        logger.info('event');
        assert.equal(reads, 0);
        for (const key of ['hidden', 'derived', '__proto__', 'toString', symbol]) {
          assert.deepEqual(
            Object.getOwnPropertyDescriptor(delivered, key),
            Object.getOwnPropertyDescriptor(original, key)
          );
        }

        assert.equal(delivered.hidden, 'secret');
        assert.equal(delivered[symbol], 'symbol metadata');
        assert.equal(delivered.derived, 'formatted event');
        assert.equal(reads, 1);
        assert.equal(Object.getPrototypeOf(delivered), LogRequest.prototype);
        assert.equal(Object.getOwnPropertyDescriptor(delivered, 'message').writable, false);
      });
    }

    it('external request annotations survive formatting while reserved fields are normalized', function () {
      const symbol = Symbol('correlation');
      const request = {
        message: 'event',
        level: 'info',
        params: [],
        timestamp: '1970-01-01T00:00:00.042Z',
        loggerName: 42,
        context: { id: 1 },
        correlationId: 'REQ-42',
        [symbol]: 'symbol metadata'
      };
      let delivered;

      api.createHandler(
        (record) => {
          delivered = record;
        },
        { formatter: () => 'formatted' }
      )(request);
      assert.equal(delivered.correlationId, 'REQ-42');
      assert.equal(delivered[symbol], 'symbol metadata');
      assert.equal(delivered.message, 'formatted');
      assert.equal(delivered.level, LogLevel.INFO);
      assert.equal(delivered.params, request.params);
      assert.equal(delivered.timestamp, 42);
      assert.equal(delivered.loggerName, '42');
      assert.equal(delivered.context.id, 1);
      assert.equal(Object.isFrozen(delivered.context), true);
      assert.notEqual(delivered.context, request.context);
      for (const key of ['message', 'level', 'params', 'timestamp', 'loggerName', 'context']) {
        const descriptor = Object.getOwnPropertyDescriptor(delivered, key);

        assert.equal(descriptor.writable, false);
        assert.equal(descriptor.configurable, false);
      }

      assert.equal(request.message, 'event');
      assert.equal(request.level, 'info');
    });

    for (const message of [
      undefined,
      null,
      false,
      0,
      -0,
      NaN,
      '',
      'text',
      12,
      1n,
      Symbol('message'),
      {},
      [],
      () => {
        throw Error('not lazy');
      }
    ]) {
      it(`identity formatting preserves the request for ${typeof message}/${String(message)}`, function () {
        let input, output;
        const logger = new Logger({
          filters: [
            (req) => {
              input = req;

              return true;
            }
          ],
          formatter: (req) => req.message,
          handlers: [
            (req) => {
              output = req;
            }
          ]
        });

        assert.equal(logger.info(message), true);
        assert.equal(output, input);
        assert.equal(Object.is(output.message, message), true);
      });
    }

    it('a formatter may deliberately change positive zero to negative zero', function () {
      let output;

      new Logger({
        formatter: () => -0,
        handlers: [
          (req) => {
            output = req;
          }
        ]
      }).info(0);
      assert.equal(Object.is(output.message, -0), true);
    });

    for (const result of [undefined, null, false, 0, NaN, '']) {
      it(`falsy filter ${String(result)} stops the remaining pipeline`, function () {
        const fail = () => assert.fail('must not be invoked');
        const logger = new Logger({ filters: [() => result, fail], formatter: fail, handlers: [fail] });

        assert.equal(logger.info('discard'), false);
      });
    }

    for (const result of [true, 1, 'yes', {}, [], () => {}]) {
      it(`truthy synchronous filter (${typeof result}) accepts`, function () {
        let count = 0;
        const logger = new Logger({
          filters: [() => result],
          handlers: [
            () => {
              count++;
            }
          ]
        });

        assert.equal(logger.info('accepted'), true);
        assert.equal(count, 1);
      });
    }

    for (const stage of ['filter', 'formatter', 'handler']) {
      it(`${stage} errors propagate unchanged and stop later callbacks`, function () {
        const error = new Error('user callback failure');
        const throwing = () => {
          throw error;
        };

        const fail = () => assert.fail('must not run after failure');
        const options =
          stage === 'filter'
            ? { filters: [throwing, fail], formatter: fail, handlers: [fail] }
            : stage === 'formatter'
              ? { formatter: throwing, handlers: [fail] }
              : { handlers: [throwing, fail] };

        assert.throws(
          () => new Logger(options).info('message'),
          (thrown) => thrown === error
        );
      });
      it(`${stage} returning a Promise is rejected as unsupported synchronous configuration`, function () {
        const callback = () => Promise.resolve(false);
        const options =
          stage === 'filter'
            ? { filters: [callback] }
            : stage === 'formatter'
              ? { formatter: callback }
              : { handlers: [callback] };

        assert.throws(() => new Logger(options).info('message'), { name: 'TypeError' });
      });
    }

    it('no-handler calls preserve filter and formatter side effects but return false', function () {
      const calls = [];
      const logger = new Logger({
        filters: [
          () => {
            calls.push('filter');

            return true;
          }
        ],
        formatter: (req) => {
          calls.push('formatter');

          return req.message;
        }
      });

      assert.equal(logger.info('message'), false);
      assert.deepEqual(calls, ['filter', 'formatter']);
    });
    it('OFF and below-threshold messages never execute callbacks', function () {
      const fail = () => assert.fail('callback should not run');
      const logger = new Logger({ filters: [fail], formatter: fail, handlers: [fail] });

      logger.setLevel('off');
      assert.equal(logger.info('message'), false);
      logger.setLevel('warn');
      assert.equal(logger.info('message'), false);
    });

    for (const kind of ['Filter', 'Handler']) {
      for (const operation of ['self-removal', 'remove-next', 'clear', 'append', 'remove-readd']) {
        it(`${kind} mutation ${operation} is deferred until the next event`, function () {
          const logger = new Logger();
          const seen = [];
          let mutated = false;

          function first() {
            seen.push('first');
            if (!mutated) {
              mutated = true;
              if (operation === 'self-removal') logger[`remove${kind}`](first);
              if (operation === 'remove-next') logger[`remove${kind}`](second);
              if (operation === 'clear') logger[`clear${kind}s`]();
              if (operation === 'append') logger[`add${kind}`](third);
              if (operation === 'remove-readd') logger[`remove${kind}`](second)[`add${kind}`](second);
            }

            return true;
          }

          function second() {
            seen.push('second');

            return true;
          }

          function third() {
            seen.push('third');

            return true;
          }

          logger[`add${kind}`](first)[`add${kind}`](second);
          if (kind === 'Filter') logger.addHandler(() => {});
          assert.equal(logger.info('first event'), true);
          assert.deepEqual(seen, ['first', 'second']);
          seen.length = 0;
          const delivered = logger.info('second event');
          const expected =
            operation === 'self-removal'
              ? ['second']
              : operation === 'remove-next'
                ? ['first']
                : operation === 'clear'
                  ? []
                  : operation === 'append'
                    ? ['first', 'second', 'third']
                    : ['first', 'second'];

          assert.deepEqual(seen, expected);
          assert.equal(delivered, !(kind === 'Handler' && operation === 'clear'));
        });
      }
    }

    it('a self-removing filter cannot bypass a following rejection', function () {
      const logger = new Logger({ handlers: [() => assert.fail('must reject')] });

      function once() {
        logger.removeFilter(once);

        return true;
      }

      logger.addFilter(once).addFilter(() => false);
      assert.equal(logger.info('rejected'), false);
    });
    it('a sole self-removing handler still reports delivery', function () {
      const logger = new Logger();
      let count = 0;

      function once() {
        count++;
        logger.removeHandler(once);
      }

      logger.addHandler(once);
      assert.equal(logger.info('one'), true);
      assert.equal(logger.info('two'), false);
      assert.equal(count, 1);
    });
    it('filter mutations cannot replace the current formatter or handlers', function () {
      const seen = [];
      const logger = new Logger({
        filters: [
          () => {
            logger
              .setFormatter(() => 'new')
              .clearHandlers()
              .addHandler((req) => {
                seen.push('new:' + req.message);
              });

            return true;
          }
        ],
        formatter: () => 'old',
        handlers: [
          (req) => {
            seen.push('old:' + req.message);
          }
        ]
      });

      logger.info('first');
      logger.info('second');
      assert.deepEqual(seen, ['old:old', 'new:new']);
    });
    it('formatter mutations cannot replace the current handlers', function () {
      const seen = [];
      const logger = new Logger({
        formatter: (req) => {
          logger.clearHandlers().addHandler(() => {
            seen.push('new');
          });

          return req.message;
        },
        handlers: [
          () => {
            seen.push('old');
          }
        ]
      });

      logger.info('first');
      logger.info('second');
      assert.deepEqual(seen, ['old', 'new']);
    });
    it('reentrant calls use current configuration without altering the outer snapshot', function () {
      const seen = [];
      const logger = new Logger();

      function second(req) {
        seen.push('second:' + req.message);
      }

      logger
        .addHandler(function (req) {
          seen.push('first:' + req.message);
          if (req.message === 'outer') {
            logger.removeHandler(second).addHandler((inner) => {
              seen.push('third:' + inner.message);
            });
            logger.info('inner');
          }
        })
        .addHandler(second);
      logger.info('outer');
      assert.deepEqual(seen, ['first:outer', 'first:inner', 'third:inner', 'second:outer']);
    });

    for (const kind of ['Filter', 'Handler']) {
      it(`${kind} duplicates are retained; removal deletes only the first registration`, function () {
        const logger = new Logger();
        const callback = () => true;

        logger[`add${kind}`](callback)[`add${kind}`](callback);
        assert.equal(logger[`getAll${kind}s`]().length, 2);
        logger[`remove${kind}`](callback);
        assert.deepEqual(Array.from(logger[`getAll${kind}s`]()), [callback]);
      });
      it(`${kind} getters and input arrays cannot mutate registrations`, function () {
        const original = () => true;
        const callbacks = [original];
        const logger = new Logger({ [kind.toLowerCase() + 's']: callbacks });

        callbacks.length = 0;
        logger[`getAll${kind}s`]().length = 0;
        assert.deepEqual(Array.from(logger[`getAll${kind}s`]()), [original]);
      });
      for (const invalid of [false, '', {}, new Set([() => {}]), [null], [undefined], [false], [1], new Array(1)]) {
        it(`${kind} constructor rejects an unsupported collection or member`, function () {
          assert.throws(() => new Logger({ [kind.toLowerCase() + 's']: invalid }), { name: 'TypeError' });
        });
      }
    }

    it('copy construction isolates configuration, but callable conversion preserves identity', function () {
      const filter = () => true,
        handler = () => {};

      const logger = new Logger({
        name: 'original',
        level: 'warn',
        filters: [filter],
        handlers: [handler],
        formatter: (req) => req.message
      });
      const copy = new Logger(logger);

      assert.notEqual(copy, logger);
      assert.equal(Logger(logger), logger);
      assert.equal(copy.getFormatter(), logger.getFormatter());
      copy.clearFilters().clearHandlers().setLevel('error').setName('copy').setFormatter(null);
      assert.deepEqual(Array.from(logger.getAllFilters()), [filter]);
      assert.deepEqual(Array.from(logger.getAllHandlers()), [handler]);
      assert.equal(logger.getName(), 'original');
      assert.equal(logger.getLevel(), LogLevel.WARN);
    });
    it('accepts null-prototype options', function () {
      const options = Object.create(null);

      options.level = 'warn';
      assert.equal(new Logger(options).getLevel(), LogLevel.WARN);
    });
    it('constructor metadata named constructor does not misclassify plain options', function () {
      assert.equal(new Logger({ constructor: null, level: 'info' }).getLevel(), LogLevel.INFO);
    });
    for (const invalid of [true, 1, '', [], () => {}, new Date(), new Map(), new (class Options {})()]) {
      it(`rejects non-plain logger configuration (${Object.prototype.toString.call(invalid)})`, function () {
        assert.throws(() => new Logger(invalid), { name: 'TypeError' });
      });
    }

    it('request fields are shallow readonly; application payloads are not deep-frozen', function () {
      const message = {},
        param = {};
      let captured;

      new Logger({
        handlers: [
          (req) => {
            captured = req;
          }
        ]
      }).info(message, param);
      for (const key of ['message', 'level', 'params', 'timestamp']) {
        const descriptor = Object.getOwnPropertyDescriptor(captured, key);

        assert.equal(descriptor.writable, false);
        assert.equal(descriptor.enumerable, true);
        assert.equal(descriptor.configurable, false);
        assert.throws(
          () => {
            captured[key] = null;
          },
          { name: 'TypeError' }
        );
      }

      message.mutable = true;
      param.mutable = true;
      assert.equal(captured.message.mutable, true);
      assert.equal(captured.params[0].mutable, true);
    });
  });
};
