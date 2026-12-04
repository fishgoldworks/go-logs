'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const { defaultLogger, Logger, LogLevel, LogRequest } = require('..');

function full(request, extra) {
  return Object.assign(
    { message: request.message, params: request.params, level: request.level, timestamp: request.timestamp },
    extra
  );
}

function transformed(transformer) {
  let initial;
  let final;
  const logger = new Logger({
    name: 'private',
    context: { secret: 1 },
    transformers: [
      function (request) {
        initial = request;
        assert.strictEqual(this, logger);

        return transformer(request);
      }
    ],
    handlers: [
      (request) => {
        final = request;
      }
    ]
  });

  assert.equal(logger.info('original', { nested: 1 }), true);
  assert.ok(initial);
  assert.ok(final);

  return { initial, final, logger };
}

test('global transformers run before filters and retained message formatting', () => {
  const trace = [];
  const logger = new Logger({
    transformers: [
      (r) => {
        trace.push('transform');

        return full(r, { message: 'projected' });
      }
    ],
    filters: [
      (r) => {
        trace.push('filter:' + r.message);

        return true;
      }
    ],
    formatter: (r) => {
      trace.push('message:' + r.message);

      return r.message + '!';
    },
    handlers: [(r) => trace.push('handler:' + r.message)]
  });

  assert.equal(logger.info('private'), true);
  assert.deepEqual(trace, ['transform', 'filter:projected', 'message:projected', 'handler:projected!']);
});

test('same-record-identity and identity closure references are preserved', () => {
  const { initial, final } = transformed((r) => r);

  assert.strictEqual(initial, final);
});

test('full replacements remove missing-context and missing-name and retain payload references', () => {
  const { initial, final, logger } = transformed((r) => full(r));

  assert.notStrictEqual(initial, final);
  assert.ok(final instanceof LogRequest);
  assert.strictEqual(final.params, initial.params);
  assert.strictEqual(final.level, initial.level);
  assert.equal(final.timestamp, initial.timestamp);
  assert.equal(Object.hasOwn(final, 'context'), false);
  assert.equal(Object.hasOwn(final, 'loggerName'), false);
  assert.equal(logger.getName(), 'private');
  for (const key of ['message', 'params', 'level', 'timestamp']) {
    assert.equal(Object.getOwnPropertyDescriptor(final, key).writable, false);
  }
});

for (const value of [undefined, null, '', 'public']) {
  test('own metadata replacement normalizes name ' + String(value), () => {
    const { final } = transformed((r) => full(r, { loggerName: value, context: value === '' ? {} : null }));

    assert.equal(Object.hasOwn(final, 'loggerName'), value != null);
    if (value != null) assert.equal(final.loggerName, value);
    assert.equal(Object.hasOwn(final, 'context'), value === '');
    if (value === '') assert.ok(Object.isFrozen(final.context));
  });
}

for (const field of ['message', 'params', 'level', 'timestamp']) {
  test('missing-required-before-getters: ' + field, () => {
    const logger = new Logger({
      transformers: [
        (r) => {
          const result = full(r);

          delete result[field];
          const key = field === 'message' ? 'params' : 'message';

          Object.defineProperty(result, key, {
            get() {
              throw new Error('unexpected standard getter');
            }
          });

          return result;
        }
      ]
    });

    assert.throws(() => logger.info('x'), TypeError);
  });
}

for (const result of [null, undefined, false, 0, 'text', [], new Date(), () => {}]) {
  test('invalid replacement kind rejects: ' + String(result), () => {
    const logger = new Logger({ transformers: [() => result] });

    assert.throws(() => logger.info('x'), TypeError);
  });
}

for (const [key, value] of [
  ['params', null],
  ['params', {}],
  ['level', LogLevel.WARN],
  ['level', new LogLevel(300)],
  ['timestamp', NaN],
  ['timestamp', Infinity],
  ['timestamp', 0],
  ['timestamp', '0'],
  ['loggerName', 4],
  ['context', []],
  ['context', new Date()]
]) {
  test('invalid replacement field rejects: ' + key + '/' + String(value), () => {
    assert.throws(() => transformed((r) => full(r, { [key]: value })), TypeError);
  });
}

test('present-standard-getter-order and getter-redefines-later-name-context use captured descriptors', () => {
  const order = [];
  const { final } = transformed((r) => {
    const values = full(r, { loggerName: 'public', context: { safe: 1 } });
    const result = {};

    for (const key of ['message', 'params', 'level', 'timestamp', 'loggerName', 'context']) {
      Object.defineProperty(result, key, {
        configurable: true,
        get() {
          assert.strictEqual(this, result);
          order.push(key);
          if (key === 'message') Object.defineProperty(result, 'loggerName', { value: 'wrong', configurable: true });

          return values[key];
        }
      });
    }

    return result;
  });

  assert.deepEqual(order, ['message', 'params', 'level', 'timestamp', 'loggerName', 'context']);
  assert.equal(final.loggerName, 'public');
  assert.equal(final.context.safe, 1);
});

test('getter-adds-absent-context is excluded from this replacement', () => {
  const { final } = transformed((r) => {
    const result = full(r);

    Object.defineProperty(result, 'message', {
      get() {
        result.context = { private: true };

        return 'projected';
      }
    });

    return result;
  });

  assert.equal(Object.hasOwn(final, 'context'), false);
});

test('own-optional-setter-only normalizes to absence and explicit undefined message is valid', () => {
  const { final } = transformed((r) =>
    Object.defineProperties(full(r, { message: undefined }), {
      context: {
        set() {
          throw new Error('setter');
        }
      },
      loggerName: {
        set() {
          throw new Error('setter');
        }
      }
    })
  );

  assert.equal(final.message, undefined);
  assert.equal(Object.hasOwn(final, 'context'), false);
  assert.equal(Object.hasOwn(final, 'loggerName'), false);
});

test('inherited-optional-data and inherited-optional-throwing-getters never supply metadata', () => {
  const { final } = transformed((r) => {
    class Replacement extends LogRequest {}
    Object.defineProperties(Replacement.prototype, {
      context: {
        get() {
          throw new Error('inherited context');
        }
      },
      loggerName: { value: 'inherited' }
    });

    return new Replacement(full(r));
  });

  assert.equal(Object.hasOwn(final, 'context'), false);
  assert.equal(Object.hasOwn(final, 'loggerName'), false);
});

test('inherited-required does not satisfy an own required field', () => {
  assert.throws(
    () =>
      transformed((r) => {
        const result = vm.runInNewContext('Object.prototype.timestamp = 1; ({})');

        Object.assign(result, full(r));
        delete result.timestamp;

        return result;
      }),
    TypeError
  );
});

test('own-and-inherited-annotations and annotation-getter copy only returned descriptors', () => {
  const symbol = Symbol('annotation');
  let reads = 0;
  const { final } = transformed((r) => {
    const result = full(r);

    Object.defineProperties(result, {
      annotation: {
        get() {
          reads++;

          return 9;
        },
        enumerable: false
      },
      hidden: { value: 7 }
    });
    Object.defineProperty(result, symbol, { value: 8 });

    return result;
  });

  assert.equal(reads, 0);
  assert.equal(final.hidden, 7);
  assert.equal(final[symbol], 8);
  assert.equal(Object.getOwnPropertyDescriptor(final, 'annotation').enumerable, false);
  assert.equal(final.annotation, 9);
  assert.equal(reads, 1);
});

test('throwing-own-name-getter and normalizer-proxy-exception preserve exact errors', () => {
  const failure = { failed: true };
  let later = 0;

  for (const proxy of [false, true]) {
    assert.throws(
      () =>
        transformed((r) => {
          if (proxy)
            return new Proxy(full(r), {
              getOwnPropertyDescriptor() {
                throw failure;
              }
            });

          return Object.defineProperties(full(r), {
            loggerName: {
              get() {
                throw failure;
              }
            },
            context: {
              get() {
                later++;

                return undefined;
              }
            }
          });
        }),
      (error) => error === failure
    );
  }

  assert.equal(later, 0);
});

for (const both of [false, true]) {
  test('retired-own-key-only / both-time-keys / retired-own-throwing-getter: ' + both, () => {
    assert.throws(
      () =>
        transformed((r) => {
          const result = full(r);

          if (!both) delete result.timestamp;

          return Object.defineProperty(result, 'timeStamp', {
            get() {
              throw new Error('retired getter invoked');
            }
          });
        }),
      { name: 'TypeError', message: /timeStamp.*timestamp/ }
    );
  });
}

test('retired-inherited-key is ignored for a different replacement', () => {
  const { final } = transformed((r) => {
    class Replacement extends LogRequest {}
    Object.defineProperty(Replacement.prototype, 'timeStamp', {
      get() {
        throw new Error('retired inherited getter');
      }
    });

    return new Replacement(full(r));
  });

  assert.equal(Object.hasOwn(final, 'timeStamp'), false);
});

test('registration snapshots survive lazy factories, reentrancy and scoped copies', () => {
  const trace = [];
  const next = (r) => {
    trace.push('next:' + r.message);

    return r;
  };

  const first = function (r) {
    trace.push('first:' + r.message);
    this.clearTransformers().addTransformer(next);
    if (r.message === 'outer') this.info('inner');

    return r;
  };

  const logger = new Logger({ transformers: [first, first], handlers: [(r) => trace.push('handler:' + r.message)] });
  const copy = logger.withContext({ requestId: 1 });

  assert.notStrictEqual(copy.getAllTransformers(), logger.getAllTransformers());
  logger.removeTransformer(first).removeTransformer().removeTransformer({});
  assert.equal(logger.getAllTransformers().length, 1);
  const snapshot = logger.getAllTransformers();

  snapshot.length = 0;
  logger.logLazy(LogLevel.INFO, function () {
    this.addTransformer(next);

    return { message: 'outer' };
  });
  assert.deepEqual(trace, ['first:outer', 'next:inner', 'handler:inner', 'handler:outer']);
  assert.equal(copy.getAllTransformers().length, 2);
  assert.strictEqual(logger.clearTransformers(), logger);
  assert.throws(() => logger.addTransformer(null), TypeError);
});

test('transformer observations with no handlers and severity-only admission retain clock behavior', () => {
  let calls = 0;
  const logger = new Logger({
    transformers: [
      (r) => {
        calls++;

        return r;
      }
    ]
  });

  assert.equal(logger.isLevelEnabled(LogLevel.INFO), true);
  assert.equal(calls, 0);
  assert.equal(logger.info('x'), false);
  assert.equal(calls, 1);
  logger.setLevel(LogLevel.OFF);
  assert.equal(logger.info('x'), false);
  assert.equal(calls, 1);
  for (const input of [false, {}, [null], Array(1)])
    assert.throws(() => new Logger({ transformers: input }), TypeError);
});

test('default transformer configuration uses the explicit instance', () => {
  const previous = defaultLogger.getAllTransformers();
  const owner = defaultLogger;

  try {
    owner.clearTransformers();
    const transformer = (r) => r;

    owner.addTransformer(transformer);
    assert.strictEqual(owner.getAllTransformers()[0], transformer);
    owner.removeTransformer(transformer);
    assert.deepEqual(owner.getAllTransformers(), []);
  } finally {
    owner.clearTransformers();
    for (const transformer of previous) owner.addTransformer(transformer);
  }
});

test('async transformer results reject and are observed before any filter or handler', async () => {
  let later = 0;
  const logger = new Logger({
    transformers: [() => Promise.reject(new Error('observed'))],
    filters: [
      () => {
        later++;

        return true;
      }
    ],
    handlers: [() => later++]
  });

  assert.throws(() => logger.info('x'), /synchronous/);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(later, 0);
});

test('reentrant-result-context-getters retain the outer registration snapshot and clock provenance', () => {
  const trace = [];
  const now = Date.now;
  let clocks = 0;

  Date.now = () => {
    clocks++;

    return 42;
  };

  let logger;

  logger = new Logger({
    transformers: [
      (r) => {
        if (r.message === 'inner') return r;
        const result = full(r);

        Object.defineProperty(result, 'context', {
          get() {
            logger.clearTransformers().addTransformer((next) => {
              trace.push('next');

              return next;
            });
            logger.addHandler((next) => trace.push('new:' + next.message));
            logger.info('inner');

            return {
              get safe() {
                return 1;
              }
            };
          }
        });

        return result;
      }
    ],
    handlers: [(r) => trace.push('old:' + r.message)]
  });
  try {
    logger.info('outer');
    assert.deepEqual(trace, ['next', 'old:inner', 'new:inner', 'old:outer']);
    assert.equal(clocks, 2);
  } finally {
    Date.now = now;
  }
});

test('omitted annotations remain removed through later retained message formatting', () => {
  const symbol = Symbol('private');
  let final;
  const logger = new Logger({
    transformers: [
      (r) => {
        const result = full(r);

        Object.defineProperty(result, symbol, { value: 'private' });
        Object.defineProperty(result, 'hidden', { value: 'private' });

        return result;
      },
      (r) => full(r, { loggerName: 'public', context: undefined })
    ],
    formatter: (r) => r.message + '!',
    handlers: [
      (r) => {
        final = r;
      }
    ]
  });

  logger.info('x');
  assert.equal(final.message, 'x!');
  assert.equal(Object.hasOwn(final, symbol), false);
  assert.equal(Object.hasOwn(final, 'hidden'), false);
  assert.equal(Object.hasOwn(final, 'context'), false);
});

test('descriptor snapshots precede standard getters and tolerate disappearing annotations', () => {
  const order = [];
  let final;
  const logger = new Logger({
    transformers: [
      (r) => {
        const target = full(r, { tag: 'captured', disappears: 'ignored' });

        Object.defineProperty(target, 'message', {
          get() {
            order.push('message getter');
            target.tag = 'later';

            return 'x';
          }
        });

        return new Proxy(target, {
          getOwnPropertyDescriptor(object, key) {
            order.push(key);
            if (key === 'disappears') {
              delete object.disappears;

              return undefined;
            }

            return Reflect.getOwnPropertyDescriptor(object, key);
          }
        });
      }
    ],
    handlers: [
      (r) => {
        final = r;
      }
    ]
  });

  logger.info('x');
  assert.deepEqual(order, [
    'timeStamp',
    'message',
    'params',
    'level',
    'timestamp',
    'loggerName',
    'context',
    'tag',
    'disappears',
    'message getter'
  ]);
  assert.equal(final.tag, 'captured');
  assert.equal(Object.hasOwn(final, 'disappears'), false);
});
