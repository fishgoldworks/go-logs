'use strict';

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { Logger, LogLevel, LogRequest } = require('..');

describe('additional ownership, validation and property cases', function () {
  for (const kind of ['Filter', 'Handler']) {
    it(`${kind} accepts functions without honoring concat spreadability`, function () {
      const logger = new Logger();
      const fn = () => true;

      fn[Symbol.isConcatSpreadable] = true;
      logger[`add${kind}`](fn);
      assert.deepEqual(logger[`getAll${kind}s`](), [fn]);
    });
  }

  it('shared params mutation is visible to later handlers by explicit shallow-ownership contract', function () {
    const seen = [];
    const logger = new Logger({
      handlers: [
        (req) => {
          req.params.push('appended');
        },
        (req) => {
          seen.push(...req.params);
        }
      ]
    });

    logger.info('message', 1);
    assert.deepEqual(seen, [1, 'appended']);
  });
  it('a handler false return does not veto delivery or later handlers', function () {
    let count = 0;

    assert.equal(
      new Logger({
        handlers: [
          () => false,
          () => {
            count++;
          }
        ]
      }).info('message'),
      true
    );
    assert.equal(count, 1);
  });
  it('formatter-returned objects are messages, not replacement envelopes', function () {
    const value = { message: 'nested', params: [], level: 'error', timestamp: 0 };
    let record;

    new Logger({
      formatter: () => value,
      handlers: [
        (req) => {
          record = req;
        }
      ]
    }).info('original', 42);
    assert.equal(record.message, value);
    assert.equal(record.level, LogLevel.INFO);
    assert.deepEqual(record.params, [42]);
  });
  for (const replacement of [undefined, null, false, 0, -0, NaN, '', Symbol('formatted'), {}, [], () => {}]) {
    it(`formatter can replace a message with a synchronous ${typeof replacement} value`, function () {
      let original, output;
      const logger = new Logger({
        filters: [
          (req) => {
            original = req;

            return true;
          }
        ],
        formatter: () => replacement,
        handlers: [
          (req) => {
            output = req;
          }
        ]
      });

      assert.equal(logger.info('original', 42), true);
      assert.equal(Object.is(output.message, replacement), true);
      assert.equal(original.message, 'original');
      assert.notEqual(output, original);
      assert.equal(output.params, original.params);
      assert.equal(output.timestamp, original.timestamp);
    });
  }

  it('extreme finite numeric severities use numeric ordering', function () {
    const logger = new Logger({ handlers: [() => {}] });

    for (const threshold of [Number.MIN_VALUE, -Number.MIN_VALUE, Number.MAX_VALUE, -Number.MAX_VALUE]) {
      logger.setLevel(threshold);
      for (const level of [Number.MIN_VALUE, -Number.MIN_VALUE, Number.MAX_VALUE, -Number.MAX_VALUE, 0]) {
        const expected = level !== 0 && level >= threshold;

        assert.equal(logger.isLevelEnabled(level), expected);
        assert.equal(logger.log(level, 'message'), expected);
      }
    }
  });
  it('a rejected Promise from unsupported callbacks does not leak an unhandled rejection', async function () {
    for (const field of ['filters', 'handlers', 'formatter']) {
      const callback = () => Promise.reject(new Error('async failure'));
      const config = { [field]: field === 'formatter' ? callback : [callback] };

      assert.throws(() => new Logger(config).info('message'), TypeError);
    }

    await new Promise((resolve) => setImmediate(resolve));
  });
  it('thenables are rejected without invoking them synchronously', async function () {
    let calls = 0;
    const thenable = {
      then(resolve) {
        calls++;
        resolve(false);
      }
    };

    assert.throws(() => new Logger({ filters: [() => thenable] }).info('message'), TypeError);
    assert.equal(calls, 0);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(calls, 1);
  });
  it('errors from callback-result then getters propagate unchanged', function () {
    const error = new Error('getter');
    const value = {
      get then() {
        throw error;
      }
    };

    assert.throws(
      () => new Logger({ filters: [() => value] }).info('message'),
      (thrown) => thrown === error
    );
  });
  it('a Promise message is data, not an implicit asynchronous action', function () {
    const message = Promise.resolve('payload');
    let seen;

    assert.equal(
      new Logger({
        handlers: [
          (req) => {
            seen = req.message;
          }
        ]
      }).info(message),
      true
    );
    assert.equal(seen, message);
  });
  it('finite numeric-string forms normalize without string comparisons', function () {
    for (const [text, expected] of [
      [' 500 ', 500],
      ['+350', 350],
      ['-5', -5],
      ['3.5e2', 350],
      ['.5', 0.5],
      ['1.', 1],
      ['-0', -0]
    ]) {
      const level = new Logger({ level: text }).getLevel();

      assert.equal(level.value, expected === 0 ? 0 : expected);
      assert.equal(LogLevel(text).value, expected);
    }
  });
  it('overflowing decimals are not accepted', function () {
    assert.equal(LogLevel.get('1e9999'), undefined);
    assert.equal(new Logger().log('1e9999', 'message'), false);
    assert.throws(() => new Logger({ level: '1e9999' }), TypeError);
  });
  it('custom numeric severities obey a reproducible 2000-case threshold oracle', function () {
    let seed = 0x150ca11;

    function next() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;

      return ((seed % 4001) - 2000) / 2;
    }

    let calls = 0;
    const logger = new Logger({
      handlers: [
        () => {
          calls++;
        }
      ]
    });

    for (let i = 0; i < 2000; i++) {
      const threshold = next(),
        value = next();

      logger.setLevel(i % 2 ? threshold : String(threshold));
      const expected = threshold !== 0 && value !== 0 && value >= threshold;
      const before = calls;

      assert.equal(logger.isLevelEnabled(value), expected, `threshold=${threshold} value=${value}`);
      assert.equal(logger.log(i % 3 ? value : String(value), 'message'), expected);
      assert.equal(calls - before, expected ? 1 : 0);
    }
  });
  it('built-in navigation matches nearest-neighbor oracle for custom values', function () {
    for (let value = -10; value < 620; value += 0.5) {
      const expectedAbove = LogLevel.values.find((level) => level.value > value);
      const expectedBelow = [...LogLevel.values].reverse().find((level) => level.value < value);

      for (const input of [value, String(value), LogLevel(value, 'custom')]) {
        assert.equal(LogLevel.above(input), expectedAbove);
        assert.equal(LogLevel.below(input), expectedBelow);
      }
    }
  });
  it('the built-in level enumeration cannot be accidentally reordered', function () {
    assert.equal(Object.isFrozen(LogLevel.values), true);
    assert.throws(() => LogLevel.values.reverse(), TypeError);
    assert.throws(() => {
      LogLevel.values = [];
    }, TypeError);
    assert.equal(LogLevel.above('info'), LogLevel.WARN);
  });
  for (const value of [
    null,
    undefined,
    false,
    true,
    '',
    'notice',
    {},
    [],
    NaN,
    Infinity,
    -Infinity,
    1n,
    Symbol('value')
  ]) {
    it(`LogLevel construction rejects invalid numeric value (${String(value)})`, function () {
      assert.throws(() => LogLevel(value), TypeError);
      assert.throws(() => new LogLevel(value), TypeError);
    });
  }

  it('LogLevel names are validated and values stay immutable', function () {
    assert.throws(() => LogLevel(350, {}), TypeError);
    const level = new LogLevel('350', 'notice');

    assert.equal(level.value, 350);
    assert.equal(level.name, 'notice');
    assert.throws(() => {
      level.value = 0;
    }, TypeError);
    assert.throws(() => {
      level.name = 'off';
    }, TypeError);
  });
  it('failed callback setter validation leaves existing configuration untouched', function () {
    const filter = () => true,
      handler = () => {},
      formatter = (req) => req.message;
    const logger = new Logger({ filters: [filter], handlers: [handler], formatter });

    assert.throws(() => logger.addFilter(null), TypeError);
    assert.throws(() => logger.addHandler(null), TypeError);
    assert.throws(() => logger.setFormatter(false), TypeError);
    assert.deepEqual(logger.getAllFilters(), [filter]);
    assert.deepEqual(logger.getAllHandlers(), [handler]);
    assert.equal(logger.getFormatter(), formatter);
  });
  it('changing level in a callback applies to subsequent events only', function () {
    const seen = [];
    const logger = new Logger({
      filters: [
        () => {
          logger.setLevel('off');

          return true;
        }
      ],
      handlers: [
        (req) => {
          seen.push(req.message);
        }
      ]
    });

    assert.equal(logger.info('outer'), true);
    assert.equal(logger.info('next'), false);
    assert.deepEqual(seen, ['outer']);
  });
  it('adding handlers to an initially empty logger from a filter affects the next call', function () {
    const seen = [];
    const logger = new Logger();

    function configure() {
      logger.removeFilter(configure).addHandler((req) => {
        seen.push(req.message);
      });

      return true;
    }

    logger.addFilter(configure);
    assert.equal(logger.info('first'), false);
    assert.equal(logger.info('second'), true);
    assert.deepEqual(seen, ['second']);
  });

  for (const value of [0, -1, 1.25, 8640000000000000, null]) {
    it(`LogRequest preserves numeric/null timestamp ${String(value)}`, function () {
      assert.equal(new LogRequest({ timestamp: value }).timestamp, value);
    });
  }

  for (const value of [NaN, Infinity, -Infinity, 'not a date', new Date(NaN)]) {
    it('LogRequest rejects invalid timestamps', function () {
      assert.throws(() => new LogRequest({ timestamp: value }), RangeError);
    });
  }

  for (const value of [false, true, {}, [], 1n, Symbol('stamp')]) {
    it('LogRequest rejects unsupported timestamp types', function () {
      assert.throws(() => new LogRequest({ timestamp: value }), TypeError);
    });
  }

  for (const value of [false, 12, 'data', [], () => {}]) {
    it('LogRequest rejects non-object/array input data', function () {
      assert.throws(() => new LogRequest(value), TypeError);
    });
  }

  it('LogRequest rejects invalid level fields instead of losing severity', function () {
    for (const level of [false, 'typo', {}, NaN]) assert.throws(() => new LogRequest({ level }), TypeError);
  });
  it('LogRequest resolves custom numbers and retains custom instances', function () {
    const custom = LogLevel(350, 'notice');

    assert.equal(new LogRequest({ level: custom }).level, custom);
    assert.equal(new LogRequest({ level: '350' }).level.value, 350);
    assert.equal(new LogRequest({ level: null }).level, null);
  });
  it('LogRequest callable conversion is identity-preserving while construction copies', function () {
    const params = { id: 1 };
    const request = new LogRequest({ message: 'message', level: 'warn', params, timestamp: 0 });

    assert.equal(LogRequest(request), request);
    const copy = new LogRequest(request);

    assert.notEqual(copy, request);
    assert.deepEqual(copy, request);
    assert.equal(copy.params, params);
    assert.equal(copy.timestamp, 0);
  });
  it('LogRequest evaluates the clock once and formatting preserves its timestamp', function () {
    const original = Date.now;
    let calls = 0,
      result;

    Date.now = () => {
      calls++;

      return 12345;
    };

    try {
      new Logger({
        formatter: (req) => '!' + req.message,
        handlers: [
          (req) => {
            result = req;
          }
        ]
      }).info('message');
      assert.equal(calls, 1);
      assert.equal(result.timestamp, 12345);
    } finally {
      Date.now = original;
    }
  });
});
