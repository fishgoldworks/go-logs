'use strict';

const assert = require('assert');

function report(value, accepted, succeeded, failed) {
  assert.strictEqual(value.accepted, accepted);
  assert.strictEqual(value.succeeded, succeeded);
  assert.strictEqual(value.failed, failed);
  assert.strictEqual(value.accepted, value.succeeded + value.failed);
  assert.strictEqual(Object.isFrozen(value), true);
  if (failed === 0) assert.strictEqual(Object.prototype.hasOwnProperty.call(value, 'lastFailure'), false);
  else assert.strictEqual(Object.isFrozen(value.lastFailure), true);
}

function namedError(name) {
  return function (error) {
    return error && error.name === name;
  };
}

function gate() {
  let release;
  const promise = new Promise(function (resolve) {
    release = resolve;
  });

  return { promise: promise, release: release };
}

function cases(load) {
  const all = [];

  function test(name, run) {
    all.push({
      name: name,
      run: async function () {
        const api = load();

        assert.strictEqual(typeof api.createAsyncDelivery, 'function');
        await run(api);
      }
    });
  }

  test('validates options and captures one inherited capacity read', async function (api) {
    for (const sender of [null, undefined, 1, {}, 'send'])
      assert.throws(function () {
        api.createAsyncDelivery(sender);
      }, namedError('TypeError'));
    for (const options of [1, false, 'options', [], function () {}, new Date()])
      assert.throws(function () {
        api.createAsyncDelivery(function () {}, options);
      }, namedError('TypeError'));
    for (const capacity of ['2', null, false, {}])
      assert.throws(function () {
        api.createAsyncDelivery(function () {}, { capacity: capacity });
      }, namedError('TypeError'));
    for (const capacity of [0, -1, 0.5, NaN, Infinity, 4294967296])
      assert.throws(function () {
        api.createAsyncDelivery(function () {}, { capacity: capacity });
      }, namedError('RangeError'));
    for (const options of [
      undefined,
      null,
      {},
      { capacity: undefined },
      { capacity: 4294967295 },
      Object.create(null)
    ]) {
      const delivery = api.createAsyncDelivery(function () {}, options);

      report(await delivery.close(), 0, 0, 0);
    }

    let reads = 0;
    const prototype = {
      get capacity() {
        reads++;

        return 2;
      }
    };
    const options = Object.create(prototype);

    // Same plain-object rule as existing helpers: inherited capacity is possible
    // through Object.prototype, not through a custom class-like prototype.
    Object.defineProperty(options, 'capacity', {
      get: function () {
        reads++;

        return 2;
      }
    });
    assert.throws(function () {
      api.createAsyncDelivery(function () {}, options);
    }, namedError('TypeError'));
    const plain = {};

    Object.defineProperty(plain, 'capacity', {
      get: function () {
        reads++;

        return 2;
      }
    });
    const delivery = api.createAsyncDelivery(function () {}, plain);

    assert.strictEqual(reads, 1);
    delivery.consume('a');
    delivery.consume('b');
    assert.throws(
      function () {
        delivery.consume('c');
      },
      function (error) {
        return error.code === 'GO_LOGS_ASYNC_DELIVERY_FULL';
      }
    );
    report(await delivery.close(), 2, 2, 0);
    const thrown = {};

    assert.throws(
      function () {
        api.createAsyncDelivery(function () {}, {
          get capacity() {
            throw thrown;
          }
        });
      },
      function (error) {
        return error === thrown;
      }
    );
  });
  test('defers all sends and enforces the default same-turn burst capacity', async function (api) {
    let calls = 0;
    const delivery = api.createAsyncDelivery(function () {
      calls++;
    });

    for (let i = 0; i < 100; i++) assert.strictEqual(delivery.consume(i), undefined);
    assert.strictEqual(calls, 0);
    assert.throws(
      function () {
        delivery.consume(101);
      },
      function (error) {
        assert.strictEqual(error.name, 'Error');
        assert.strictEqual(Object.getOwnPropertyDescriptor(error, 'code').writable, false);

        return error.code === 'GO_LOGS_ASYNC_DELIVERY_FULL';
      }
    );
    const closed = delivery.close();

    assert.strictEqual(delivery.close(), closed);
    report(await closed, 100, 100, 0);
    assert.strictEqual(calls, 100);
  });
  test('counts active sends and serializes independent adapters separately', async function (api) {
    const blocked = gate();
    const order = [];
    let active = 0;
    let maxActive = 0;
    const delivery = api.createAsyncDelivery(
      async function (value) {
        active++;
        maxActive = Math.max(maxActive, active);
        order.push(value);
        if (value === 'a') await blocked.promise;
        active--;

        return false;
      },
      { capacity: 2 }
    );

    delivery.consume('a');
    delivery.consume('b');
    await Promise.resolve();
    await Promise.resolve();
    assert.strictEqual(active, 1);
    assert.throws(
      function () {
        delivery.consume('c');
      },
      function (error) {
        return error.code === 'GO_LOGS_ASYNC_DELIVERY_FULL';
      }
    );
    const other = api.createAsyncDelivery(function () {
      order.push('other');
    });

    other.consume('independent');
    await other.close();
    assert.deepStrictEqual(order, ['a', 'other']);
    blocked.release();
    report(await delivery.close(), 2, 2, 0);
    assert.strictEqual(maxActive, 1);
    assert.deepStrictEqual(order, ['a', 'other', 'b']);
  });
  test('preserves every falsy throw and rejection while continuing delivery', async function (api) {
    for (const reason of [undefined, null, false, 0, '', NaN, new Error('failure')]) {
      for (const mode of ['throw', 'reject']) {
        const attempted = [];
        const delivery = api.createAsyncDelivery(function (value) {
          attempted.push(value);
          if (value === 'bad') {
            if (mode === 'throw') throw reason;

            return Promise.reject(reason);
          }

          return false;
        });

        delivery.consume('bad');
        delivery.consume('good');
        const result = await delivery.drain();

        report(result, 2, 1, 1);
        assert.strictEqual(Object.is(result.lastFailure.reason, reason), true);
        assert.strictEqual(result.lastFailure.sequence, 1);
        const idle = await delivery.drain();

        report(idle, 2, 1, 1);
        delivery.consume('later');
        report(await delivery.close(), 3, 2, 1);
        report(await delivery.drain(), 3, 2, 1);
        assert.deepStrictEqual(attempted, ['bad', 'good', 'later']);
      }
    }
  });
  test('assimilates sender thenables once and preserves then-getter failures', async function (api) {
    const reason = {};
    let reads = 0;
    let invocations = 0;
    const delivery = api.createAsyncDelivery(function (value) {
      if (value === 'getter')
        return Object.defineProperty({}, 'then', {
          get: function () {
            throw reason;
          }
        });

      return Object.defineProperty({}, 'then', {
        get: function () {
          reads++;

          return function (resolve, reject) {
            invocations++;
            resolve(42);
            reject('too late');
            resolve(7);
          };
        }
      });
    });

    delivery.consume('getter');
    delivery.consume('double');
    const result = await delivery.close();

    report(result, 2, 1, 1);
    assert.strictEqual(result.lastFailure.reason, reason);
    assert.strictEqual(reads, 1);
    assert.strictEqual(invocations, 1);
  });
  for (const rejected of [false, true])
    test(
      'observes native Promise ' +
        (rejected ? 'rejections' : 'fulfillments') +
        ' without an avoidable constructor/species lookup',
      async function (api) {
        const NativePromise = api.createAsyncDelivery(function () {}).close().constructor;

        for (const pattern of ['persistent', 'once']) {
          const reason = {};
          const observationError = {};
          let reads = 0;
          const calls = [];
          const delivery = api.createAsyncDelivery(function (output) {
            calls.push(output);
            if (output !== 'first') return undefined;
            const value = rejected ? NativePromise.reject(reason) : NativePromise.resolve();

            Object.defineProperty(value, 'constructor', {
              get: function () {
                reads++;
                if (reads === 1 || (pattern === 'once' && reads !== 2)) return NativePromise;
                throw observationError;
              }
            });

            return value;
          });

          delivery.consume('first');
          delivery.consume('later');
          const result = await delivery.close();

          report(result, 2, rejected ? 1 : 2, rejected ? 1 : 0);
          assert.deepStrictEqual(calls, ['first', 'later']);
          if (rejected) {
            assert.strictEqual(result.lastFailure.reason, reason);
            assert.strictEqual(result.lastFailure.sequence, 1);
          }

          // Let the host report any unhandled rejection from the returned result.
          await new Promise(function (resolve) {
            setImmediate(resolve);
          });
        }
      }
    );
  test('keeps original observation errors while recovering a once-throwing native constructor', async function (api) {
    const NativePromise = api.createAsyncDelivery(function () {}).close().constructor;
    const observationError = new TypeError('constructor access');
    const rejection = {};
    let reads = 0;
    const delivery = api.createAsyncDelivery(function (output) {
      if (output !== 'first') return undefined;
      const value = NativePromise.reject(rejection);

      Object.defineProperty(value, 'constructor', {
        get: function () {
          if (++reads === 1) throw observationError;

          return NativePromise;
        }
      });

      return value;
    });

    delivery.consume('first');
    delivery.consume('later');
    const result = await delivery.close();

    report(result, 2, 1, 1);
    assert.strictEqual(result.lastFailure.reason, observationError);
    await new Promise(function (resolve) {
      setImmediate(resolve);
    });
  });
  test('keeps recovered pending native results active until actual settlement', async function (api) {
    const NativePromise = api.createAsyncDelivery(function () {}).close().constructor;

    for (const rejected of [false, true]) {
      const firstError = {};
      const senderError = {};
      let release;
      const value = new NativePromise(function (resolve, reject) {
        release = rejected
          ? function () {
              reject(senderError);
            }
          : resolve;
      });
      let reads = 0;

      Object.defineProperty(value, 'constructor', {
        get: function () {
          if (++reads === 1) throw firstError;

          return NativePromise;
        }
      });
      const calls = [];
      const delivery = api.createAsyncDelivery(
        function (output) {
          calls.push(output);

          return output === 'first' ? value : undefined;
        },
        { capacity: 2 }
      );

      delivery.consume('first');
      const prefix = delivery.drain();
      let drained = false;

      prefix.then(function () {
        drained = true;
      });
      delivery.consume('later');
      await new Promise(function (resolve) {
        setImmediate(resolve);
      });
      assert.deepStrictEqual(calls, ['first']);
      assert.strictEqual(drained, false);
      assert.throws(
        function () {
          delivery.consume('overflow');
        },
        function (error) {
          return error.code === 'GO_LOGS_ASYNC_DELIVERY_FULL';
        }
      );
      const closing = delivery.close();

      release();
      const firstReport = await prefix;

      report(firstReport, 1, 0, 1);
      assert.strictEqual(firstReport.lastFailure.reason, firstError);
      const final = await closing;

      report(final, 2, 1, 1);
      assert.deepStrictEqual(calls, ['first', 'later']);
      await new Promise(function (resolve) {
        setImmediate(resolve);
      });
    }
  });
  test('retains the first error when bounded recovery also refuses observation', async function (api) {
    const NativePromise = api.createAsyncDelivery(function () {}).close().constructor;
    const first = {};
    const later = {};
    let reads = 0;
    const value = NativePromise.resolve();

    Object.defineProperty(value, 'constructor', {
      get: function () {
        if (++reads === 2) return NativePromise;
        throw reads === 1 ? first : later;
      }
    });
    const delivery = api.createAsyncDelivery(function () {
      return value;
    });

    delivery.consume('first error');
    const result = await delivery.close();

    report(result, 1, 0, 1);
    assert.strictEqual(result.lastFailure.reason, first);
  });
  test('normalizes ordinary thenables without inspecting their constructor', async function (api) {
    let calls = 0;
    const value = Object.defineProperty(
      {
        then: function (resolve) {
          calls++;
          resolve(false);
        }
      },
      'constructor',
      {
        get: function () {
          throw Error('non-Promise constructor inspected');
        }
      }
    );
    const delivery = api.createAsyncDelivery(function () {
      return value;
    });

    delivery.consume('one');
    report(await delivery.close(), 1, 1, 0);
    assert.strictEqual(calls, 1);
  });
  test('fulfills every ordinary nonthenable sender result', async function (api) {
    for (const value of [null, undefined, false, true, 0, '', Symbol('result'), function () {}, [], {}]) {
      const delivery = api.createAsyncDelivery(function () {
        return value;
      });

      delivery.consume('ordinary');
      report(await delivery.close(), 1, 1, 0);
    }
  });
  test('supports native Promise subclasses and other realms', async function (api) {
    const NativePromise = api.createAsyncDelivery(function () {}).close().constructor;
    const ForeignPromise = require('vm').runInNewContext('Promise');

    class Subclass extends NativePromise {}
    for (const Constructor of [Subclass, ForeignPromise]) {
      const reason = {};
      const delivery = api.createAsyncDelivery(function (value) {
        return value === 'bad' ? Constructor.reject(reason) : Constructor.resolve(false);
      });

      delivery.consume('good');
      delivery.consume('bad');
      delivery.consume('later');
      const result = await delivery.close();

      report(result, 3, 2, 1);
      assert.strictEqual(result.lastFailure.reason, reason);
      assert.strictEqual(result.lastFailure.sequence, 2);
      await new Promise(function (resolve) {
        setImmediate(resolve);
      });
    }
  });
  test('uses a different normalized Promise outcome after foreign observation recovery', async function (api) {
    const ForeignPromise = require('vm').runInNewContext('Promise');

    for (const rejected of [false, true]) {
      const observationError = {};
      const reason = {};
      const delivery = api.createAsyncDelivery(function (output) {
        if (output !== 'first') return undefined;
        const value = rejected ? ForeignPromise.reject(reason) : ForeignPromise.resolve();
        let reads = 0;

        Object.defineProperty(value, 'constructor', {
          get: function () {
            if (++reads === 1) throw observationError;

            return ForeignPromise;
          }
        });

        return value;
      });

      delivery.consume('first');
      delivery.consume('later');
      const result = await delivery.close();

      report(result, 2, rejected ? 1 : 2, rejected ? 1 : 0);
      if (rejected) assert.strictEqual(result.lastFailure.reason, reason);
      await new Promise(function (resolve) {
        setImmediate(resolve);
      });
    }
  });
  test('does not inspect or convert outputs and supplies only the output argument', async function (api) {
    let reads = 0;
    const seen = [];
    const opaque = Object.defineProperty({}, 'then', {
      get: function () {
        reads++;
        throw new Error('payload then inspected');
      }
    });
    const values = [undefined, null, false, 0, '', {}, function () {}, opaque, Promise.resolve('payload')];

    function send(value) {
      assert.strictEqual(this, undefined);
      assert.strictEqual(arguments.length, 1);
      seen.push(value);
    }

    send.call = send.apply = function () {
      throw new Error('overridden invocation');
    };

    const delivery = api.createAsyncDelivery(send);

    for (const value of values) delivery.consume.call({ ignored: true }, value, 'ignored record');
    report(await delivery.close(), values.length, values.length, 0);
    for (let i = 0; i < values.length; i++) assert.strictEqual(seen[i], values[i]);
    assert.strictEqual(reads, 0);
  });
  test('captures A and failed B prefixes without waiting for later blocked C', async function (api) {
    const reason = {};
    const blocked = gate();
    const delivery = api.createAsyncDelivery(
      async function (value) {
        if (value === 'b') throw reason;
        if (value === 'c') await blocked.promise;
      },
      { capacity: 3 }
    );

    delivery.consume('a');
    const a = delivery.drain();

    delivery.consume('b');
    const b = delivery.drain();

    delivery.consume('c');
    const final = delivery.close();

    report(await a, 1, 1, 0);
    const throughB = await b;

    report(throughB, 2, 1, 1);
    assert.strictEqual(throughB.lastFailure.reason, reason);
    blocked.release();
    const result = await final;

    report(result, 3, 2, 1);
    assert.strictEqual(result.lastFailure.reason, reason);
  });
  test('coalesces repeated outstanding drains and keeps close stable when hung', async function (api) {
    const blocked = gate();
    const delivery = api.createAsyncDelivery(
      function () {
        return blocked.promise;
      },
      { capacity: 1 }
    );

    delivery.consume('one');
    const pending = delivery.drain();

    for (let i = 0; i < 1000; i++) assert.strictEqual(delivery.drain(), pending);
    const { close, drain, consume } = delivery;
    const completion = close();

    assert.strictEqual(close(), completion);
    let finished = false;

    completion.then(function () {
      finished = true;
    });
    await Promise.resolve();
    await Promise.resolve();
    assert.strictEqual(finished, false);
    assert.throws(
      function () {
        consume('closed even if full');
      },
      function (error) {
        return error.code === 'GO_LOGS_ASYNC_DELIVERY_CLOSED';
      }
    );
    blocked.release();
    report(await completion, 1, 1, 0);
    report(await drain(), 1, 1, 0);
  });
  test('publishes state before sender and then-getter reentrant enqueue and close', async function (api) {
    for (const mode of ['sender', 'getter']) {
      let completion;
      const order = [];
      let delivery;

      function reenter() {
        delivery.consume('nested');
        completion = delivery.close();
      }

      delivery = api.createAsyncDelivery(
        function (value) {
          order.push(value);
          if (value === 'first') {
            if (mode === 'sender') reenter();
            else
              return Object.defineProperty({}, 'then', {
                get: function () {
                  reenter();

                  return function (resolve) {
                    resolve();
                  };
                }
              });
          }
        },
        { capacity: 2 }
      );
      delivery.consume('first');
      const first = delivery.drain();

      report(await first, 1, 1, 0);
      report(await completion, 2, 2, 0);
      assert.deepStrictEqual(order, ['first', 'nested']);
    }
  });
  test('shares output ownership across logger copies and preserves admission failure dispatch', async function (api) {
    const sent = [];
    const delivery = api.createAsyncDelivery(
      function (value) {
        sent.push(value);
      },
      { capacity: 1 }
    );
    const output = api.createOutputHandler(
      function (record) {
        return JSON.stringify({ message: record.message, params: record.params, id: record.context.id });
      },
      { consume: delivery.consume }
    );
    const base = new api.Logger({ handlers: [output] });
    const child = base.withContext({ id: 'request' });

    base.removeHandler(output);
    const payload = { state: 'pending' };

    assert.strictEqual(child.info('event', payload), true);
    payload.state = 'changed';
    let earlier = 0,
      later = 0;
    const another = new api.Logger({
      handlers: [
        function () {
          earlier++;
        },
        output,
        function () {
          later++;
        }
      ],
      context: { id: 'other' }
    });

    assert.throws(
      function () {
        another.info('overflow');
      },
      function (error) {
        return error.code === 'GO_LOGS_ASYNC_DELIVERY_FULL';
      }
    );
    assert.strictEqual(earlier, 1);
    assert.strictEqual(later, 0);
    report(await delivery.close(), 1, 1, 0);
    assert.strictEqual(JSON.parse(sent[0]).params[0].state, 'pending');
    assert.throws(
      function () {
        child.info('closed');
      },
      function (error) {
        return error.code === 'GO_LOGS_ASYNC_DELIVERY_CLOSED';
      }
    );
  });
  test('keeps cumulative frozen reports shallow and output storage bounded over refills', async function (api) {
    const reason = { changed: false };
    const failed = api.createAsyncDelivery(function () {
      throw reason;
    });

    failed.consume('failure');
    const snapshot = await failed.close();

    reason.changed = true;
    assert.strictEqual(snapshot.lastFailure.reason, reason);
    assert.strictEqual(snapshot.lastFailure.reason.changed, true);
    assert.throws(function () {
      snapshot.failed = 0;
    }, namedError('TypeError'));
    const delivery = api.createAsyncDelivery(function () {}, { capacity: 10 });

    for (let batch = 1; batch <= 50; batch++) {
      for (let i = 0; i < 10; i++) delivery.consume({ batch: batch });
      report(await delivery.drain(), batch * 10, batch * 10, 0);
    }

    report(await delivery.close(), 500, 500, 0);
  });

  return all;
}

module.exports = {
  cases: cases,
  report: report,
  run: async function (api) {
    const checks = cases(function () {
      return api;
    });

    for (const check of checks) await check.run();

    return checks.length;
  }
};
