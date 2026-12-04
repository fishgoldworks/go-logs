'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { Logger, LogLevel, LogRequest, createMemoryHandler, createOutputHandler } = require('..');

test('output helper composes local stages and consumes the exact output and final local record', () => {
  assert.equal(typeof createOutputHandler, 'function');
  const trace = [];
  const memory = createMemoryHandler();
  const output = { text: 'rendered' };
  let local;
  let received;
  const logger = new Logger({
    handlers: [
      createOutputHandler(
        function (r) {
          assert.strictEqual(this, logger);
          trace.push('format');
          local = r;

          return output;
        },
        {
          level: LogLevel.INFO,
          transformers: [
            function (r) {
              assert.strictEqual(this, logger);
              trace.push('transform');

              return Object.assign({}, r, { message: 'local' });
            }
          ],
          filter: function (r) {
            assert.strictEqual(this, logger);
            trace.push('filter:' + r.message);

            return true;
          },
          consume: function (value, r) {
            assert.strictEqual(this, logger);
            trace.push('consume');
            received = r;
            assert.strictEqual(value, output);

            return false;
          }
        }
      ),
      memory
    ]
  });

  assert.equal(logger.info('shared'), true);
  assert.deepEqual(trace, ['transform', 'filter:local', 'format', 'consume']);
  assert.strictEqual(received, local);
  assert.notStrictEqual(local, memory.getRecords()[0]);
  assert.equal(memory.getRecords()[0].message, 'shared');
});

for (const output of [false, 0, '', null, undefined, [], {}, () => {}]) {
  test('output value is forwarded unchanged without coercion/spreading: ' + typeof output, () => {
    const record = LogRequest({ message: 'x', level: LogLevel.INFO, params: [], timestamp: 1 });
    let calls = 0;
    const handler = createOutputHandler(() => output, {
      consume(value, request) {
        assert.equal(arguments.length, 2);
        assert.strictEqual(value, output);
        assert.strictEqual(request, record);
        calls++;

        return 123;
      }
    });

    assert.equal(handler(record), undefined);
    assert.equal(calls, 1);
  });
}

test('non-I/O consumer can count events without transferring ownership or modifying history', () => {
  const history = createMemoryHandler();
  let count = 0;
  const logger = new Logger({
    handlers: [
      history,
      createOutputHandler((r) => r, {
        consume: () => {
          count++;
        }
      }),
      history
    ]
  });

  logger.info('count');
  assert.equal(count, 1);
  assert.equal(history.getRecords().length, 2);
  assert.strictEqual(history.getRecords()[0], history.getRecords()[1]);
});

test('severity and local/global filter rejection skip only their respective callbacks', () => {
  let local = 0;
  let later = 0;
  const handler = createOutputHandler(
    () => {
      local++;
    },
    {
      level: LogLevel.WARN,
      transformers: [
        (r) => {
          local++;

          return r;
        }
      ],
      filter: () => {
        local++;

        return false;
      },
      consume: () => local++
    }
  );
  const logger = new Logger({ handlers: [handler, () => later++] });

  assert.equal(logger.info('below local severity'), true);
  assert.equal(local, 0);
  assert.equal(later, 1);
  assert.equal(logger.warn('local filter'), true);
  assert.equal(local, 2);
  assert.equal(later, 2);
  logger.addFilter(() => false);
  assert.equal(logger.warn('global filter'), false);
  assert.equal(local, 2);
  assert.equal(later, 2);
  const off = createOutputHandler(
    () => {
      throw new Error('formatter');
    },
    {
      level: LogLevel.OFF,
      consume: () => {
        throw new Error('consumer');
      }
    }
  );

  off(
    new Proxy(
      {},
      {
        get() {
          throw new Error('unexpected record read');
        }
      }
    )
  );
  for (const level of [null, LogLevel.OFF, LogLevel.DEBUG]) {
    let called = false;
    const controlled = createOutputHandler(
      () => {
        called = true;
      },
      {
        level: LogLevel.INFO,
        consume: () => {
          called = true;
        }
      }
    );

    controlled({ level });
    assert.equal(called, false);
  }
});

test('creation captures each option once and snapshots the transformer collection', () => {
  const reads = [];
  const input = [(r) => Object.assign({}, r, { message: 'local' })];
  let final;
  const values = {
    level: LogLevel.INFO,
    transformers: input,
    filter: null,
    consume: (output) => {
      final = output;
    }
  };
  const options = {};

  for (const key of Object.keys(values))
    Object.defineProperty(options, key, {
      get() {
        reads.push(key);

        return values[key];
      }
    });
  const handler = createOutputHandler((r) => r.message, options);

  input[0] = () => {
    throw new Error('changed array');
  };

  values.consume = () => {
    throw new Error('changed option');
  };

  handler(LogRequest({ message: 'shared', level: LogLevel.INFO, params: [], timestamp: 1 }));
  assert.equal(final, 'local');
  assert.deepEqual(reads, ['level', 'transformers', 'filter', 'consume']);
});

test('invalid formatter/options/consume/transformers/filter/level fail clearly at creation', () => {
  for (const formatter of [null, undefined, {}, 'text'])
    assert.throws(() => createOutputHandler(formatter, { consume() {} }), TypeError);
  for (const options of [
    undefined,
    null,
    [],
    1,
    () => {},
    {},
    { write() {} },
    { consume: 1 },
    { consume() {}, level: null },
    { consume() {}, level: 'invalid' },
    { consume() {}, filter: 1 },
    { consume() {}, transformers: [null] }
  ]) {
    assert.throws(() => createOutputHandler((r) => r, options), TypeError);
  }
});

test('direct calls preserve custom receivers and structural input identity', () => {
  const receiver = { value: 1 };
  const request = { message: 'x', params: [], level: LogLevel.INFO, timestamp: 1 };
  let received;
  const handler = createOutputHandler(
    function (r) {
      assert.strictEqual(this, receiver);

      return r;
    },
    {
      transformers: [
        function (r) {
          assert.strictEqual(this, receiver);

          return r;
        }
      ],
      filter: function () {
        assert.strictEqual(this, receiver);

        return true;
      },
      consume: function (value, r) {
        assert.strictEqual(this, receiver);
        assert.strictEqual(value, request);
        received = r;
      }
    }
  );

  handler.call(receiver, request);
  assert.strictEqual(received, request);
  assert.equal(Object.getOwnPropertyDescriptor(request, 'message').writable, true);
});

test('legacy global message formatting precedes the new output formatter', () => {
  let output;
  const logger = new Logger({
    formatter: (r) => r.message + ' legacy',
    handlers: [
      createOutputHandler((r) => r.message + ' output', {
        consume: (value) => {
          output = value;
        }
      })
    ]
  });

  logger.info('x');
  assert.equal(output, 'x legacy output');
});

for (const stage of ['transformer', 'filter', 'formatter', 'consume']) {
  test('stage errors propagate unchanged and stop later destinations: ' + stage, () => {
    const failure = { stage };
    let later = 0;
    const fail = () => {
      throw failure;
    };

    const handler = createOutputHandler(stage === 'formatter' ? fail : (r) => r, {
      transformers: [stage === 'transformer' ? fail : (r) => r],
      filter: stage === 'filter' ? fail : () => true,
      consume: stage === 'consume' ? fail : () => {}
    });
    const logger = new Logger({ handlers: [handler, () => later++] });

    assert.throws(
      () => logger.info('x'),
      (error) => error === failure
    );
    assert.equal(later, 0);
  });
  test('thenable stage results reject and are observed exactly once: ' + stage, async () => {
    let gets = 0;
    let observed = 0;
    let later = 0;
    const result = {
      get then() {
        gets++;

        return function (resolve) {
          assert.strictEqual(this, result);
          observed++;
          resolve();
        };
      }
    };
    const asyncResult = () => result;
    const handler = createOutputHandler(stage === 'formatter' ? asyncResult : (r) => r, {
      transformers: [stage === 'transformer' ? asyncResult : (r) => r],
      filter: stage === 'filter' ? asyncResult : () => true,
      consume: stage === 'consume' ? asyncResult : () => {}
    });
    const logger = new Logger({ handlers: [handler, () => later++] });

    assert.throws(() => logger.info('x'), /synchronous/);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(gets, 1);
    assert.equal(observed, 1);
    assert.equal(later, 0);
  });
}
