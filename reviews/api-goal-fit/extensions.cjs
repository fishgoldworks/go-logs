'use strict';

const assert = require('assert');

function deferred() {
  let resolve;
  const promise = new Promise(function (done) {
    resolve = done;
  });

  return { promise, resolve };
}

// A deliberately small application schema. It is not a general redactor.
function publicEvent(event) {
  return { action: event.action, order: { id: event.order.id, state: event.order.state } };
}

function isolate(handler, report) {
  return function (request) {
    try {
      return handler.call(this, request);
    } catch (error) {
      report(error, request, this);
    }
  };
}

// Enqueue is synchronous. The application explicitly owns drain and shutdown.
function deliveryQueue(deliver, report, snapshot, capacity) {
  const pending = [];
  let closed = false;
  let running = null;

  function enqueue(request) {
    if (closed) throw new Error('queue closed');
    if (pending.length >= capacity) throw new Error('queue full');
    pending.push(snapshot(request));
  }

  function drain() {
    if (running) return running;
    let finish;
    let fail;
    const completion = new Promise(function (resolve, reject) {
      finish = resolve;
      fail = reject;
    });

    // Publish the shared completion before delivery can re-enter drain.
    running = completion;
    (async function () {
      try {
        while (pending.length) {
          const record = pending.shift();

          try {
            await deliver(record);
          } catch (error) {
            report(error, record);
          }
        }

        // No cleanup microtask may leave an accepted enqueue behind.
        running = null;
        finish();
      } catch (error) {
        running = null;
        fail(error);
      }
    })();

    return completion;
  }

  return {
    enqueue,
    drain,
    size: function () {
      return pending.length;
    },
    close: function () {
      closed = true;

      return drain();
    }
  };
}

async function exercise(api, label) {
  const Logger = api.Logger;
  const LogLevel = api.LogLevel;
  const LogRequest = api.LogRequest;
  const createHandler = api.createHandler;
  const createMemoryHandler = api.createMemoryHandler;
  const completed = [];

  async function scenario(name, run) {
    await run();
    completed.push(name);
  }

  await scenario('A output and routing', function () {
    const human = [];
    const structured = [];
    const seen = [];
    const details = { orderId: 'ORD-42' };
    let logger;

    logger = new Logger({
      name: 'checkout',
      level: LogLevel.INFO,
      context: { requestId: 'A-1', tenant: 'north' },
      formatter: function (request) {
        return 'global:' + request.message;
      },
      handlers: [
        createHandler(
          function (request) {
            assert.strictEqual(this, logger);
            seen.push(request);
            human.push(
              new Date(request.timestamp).toISOString() +
                ' ' +
                request.level.name +
                ' ' +
                request.loggerName +
                ' ' +
                request.context.requestId +
                ' ' +
                request.message +
                ' ' +
                request.params[0].orderId
            );
          },
          {
            level: LogLevel.INFO,
            formatter: function (request) {
              return 'human:' + request.message;
            }
          }
        ),
        createHandler(
          function (request) {
            assert.strictEqual(this, logger);
            seen.push(request);
            structured.push(
              JSON.stringify({
                severity: { code: request.level.value, name: request.level.name },
                epochMs: request.timestamp,
                service: request.loggerName,
                metadata: request.context,
                event: request.message,
                values: request.params
              })
            );
          },
          {
            level: LogLevel.WARN,
            filter: function (request) {
              return request.context.tenant === 'north';
            }
          }
        )
      ]
    });
    assert.strictEqual(logger.info('started', details), true);
    assert.strictEqual(logger.warn('retry', details), true);
    assert.strictEqual(human.length, 2);
    assert.strictEqual(structured.length, 1);
    const output = JSON.parse(structured[0]);

    assert.strictEqual(output.event, 'global:retry');
    assert.strictEqual(output.metadata.requestId, 'A-1');
    assert.strictEqual(output.values[0].orderId, 'ORD-42');
    assert.strictEqual(output.service, 'checkout');
    assert.strictEqual(output.severity.code, 400);
    assert.strictEqual(seen[1].timestamp, seen[2].timestamp);
    assert.strictEqual(seen[1].context, seen[2].context);
    assert.strictEqual(seen[1].params, seen[2].params);
    assert.strictEqual(seen[1].params[0], details);
    assert.strictEqual(seen[1].message, 'human:global:retry');
    assert.strictEqual(seen[2].message, 'global:retry');
  });

  await scenario('B local and ingress sanitization', function () {
    const input = Object.freeze({
      action: 'checkout',
      token: 'TOP-SECRET',
      order: Object.freeze({ id: 'ORD-42', state: 'new', card: 'PRIVATE-CARD' })
    });
    const privateContext = Object.freeze({ requestId: 'B-1', sessionToken: 'PRIVATE-SESSION' });
    const localHistory = createMemoryHandler();
    let raw;
    const locallySafe = function (request) {
      const event = publicEvent(request.params[0]);
      const safe = new LogRequest({
        level: request.level,
        timestamp: request.timestamp,
        loggerName: request.loggerName,
        message: event.action,
        params: [event.order],
        context: { requestId: request.context.requestId }
      });

      return localHistory(safe);
    };

    const local = new Logger({
      name: 'local',
      context: privateContext,
      handlers: [
        function (request) {
          raw = request;
        },
        locallySafe
      ]
    });

    local.warn('raw-message', input);
    const safe = localHistory.getRecords()[0];

    assert.strictEqual(safe.level, raw.level);
    assert.strictEqual(safe.timestamp, raw.timestamp);
    assert.strictEqual(safe.loggerName, 'local');
    assert.strictEqual(raw.params[0], input);
    assert.strictEqual(raw.context.sessionToken, 'PRIVATE-SESSION');
    assert.strictEqual(JSON.stringify(safe).includes('PRIVATE'), false);
    assert.strictEqual(JSON.stringify(safe).includes('TOP-SECRET'), false);
    assert.strictEqual(input.order.card, 'PRIVATE-CARD');

    // Counterexample: message-only formatting leaves other sensitive fields intact.
    const unsafeHistory = createMemoryHandler();

    new Logger({
      context: privateContext,
      formatter: function () {
        return 'safe-message';
      },
      handlers: [unsafeHistory]
    }).warn(input.action, input);
    assert.strictEqual(unsafeHistory.getRecords()[0].params[0].token, 'TOP-SECRET');
    assert.strictEqual(unsafeHistory.getRecords()[0].context.sessionToken, 'PRIVATE-SESSION');

    // Project domain data before its first log record. Core dispatch still fans out.
    const history = createMemoryHandler();
    const output = [];
    const base = new Logger({
      name: 'public',
      handlers: [
        history,
        function (request) {
          output.push(JSON.stringify(request));
        }
      ]
    });

    function forRequest(context) {
      const scoped = base.withContext({ requestId: context.requestId });

      return function (level, event) {
        const projected = publicEvent(event);

        return scoped.log(level, projected.action, projected.order);
      };
    }

    const log = forRequest(privateContext);

    assert.strictEqual(log(LogLevel.WARN, input), true);
    assert.strictEqual(history.getRecords().length, 1);
    assert.strictEqual(output.length, 1);
    assert.strictEqual(output[0], JSON.stringify(history.getRecords()[0]));
    assert.strictEqual(output[0].includes('PRIVATE'), false);
    assert.strictEqual(output[0].includes('TOP-SECRET'), false);
  });

  await scenario('C async operations and context ownership', async function () {
    const history = createMemoryHandler();
    const shared = { state: 'pending' };
    const base = new Logger({ level: LogLevel.INFO, context: { tenant: 'north', shared }, handlers: [history] });
    const a = base.withContext({ requestId: 'C-A' });
    const b = base.withContext({ requestId: 'C-B' });
    const gateA = deferred();
    const gateB = deferred();

    async function operation(logger, gate) {
      logger.info('start', shared);
      await gate.promise;
      logger.info('end', shared);
    }

    const workA = operation(a, gateA);
    const workB = operation(b, gateB);

    base.setLevel(LogLevel.ERROR).clearHandlers();
    gateB.resolve();
    await workB;
    gateA.resolve();
    await workA;
    const records = history.getRecords();

    assert.deepStrictEqual(
      Array.from(records, function (r) {
        return r.context.requestId;
      }),
      ['C-A', 'C-B', 'C-B', 'C-A']
    );
    assert.deepStrictEqual(
      Array.from(records, function (r) {
        return r.message;
      }),
      ['start', 'start', 'end', 'end']
    );
    assert.strictEqual(a.getLevel(), LogLevel.INFO);
    assert.strictEqual(b.getLevel(), LogLevel.INFO);
    a.setLevel(LogLevel.WARN);
    assert.strictEqual(b.getLevel(), LogLevel.INFO);
    assert.strictEqual(a.getAllHandlers()[0], b.getAllHandlers()[0]);
    assert.strictEqual(base.getAllHandlers().length, 0);
    assert.strictEqual(Object.isFrozen(records[0].context), true);
    assert.notStrictEqual(records[0].context, records[1].context);
    shared.state = 'complete';
    assert.strictEqual(records[0].context.shared.state, 'complete');
    assert.strictEqual(records[0].params[0], shared);
  });

  await scenario('D admission and lazy work', function () {
    const NOTICE = LogLevel(350, 'notice');
    const memory = createMemoryHandler();
    let factories = 0;
    let filters = 0;
    let budget = 1;
    const logger = new Logger({
      level: LogLevel.INFO,
      filters: [
        function () {
          filters++;

          return budget-- > 0;
        }
      ],
      handlers: [createHandler(memory, { level: LogLevel.ERROR })]
    });

    function payload() {
      factories++;

      return { message: 'expensive', params: [42] };
    }

    assert.strictEqual(logger.logLazy(LogLevel.DEBUG, payload), false);
    assert.strictEqual(factories, 0);
    assert.strictEqual(logger.isEnabled(NOTICE), true);
    assert.strictEqual(logger.logLazy(NOTICE, payload), true);
    assert.strictEqual(memory.getRecords().length, 0);
    assert.strictEqual(logger.logLazy(NOTICE, payload), false);
    assert.strictEqual(factories, 2);
    assert.strictEqual(filters, 2);
    assert.strictEqual(new Logger().logLazy(LogLevel.INFO, payload), false);
    assert.strictEqual(factories, 2);
    let observed = 0;
    const filtersOnly = new Logger({
      filters: [
        function () {
          observed++;

          return true;
        }
      ]
    });

    assert.strictEqual(filtersOnly.logLazy(LogLevel.INFO, payload), false);
    assert.strictEqual(observed, 1);
    assert.strictEqual(factories, 3);
    const low = LogLevel(0.5, 'detail');
    const lowHistory = createMemoryHandler();
    const lowLogger = new Logger({ handlers: [lowHistory] });

    assert.strictEqual(lowLogger.log(low, 'below ALL'), false);
    lowLogger.setLevel(0.25);
    assert.strictEqual(lowLogger.log(low, 'accepted'), true);
    assert.strictEqual(lowHistory.getRecords()[0].level, low);
    assert.strictEqual(lowLogger.log(LogLevel.OFF, 'off'), false);
    const functionMessage = function () {
      throw new Error('message invoked');
    };

    assert.strictEqual(lowLogger.info(functionMessage), true);
    assert.strictEqual(lowHistory.getRecords()[1].message, functionMessage);
  });

  await scenario('E strict and isolated destination failure', function () {
    const failure = { code: 'SINK_FAILED' };
    const later = createMemoryHandler();
    const strict = new Logger({
      handlers: [
        function () {
          throw failure;
        },
        later
      ]
    });
    let caught;

    try {
      strict.error('strict');
    } catch (error) {
      caught = error;
    }

    assert.strictEqual(caught, failure);
    assert.strictEqual(later.getRecords().length, 0);
    const failures = [];
    let logger;
    const failing = createHandler(
      function (request) {
        assert.strictEqual(this, logger);
        assert.strictEqual(request.message, 'local:isolated');
        throw failure;
      },
      {
        filter: function () {
          assert.strictEqual(this, logger);

          return true;
        },
        formatter: function (request) {
          assert.strictEqual(this, logger);

          return 'local:' + request.message;
        }
      }
    );

    logger = new Logger({
      handlers: [
        isolate(failing, function (error, request, receiver) {
          failures.push({ error, request, receiver });
        }),
        later
      ]
    });
    assert.strictEqual(logger.error('isolated'), true);
    assert.strictEqual(failures.length, 1);
    assert.strictEqual(failures[0].error, failure);
    assert.strictEqual(failures[0].receiver, logger);
    assert.strictEqual(failures[0].request.message, 'isolated');
    assert.strictEqual(later.getRecords()[0], failures[0].request);
    // Return forwarding preserves the core's unsupported-thenable detection.
    const badAsync = new Logger({
      handlers: [
        isolate(
          function () {
            return Promise.resolve();
          },
          function () {}
        )
      ]
    });

    assert.throws(
      function () {
        badAsync.info('unsupported');
      },
      function (error) {
        return error.name === 'TypeError';
      }
    );
  });

  await scenario('F application queue and shutdown', async function () {
    const gate = deferred();
    const delivered = [];
    const failures = [];
    const failure = new Error('remote rejected');
    const queue = deliveryQueue(
      async function (record) {
        await gate.promise;
        if (record.message === 'bad') throw failure;
        delivered.push(record);
      },
      function (error, record) {
        failures.push({ error, record });
      },
      function (request) {
        // App schema is string message, one order and string requestId.
        return {
          level: request.level.value,
          timestamp: request.timestamp,
          loggerName: request.loggerName,
          context: { requestId: request.context.requestId },
          message: request.message,
          order: { id: request.params[0].id, state: request.params[0].state }
        };
      },
      2
    );
    const logger = new Logger({ name: 'queue', context: { requestId: 'F-1' }, handlers: [queue.enqueue] });
    const order = { id: 'ORD-42', state: 'new' };

    assert.strictEqual(logger.info('good', order), true);
    assert.strictEqual(logger.warn('bad', order), true);
    assert.strictEqual(delivered.length, 0);
    assert.strictEqual(queue.size(), 2);
    assert.throws(function () {
      logger.info('overflow', order);
    }, /queue full/);
    order.state = 'changed';
    const draining = queue.drain();

    assert.strictEqual(queue.drain(), draining);
    logger.removeHandler(queue.enqueue);
    const closing = queue.close();

    gate.resolve();
    await closing;
    assert.strictEqual(delivered.length, 1);
    assert.strictEqual(delivered[0].order.state, 'new');
    assert.strictEqual(delivered[0].context.requestId, 'F-1');
    assert.strictEqual(delivered[0].level, LogLevel.INFO.value);
    assert.strictEqual(failures[0].error, failure);
    assert.strictEqual(failures[0].record.message, 'bad');
    assert.strictEqual(queue.size(), 0);
    assert.strictEqual(logger.info('unregistered'), false);
    const retained = createMemoryHandler();

    logger.addHandler(retained);
    logger.info('new destination');
    assert.strictEqual(retained.getRecords().length, 1);
    assert.throws(function () {
      queue.enqueue(retained.getRecords()[0]);
    }, /queue closed/);
  });

  await scenario('F queue drain lifecycle regressions', async function () {
    function snapshot(request) {
      return { message: request.message };
    }

    const attempted = [];
    const idleQueue = deliveryQueue(
      function (entry) {
        attempted.push(entry.message);
      },
      function () {},
      snapshot,
      2
    );
    const idleLogger = new Logger({ handlers: [idleQueue.enqueue] });

    idleQueue.drain();
    assert.strictEqual(idleLogger.info('accepted after idle drain'), true);
    await idleQueue.close();
    assert.deepStrictEqual(attempted, ['accepted after idle drain']);
    assert.strictEqual(idleQueue.size(), 0);

    const lateAttempts = [];
    const gate = deferred();
    const lateQueue = deliveryQueue(
      function (entry) {
        lateAttempts.push(entry.message);
        if (entry.message === 'first') return gate.promise;
      },
      function () {},
      snapshot,
      2
    );
    const lateLogger = new Logger({ handlers: [lateQueue.enqueue] });

    lateLogger.info('first');
    lateQueue.drain();
    await Promise.resolve();
    gate.resolve();
    await Promise.resolve().then(function () {
      lateLogger.info('second');

      return lateQueue.close();
    });
    assert.deepStrictEqual(lateAttempts, ['first', 'second']);
    assert.strictEqual(lateQueue.size(), 0);

    let observedDrain;
    const reentrantQueue = deliveryQueue(
      function () {
        observedDrain = reentrantQueue.drain();
      },
      function () {},
      snapshot,
      1
    );

    new Logger({ handlers: [reentrantQueue.enqueue] }).info('entry');
    const initialDrain = reentrantQueue.drain();

    await initialDrain;
    assert.strictEqual(observedDrain, initialDrain);

    const failure = new Error('delivery failure');
    const reporterFailure = new Error('reporter failure');
    const recovered = [];
    const recoverable = deliveryQueue(
      function (entry) {
        if (entry.message === 'fail') throw failure;
        recovered.push(entry.message);
      },
      function (error) {
        assert.strictEqual(error, failure);
        throw reporterFailure;
      },
      snapshot,
      2
    );
    const recoverableLogger = new Logger({ handlers: [recoverable.enqueue] });

    recoverableLogger.info('fail');
    let caught;

    try {
      await recoverable.drain();
    } catch (error) {
      caught = error;
    }

    assert.strictEqual(caught, reporterFailure);
    recoverableLogger.info('recovered');
    await recoverable.close();
    assert.deepStrictEqual(recovered, ['recovered']);
  });

  await scenario('G history, lifecycle and reentrancy', function () {
    const memory = createMemoryHandler({ capacity: 2 });
    let disposed = 0;

    function sink(request) {
      memory(request);
    }

    sink.close = function () {
      disposed++;
    };

    const logger = new Logger({ handlers: [sink] });
    const payload = { state: 'first' };

    logger.info('one', payload);
    logger.info('two', payload);
    const snapshot = memory.getRecords();

    snapshot.pop();
    assert.strictEqual(memory.getRecords().length, 2);
    payload.state = 'later';
    assert.strictEqual(snapshot[0].params[0].state, 'later');
    logger.info('three');
    const diagnostic = memory.getRecords().map(function (r) {
      return { severity: r.level.name, message: r.message, at: r.timestamp };
    });

    assert.deepStrictEqual(
      Array.from(diagnostic, function (r) {
        return r.message;
      }),
      ['two', 'three']
    );
    logger.removeHandler(sink);
    assert.strictEqual(disposed, 0);
    sink.close();
    assert.strictEqual(disposed, 1);
    memory.clear();
    assert.strictEqual(memory.getRecords().length, 0);
    assert.strictEqual(snapshot[0].message, 'one');
    const replacement = createMemoryHandler();

    logger.addHandler(replacement).info('replacement');
    assert.strictEqual(replacement.getRecords().length, 1);
    const bytes = Buffer.alloc(1024 * 1024);

    replacement.clear();
    const single = createMemoryHandler({ capacity: 1 });
    const buffered = new Logger({ handlers: [single] });

    buffered.info('large', bytes);
    const ownedSnapshot = single.getRecords();

    single.clear();
    assert.strictEqual(single.getRecords().length, 0);
    assert.strictEqual(ownedSnapshot[0].params[0].byteLength, 1024 * 1024);
    const affected = createMemoryHandler();

    new Logger({
      handlers: [
        function (request) {
          request.params.push('changed by an earlier handler');
        },
        affected
      ]
    }).info('shared');
    assert.strictEqual(affected.getRecords()[0].params[0], 'changed by an earlier handler');
    const calls = [];
    let nested;

    function second(request) {
      calls.push('second:' + request.message);
    }

    function first(request) {
      calls.push('first:' + request.message);
      nested.removeHandler(second);
      if (request.message === 'outer') nested.info('inner');
    }

    nested = new Logger({ handlers: [first, second] });
    nested.info('outer');
    assert.deepStrictEqual(calls, ['first:outer', 'first:inner', 'second:outer']);
  });

  return { label, scenarios: completed };
}

module.exports = { exercise, isolate, deliveryQueue, publicEvent };
if (require.main === module) {
  const api = process.env.GO_LOGS_REVIEW_ENTRY ? require(process.env.GO_LOGS_REVIEW_ENTRY) : require('go-logs');

  exercise(api, process.env.GO_LOGS_REVIEW_ENTRY || 'installed root').then(
    function (result) {
      console.log(JSON.stringify(result));
    },
    function (error) {
      console.error(error);
      process.exitCode = 1;
    }
  );
}
