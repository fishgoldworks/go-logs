'use strict';

// This consumer intentionally uses only syntax and built-ins available in Node 8.0.0.
const assert = require('assert');

const publicNames = [
  'Logger',
  'defaultLogger',
  'LogLevel',
  'LogRequest',
  'isLevelEnabled',
  'log',
  'trace',
  'debug',
  'info',
  'warn',
  'error',
  'fatal',
  'logLazy',
  'consoleHandler',
  'createHandler',
  'createMemoryHandler',
  'createOutputHandler',
  'createAsyncDelivery'
];

function checkContext(api) {
  const symbol = Symbol('context');
  const hidden = Symbol('hidden');
  const reads = [];
  const source = Object.create(null);

  Object.defineProperty(source, '__proto__', { value: 'ordinary data', enumerable: true });
  Object.defineProperty(source, 'first', {
    enumerable: true,
    configurable: true,
    get: function () {
      reads.push('first');
      delete source.removed;
      source.added = 'too late';

      return 'captured';
    }
  });
  source.removed = 'removed before its turn';
  source[symbol] = 'symbol value';
  Object.defineProperty(source, hidden, { value: 'hidden' });
  const proxy = new Proxy(source, {
    ownKeys: function (target) {
      reads.push('keys');

      return Reflect.ownKeys(target);
    },
    getOwnPropertyDescriptor: function (target, key) {
      reads.push('descriptor:' + String(key));

      return Reflect.getOwnPropertyDescriptor(target, key);
    },
    get: function (target, key, receiver) {
      reads.push('get:' + String(key));

      return Reflect.get(target, key, receiver);
    }
  });
  const request = new api.LogRequest({ context: proxy });

  assert.strictEqual(Object.getPrototypeOf(request.context), Object.prototype);
  assert.strictEqual(request.context.__proto__, 'ordinary data');
  assert.strictEqual(request.context.first, 'captured');
  assert.strictEqual(request.context[symbol], 'symbol value');
  assert.strictEqual(Object.prototype.hasOwnProperty.call(request.context, 'removed'), false);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(request.context, 'added'), false);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(request.context, hidden), false);
  assert.strictEqual(Object.isFrozen(request.context), true);
  assert.deepStrictEqual(reads, [
    'keys',
    'descriptor:__proto__',
    'get:__proto__',
    'descriptor:first',
    'get:first',
    'first',
    'descriptor:removed',
    'descriptor:Symbol(context)',
    'get:Symbol(context)',
    'descriptor:Symbol(hidden)'
  ]);

  let getterReads = 0;
  const frozen = Object.freeze({
    get id() {
      getterReads++;

      return getterReads;
    }
  });
  const parent = new api.Logger({ context: frozen });
  const records = [];
  const child = parent.withContext({ id: 10, extra: true, [symbol]: 'child' }).addHandler(function (record) {
    records.push(record);
  });

  child.info('one');
  child.info('two');
  parent
    .addHandler(function (record) {
      records.push(record);
    })
    .info('parent');
  assert.strictEqual(getterReads, 1);
  assert.strictEqual(records[0].context, records[1].context);
  assert.strictEqual(records[0].context.id, 10);
  assert.strictEqual(records[0].context[symbol], 'child');
  assert.strictEqual(records[2].context.id, 1);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(records[2].context, 'extra'), false);
}

function checkApi(api) {
  require('../helpers/callback-invocation-contract')(api, global, function (name, check) {
    try {
      check();
    } catch (error) {
      error.message = name + ': ' + error.message;
      throw error;
    }
  });
  assert.deepStrictEqual(Object.keys(api).sort(), publicNames.slice().sort());
  assert.strictEqual(api.default, api);
  assert.strictEqual(Object.prototype.propertyIsEnumerable.call(api, 'default'), false);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(api, 'Level'), false);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(api.Logger, 'Level'), false);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(api.Logger, 'LogLevel'), false);
  for (const retired of ['Level', 'Level.js', 'src/Level', 'src/Level.js']) {
    assert.throws(
      function () {
        require.resolve('go-logs/' + retired);
      },
      function (error) {
        return error.code === 'MODULE_NOT_FOUND' || error.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED';
      }
    );
  }

  const LogLevel = api.LogLevel;

  assert.strictEqual(LogLevel.get('warn'), LogLevel.WARN);
  assert.strictEqual(LogLevel.get('400'), LogLevel.WARN);
  assert.strictEqual(LogLevel.above('300'), LogLevel.WARN);
  assert.strictEqual(LogLevel.below(LogLevel.INFO), LogLevel.DEBUG);
  assert.strictEqual(LogLevel('350').value, 350);
  assert.throws(function () {
    LogLevel(Infinity);
  }, TypeError);
  assert.strictEqual(LogLevel.get('WARN'), undefined);

  const order = [];
  const records = [];
  const message = { text: 'message' };
  const parameter = { id: 1 };
  const logger = new api.Logger({
    name: 'consumer',
    level: 'warn',
    filters: [
      function (request) {
        assert.strictEqual(this, logger);
        order.push('filter:' + request.message.text);

        return true;
      }
    ],
    formatter: function (request) {
      assert.strictEqual(this, logger);
      order.push('format');

      return request.message.text.toUpperCase();
    },
    handlers: [
      function (request) {
        assert.strictEqual(this, logger);
        order.push('handle');
        records.push(request);
      }
    ]
  });

  assert.strictEqual(logger.info(message), false);
  assert.strictEqual(logger.isLevelEnabled('warn'), true);
  assert.strictEqual(logger.log('400', message, parameter, null), true);
  assert.deepStrictEqual(order, ['filter:message', 'format', 'handle']);
  assert.strictEqual(records[0].message, 'MESSAGE');
  assert.deepStrictEqual(records[0].params, [parameter, null]);
  assert.strictEqual(records[0].loggerName, 'consumer');
  assert.strictEqual(records[0].level, LogLevel.WARN);
  assert.strictEqual(typeof records[0].timestamp, 'number');
  assert.throws(function () {
    records[0].message = 'changed';
  }, TypeError);

  const reentrant = [];
  const nested = new api.Logger();

  nested
    .addHandler(function (request) {
      reentrant.push('first:' + request.message);
      if (request.message === 'outer') {
        nested.clearHandlers().addHandler(function (inner) {
          reentrant.push('new:' + inner.message);
        });
        nested.info('inner');
      }
    })
    .addHandler(function (request) {
      reentrant.push('second:' + request.message);
    });
  nested.info('outer');
  assert.deepStrictEqual(reentrant, ['first:outer', 'new:inner', 'second:outer']);
  checkContext(api);

  let factories = 0;
  const memory = api.createMemoryHandler({ capacity: 2 });
  const lazy = new api.Logger({ level: 'warn', handlers: [memory] });

  function factory() {
    assert.strictEqual(this, lazy);
    factories++;

    return { message: 'lazy', params: [parameter] };
  }

  assert.strictEqual(lazy.logLazy('info', factory), false);
  assert.strictEqual(factories, 0);
  assert.strictEqual(lazy.logLazy('warn', factory), true);
  assert.strictEqual(factories, 1);
  const first = memory.getRecords()[0];

  assert.strictEqual(first.message, 'lazy');
  assert.strictEqual(first.params[0], parameter);
  lazy.warn('second');
  const snapshot = memory.getRecords();

  lazy.error('third');
  assert.deepStrictEqual(
    memory.getRecords().map(function (record) {
      return record.message;
    }),
    ['second', 'third']
  );
  assert.strictEqual(snapshot[0], first);
  memory.clear();
  assert.deepStrictEqual(memory.getRecords(), []);
  assert.strictEqual(snapshot.length, 2);

  const local = [];
  const raw = [];
  const destination = api.createHandler(
    function (request) {
      local.push(request);
    },
    {
      level: 'warn',
      filter: function (request) {
        return request.message !== 'skip';
      },
      formatter: function (request) {
        return 'local:' + request.message;
      }
    }
  );
  const fanout = new api.Logger({
    handlers: [
      destination,
      function (request) {
        raw.push(request);
      }
    ]
  });

  fanout.info('low');
  fanout.warn('skip');
  fanout.error('accepted', parameter);
  assert.strictEqual(local.length, 1);
  assert.strictEqual(local[0].message, 'local:accepted');
  assert.strictEqual(local[0].params[0], parameter);
  assert.deepStrictEqual(
    raw.map(function (request) {
      return request.message;
    }),
    ['low', 'skip', 'accepted']
  );

  const annotationSymbol = Symbol('annotation');
  let annotatedRecord,
    annotationReads = 0;

  new api.Logger({
    filters: [
      function (request) {
        request.correlationId = 'REQ-42';
        Object.defineProperty(request, annotationSymbol, { value: 'hidden metadata', enumerable: false });
        Object.defineProperty(request, 'derived', {
          get: function () {
            annotationReads++;

            return this.message;
          }
        });

        return true;
      }
    ],
    formatter: function (request) {
      return 'global:' + request.message;
    },
    handlers: [
      api.createHandler(
        function (request) {
          annotatedRecord = request;
        },
        {
          formatter: function (request) {
            return 'local:' + request.message;
          }
        }
      )
    ]
  }).info('event');
  assert.strictEqual(annotatedRecord.correlationId, 'REQ-42');
  assert.strictEqual(annotatedRecord[annotationSymbol], 'hidden metadata');
  assert.strictEqual(Object.getOwnPropertyDescriptor(annotatedRecord, annotationSymbol).writable, false);
  assert.strictEqual(annotationReads, 0);
  assert.strictEqual(annotatedRecord.derived, 'local:global:event');
  assert.strictEqual(annotationReads, 1);

  const singleton = api.defaultLogger;

  singleton.clearHandlers().clearFilters().setFormatter(null).setLevel('all');
  const facade = [];

  singleton.addHandler(function (request) {
    facade.push(request);
  });
  const detached = api.info;

  assert.strictEqual(detached('facade'), true);
  assert.strictEqual(api.isLevelEnabled('info'), true);
  assert.strictEqual(facade[0].message, 'facade');
  singleton.clearHandlers();

  let thenReads = 0;
  let observed = 0;
  const rejection = new Error('consumer thenable');
  const thenable = {
    get then() {
      thenReads++;

      return function (resolve, reject) {
        assert.strictEqual(this, thenable);
        observed++;
        reject(rejection);
      };
    }
  };
  const asyncLogger = new api.Logger({
    handlers: [
      function () {
        return thenable;
      }
    ]
  });

  assert.throws(function () {
    asyncLogger.info('reject');
  }, /handler must be synchronous/);
  assert.strictEqual(thenReads, 1);
  assert.strictEqual(observed, 0);

  return require('../helpers/async-delivery-contract')
    .run(api)
    .then(function () {
      assert.strictEqual(thenReads, 1);
      assert.strictEqual(observed, 1);
    });
}

function run() {
  const api = require('go-logs');

  assert.strictEqual(require('go-logs/index'), api);
  assert.strictEqual(require('go-logs/index.js'), api);
  for (const name of [
    'Logger',
    'LogLevel',
    'LogRequest',
    'consoleHandler',
    'createHandler',
    'createMemoryHandler',
    'createOutputHandler',
    'createAsyncDelivery'
  ]) {
    const specifier = 'go-logs/src/' + name;

    assert.strictEqual(require(specifier), api[name]);
    assert.strictEqual(require(specifier + '.js'), api[name]);
  }

  for (const name of ['go-logs', 'go-logs.min']) {
    const specifier = 'go-logs/dist/' + name;

    assert.strictEqual(require(specifier), require(specifier + '.js'));
  }

  require.resolve('go-logs/dist/go-logs.js.map');
  require.resolve('go-logs/dist/go-logs.min.js.map');
  const entries = ['go-logs', 'go-logs/dist/go-logs.js', 'go-logs/dist/go-logs.min.js'];

  return Promise.all(
    entries.map(function (entry) {
      return checkApi(require(entry));
    })
  ).then(function () {
    console.log('CommonJS source, subpaths and readable/minified consumers passed on ' + process.version + '.');
  });
}

module.exports = { checkApi: checkApi, checkContext: checkContext, run: run };
if (require.main === module) {
  process.on('unhandledRejection', function (error) {
    console.error((error && error.stack) || error);
    process.exitCode = 1;
  });
  Promise.resolve()
    .then(function () {
      return run();
    })
    .catch(function (error) {
      console.error(error.stack);
      process.exitCode = 1;
    });
}
