'use strict';

// Serializable contract shared by fresh Node realms and real browser iframes.
// Keep this fixture compatible with the minimum consumer runtime, Node 8.0.0.
module.exports = function optionalCapabilitiesContract() {
  const methods = ['log', 'trace', 'debug', 'info', 'warn', 'error'];
  const cases = [
    { name: 'present' },
    { name: 'console deleted', console: 'deleted' },
    { name: 'console undefined', console: 'undefined' },
    { name: 'console null', console: 'null' },
    { name: 'console empty', console: 'empty' },
    { name: 'console methods noncallable', console: 'noncallable' },
    { name: 'globalThis deleted', globals: ['globalThis'] },
    { name: 'self deleted', globals: ['self'] },
    { name: 'globalThis and self deleted', globals: ['globalThis', 'self'] },
    { name: 'console and bootstrap globals deleted', console: 'deleted', globals: ['globalThis', 'self'] },
    { name: 'info and log deleted', missing: ['info', 'log'] },
    { name: 'info noncallable and log deleted', missing: ['log'], noncallable: ['info'] }
  ];

  methods.forEach(function (method) {
    cases.push({ name: method + ' deleted', missing: [method] });
    cases.push({ name: method + ' noncallable', noncallable: [method] });
  });
  // These constructors are not runtime dependencies. Preserve existing symbol
  // values even when their global constructor cannot be used by a consumer.
  const unused = ['Set', 'WeakMap', 'Symbol', 'BigInt', 'Proxy'];

  unused.forEach(function (name) {
    cases.push({ name: name + ' constructor deleted', globals: [name], libraryOnly: true });
  });
  cases.push({
    name: 'unused constructors and optional hosts deleted',
    libraryOnly: true,
    globals: unused.concat(['globalThis', 'self']),
    console: 'deleted'
  });

  function assert(value, message) {
    if (!value) throw Error(message);
  }

  function sameError(fn, expected) {
    let caught;

    try {
      fn();
    } catch (error) {
      caught = error;
    }

    assert(caught === expected, 'Callback/accessor error identity changed');
  }

  function configure(realm, scenario) {
    const calls = [];
    const symbol = realm.Symbol('context');
    const target = {};

    methods.forEach(function (name) {
      target[name] = function () {
        calls.push({ method: name, receiver: this, args: Array.prototype.slice.call(arguments) });
      };
    });
    (scenario.missing || []).forEach(function (name) {
      delete target[name];
    });
    (scenario.noncallable || []).forEach(function (name) {
      target[name] = {};
    });
    realm.console = target;
    if (scenario.console === 'deleted') delete realm.console;
    if (scenario.console === 'undefined') realm.console = undefined;
    if (scenario.console === 'null') realm.console = null;
    if (scenario.console === 'empty') realm.console = {};
    if (scenario.console === 'noncallable')
      methods.forEach(function (name) {
        target[name] = {};
      });
    (scenario.globals || []).forEach(function (name) {
      delete realm[name];
      assert(typeof realm[name] === 'undefined', name + ' was not removed before loading');
    });
    if (scenario.console === 'deleted' || scenario.console === 'undefined') {
      assert(typeof realm.console === 'undefined', 'console was not removed before loading');
    }

    return { calls: calls, symbol: symbol };
  }

  function check(api, realm, state) {
    assert(api.default === api, 'Default export identity changed');
    const LogLevel = api.LogLevel;

    assert(
      LogLevel.get('info') === LogLevel.INFO && LogLevel(LogLevel.INFO) === LogLevel.INFO,
      'LogLevel identity changed'
    );
    const payload = { body: 'unchanged' };
    const context = { nested: payload };

    context[state.symbol] = payload;
    const request = new api.LogRequest({ message: payload, params: payload, context: context });

    assert(api.LogRequest(request) === request, 'Request identity changed');
    assert(request.message === payload && request.params === payload, 'Payload was converted or replaced');
    assert(request.context[state.symbol] === payload && request.context.nested === payload, 'Context copying changed');
    assert(Object.isFrozen(request.context), 'Context is no longer frozen');
    const memory = api.createMemoryHandler({ capacity: 1 });
    let rendered, localRecord;
    const output = api.createOutputHandler(
      function (record) {
        return record.message;
      },
      {
        transformers: [
          function (record) {
            return Object.assign({}, record, { message: 'local' });
          }
        ],
        consume: function (value, record) {
          rendered = value;
          localRecord = record;
        }
      }
    );
    const transformed = new api.Logger({
      transformers: [
        function (record) {
          return Object.assign({}, record, { message: 'global' });
        }
      ],
      handlers: [memory, output]
    });

    assert(transformed.info(payload) === true, 'Transformer/output dispatch failed without optional capabilities');
    assert(
      rendered === 'local' && memory.getRecords()[0].message === 'global',
      'Local replacement leaked or output changed'
    );
    assert(localRecord.timestamp === memory.getRecords()[0].timestamp, 'Transform resampled the timestamp');
    assert(!Object.prototype.hasOwnProperty.call(localRecord, 'timeStamp'), 'Retired timestamp alias leaked');
    let receiver, received;
    const wrapped = api.createHandler(
      function (record) {
        receiver = this;
        received = record;
      },
      {
        formatter: function (record) {
          return record.message;
        }
      }
    );
    const logger = new api.Logger({ context: context, handlers: [wrapped, memory] });

    assert(api.Logger(logger) === logger, 'Logger factory identity changed');
    assert(logger.info(payload, payload) === true, 'Unrelated logging failed');
    assert(
      receiver === logger && received === memory.getRecords()[0],
      'Callback or unchanged-message identity changed'
    );
    assert(received.message === payload && received.params[0] === payload, 'Logging payload identity changed');
    const error = Error('callback sentinel');

    sameError(function () {
      new api.Logger({
        handlers: [
          function () {
            throw error;
          }
        ]
      }).info(payload);
    }, error);
    let factoryCalls = 0;

    logger.setLevel(LogLevel.WARN);
    assert(
      logger.logLazy(LogLevel.DEBUG, function () {
        factoryCalls++;

        return { message: payload };
      }) === false,
      'Lazy threshold changed'
    );
    assert(factoryCalls === 0, 'Rejected factory was invoked');
    assert(
      logger.logLazy(LogLevel.ERROR, function () {
        factoryCalls++;

        return { message: payload, params: [payload] };
      }) === true,
      'Lazy logging failed'
    );
    assert(factoryCalls === 1, 'Accepted factory call count changed');

    // Check every route, including fatal -> error and custom levels -> log.
    const routes = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'];

    routes.forEach(function (name) {
      const consoleTarget = realm.console;
      const selected = name === 'fatal' ? 'error' : name;
      const expected =
        consoleTarget && typeof consoleTarget[selected] === 'function'
          ? selected
          : consoleTarget && typeof consoleTarget.log === 'function'
            ? 'log'
            : null;
      const before = state.calls.length;

      assert(api[name](payload, payload) === true, 'Default handler dispatch result changed');
      assert(state.calls.length === before + (expected ? 1 : 0), 'Console dispatch count changed for ' + name);
      if (expected) {
        const call = state.calls[before];

        assert(
          call.method === expected && call.receiver === consoleTarget,
          'Console fallback/receiver changed for ' + name
        );
        assert(
          call.args.length === 2 && call.args[0] === payload && call.args[1] === payload,
          'Console arguments changed'
        );
      }
    });
    const consoleTarget = realm.console;
    const before = state.calls.length;

    assert(api.log(LogLevel(123, 'custom'), payload) === true, 'Custom level logging failed');
    assert(
      state.calls.length === before + (consoleTarget && typeof consoleTarget.log === 'function' ? 1 : 0),
      'Custom level fallback changed'
    );

    // Installing a console later must work: handlers cannot cache an absent host.
    let lateCall;
    const later = {
      log: function () {
        lateCall = { receiver: this, args: arguments };
      }
    };

    realm.console = later;
    assert(api.info(payload, payload) === true, 'Late console dispatch failed');
    assert(
      lateCall && lateCall.receiver === later && lateCall.args[0] === payload && lateCall.args[1] === payload,
      'Late console installation was not observed'
    );
    later.info = function () {
      throw error;
    };

    sameError(function () {
      api.info(payload);
    }, error);
    Object.defineProperty(later, 'info', {
      configurable: true,
      get: function () {
        throw error;
      }
    });
    sameError(function () {
      api.info(payload);
    }, error);
  }

  return { cases: cases, configure: configure, check: check };
};
