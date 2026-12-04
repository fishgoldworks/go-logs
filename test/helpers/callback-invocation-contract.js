'use strict';

// Shared by source/bundle tests and installed consumers, including Node 8.0.0.
const assert = require('assert');

function shadow(callback, property, kind) {
  Object.defineProperty(
    callback,
    property,
    kind === 'throwing getter'
      ? {
          get: function () {
            throw new Error('must not read callback.' + property);
          }
        }
      : {
          value:
            kind === 'noncallable'
              ? null
              : function () {
                  return false;
                }
        }
  );

  return callback;
}

module.exports = function callbackInvocationContract(api, environment, check) {
  const stages = [
    'filter',
    'formatter',
    'handler',
    'factory',
    'wrapped-filter',
    'wrapped-formatter',
    'wrapped-handler'
  ];

  for (const kind of ['throwing getter', 'noncallable', 'redirecting']) {
    for (const stage of stages) {
      check(stage + ' invokes the callback with a ' + kind + ' own call property', function () {
        let calls = 0,
          received,
          original,
          forwarded;
        const message = { text: 'message' },
          replacement = { text: 'formatted' },
          parameter = { id: 1 };
        const annotation = Symbol('annotation');
        const capture = function (request) {
          forwarded = request;
        };

        const callback = shadow(
          function (request) {
            calls++;
            assert.strictEqual(this, logger);
            assert.strictEqual(arguments.length, stage === 'factory' ? 0 : 1);
            received = request;
            if (stage === 'factory') return { message: message, params: [parameter] };
            if (stage.indexOf('filter') !== -1) return true;
            if (stage.indexOf('formatter') !== -1) return replacement;

            return false; // Handler return values do not veto dispatch.
          },
          'call',
          kind
        );
        const logger = new api.Logger({
          context: { id: 'context' },
          filters: [
            function (request) {
              original = request;
              request[annotation] = parameter;

              return true;
            }
          ],
          handlers: [capture]
        });

        if (stage === 'filter') logger.addFilter(callback);
        if (stage === 'formatter') logger.setFormatter(callback);
        if (stage === 'handler') logger.clearHandlers().addHandler(callback).addHandler(capture);
        if (stage.indexOf('wrapped-') === 0) {
          const localStage = stage.slice('wrapped-'.length);
          const options = {};

          if (localStage !== 'handler') options[localStage] = callback;
          logger.clearHandlers().addHandler(api.createHandler(localStage === 'handler' ? callback : capture, options));
          if (localStage === 'handler') logger.addHandler(capture);
        }

        assert.strictEqual(
          stage === 'factory' ? logger.logLazy('info', callback) : logger.info(message, parameter),
          true
        );
        assert.strictEqual(calls, 1);
        assert.strictEqual(received, stage === 'factory' ? undefined : original);
        assert.strictEqual(forwarded.message, stage.indexOf('formatter') !== -1 ? replacement : message);
        assert.strictEqual(forwarded.params, original.params);
        assert.strictEqual(forwarded.params[0], parameter);
        assert.strictEqual(forwarded.level, api.LogLevel.INFO);
        assert.strictEqual(forwarded.timestamp, original.timestamp);
        assert.strictEqual(forwarded.context, original.context);
        assert.strictEqual(forwarded[annotation], parameter);
        assert.strictEqual(forwarded === original, stage.indexOf('formatter') === -1);
      });
    }

    for (const fallback of [false, true]) {
      check(
        'console ' + (fallback ? 'fallback' : 'selected') + ' output ignores a ' + kind + ' own apply property',
        function () {
          const previous = Object.getOwnPropertyDescriptor(environment, 'console');
          const message = { text: 'output' },
            parameter = { id: 1 };
          let calls = 0;
          const target = {};
          const output = shadow(
            function () {
              calls++;
              assert.strictEqual(this, target);
              assert.strictEqual(arguments.length, 2);
              assert.strictEqual(arguments[0], message);
              assert.strictEqual(arguments[1], parameter);
            },
            'apply',
            kind
          );

          target[fallback ? 'log' : 'info'] = output;
          Object.defineProperty(environment, 'console', {
            value: target,
            writable: true,
            enumerable: true,
            configurable: true
          });
          try {
            assert.strictEqual(new api.Logger({ handlers: [api.consoleHandler] }).info(message, parameter), true);
            assert.strictEqual(calls, 1);
          } finally {
            if (previous) Object.defineProperty(environment, 'console', previous);
            else delete environment.console;
          }
        }
      );
    }
  }

  for (const laterValue of ['undefined', 'null', 'throw']) {
    check('console capture ignores a later global value: ' + laterValue, function () {
      const previous = Object.getOwnPropertyDescriptor(environment, 'console');
      let reads = 0,
        outputs = 0,
        later = 0;
      const message = {},
        parameter = {};
      const target = {
        info: function (actualMessage, actualParameter) {
          assert.strictEqual(this, target);
          assert.strictEqual(arguments.length, 2);
          assert.strictEqual(actualMessage, message);
          assert.strictEqual(actualParameter, parameter);
          outputs++;
        }
      };

      try {
        Object.defineProperty(environment, 'console', {
          configurable: true,
          get: function () {
            if (++reads <= 2) return target;
            if (laterValue === 'throw') throw new Error('console was read after capture');

            return laterValue === 'null' ? null : undefined;
          }
        });
        const logger = new api.Logger({
          handlers: [
            api.consoleHandler,
            function () {
              later++;
            }
          ]
        });

        assert.strictEqual(logger.info(message, parameter), true);
        assert.strictEqual(outputs, 1);
        assert.strictEqual(later, 1);
      } finally {
        if (previous) Object.defineProperty(environment, 'console', previous);
        else delete environment.console;
      }
    });
  }

  for (const missing of [undefined, null]) {
    check('a console disappearing during capture leaves later handlers enabled: ' + String(missing), function () {
      const previous = Object.getOwnPropertyDescriptor(environment, 'console');
      let reads = 0,
        later = 0;
      const params = new Proxy([], {
        get: function () {
          assert.fail('parameters inspected without output');
        }
      });

      try {
        Object.defineProperty(environment, 'console', {
          configurable: true,
          get: function () {
            return ++reads === 1
              ? {
                  info: function () {
                    assert.fail('stale console used');
                  }
                }
              : missing;
          }
        });
        const logger = new api.Logger({
          handlers: [
            api.consoleHandler,
            function () {
              later++;
            }
          ]
        });

        assert.strictEqual(
          logger.logLazy('info', function () {
            return { message: 'entry', params: params };
          }),
          true
        );
        assert.strictEqual(later, 1);
      } finally {
        if (previous) Object.defineProperty(environment, 'console', previous);
        else delete environment.console;
      }
    });
  }

  for (const throwAt of [1, 2]) {
    check('console global getter errors propagate during read ' + throwAt, function () {
      const previous = Object.getOwnPropertyDescriptor(environment, 'console');
      const error = new Error('console getter');
      let reads = 0,
        later = 0;

      try {
        Object.defineProperty(environment, 'console', {
          configurable: true,
          get: function () {
            if (++reads === throwAt) throw error;

            return {
              info: function () {
                assert.fail('output after getter failure');
              }
            };
          }
        });
        const logger = new api.Logger({
          handlers: [
            api.consoleHandler,
            function () {
              later++;
            }
          ]
        });

        assert.throws(
          function () {
            logger.info('entry');
          },
          function (thrown) {
            return thrown === error;
          }
        );
        assert.strictEqual(later, 0);
      } finally {
        if (previous) Object.defineProperty(environment, 'console', previous);
        else delete environment.console;
      }
    });
  }

  for (const stage of stages) {
    check(stage + ' propagates the actual callback error unchanged', function () {
      const error = new Error('callback body');
      let calls = 0,
        later = 0;
      const callback = shadow(
        function () {
          calls++;
          throw error;
        },
        'call',
        'redirecting'
      );
      const logger = new api.Logger({
        handlers: [
          function () {
            later++;
          }
        ]
      });

      if (stage === 'filter') logger.addFilter(callback);
      if (stage === 'formatter') logger.setFormatter(callback);
      if (stage === 'handler') logger.addHandler(callback);
      if (stage.indexOf('wrapped-') === 0) {
        const localStage = stage.slice('wrapped-'.length);
        const options = {};

        if (localStage !== 'handler') options[localStage] = callback;
        logger.clearHandlers().addHandler(
          api.createHandler(
            localStage === 'handler'
              ? callback
              : function () {
                  later++;
                },
            options
          )
        );
      }

      logger.addHandler(function () {
        assert.fail('dispatch must stop at the failing callback');
      });
      assert.throws(
        function () {
          if (stage === 'factory') logger.logLazy('info', callback);
          else logger.info('entry');
        },
        function (thrown) {
          return thrown === error;
        }
      );
      assert.strictEqual(calls, 1);
      assert.strictEqual(later, stage === 'handler' ? 1 : 0);
    });
  }

  check('global/local transformations preserve provenance and output/record separation', function () {
    let output, local;
    const memory = api.createMemoryHandler();
    const logger = new api.Logger({
      transformers: [
        function (record) {
          return Object.assign({}, record, { message: 'global' });
        }
      ],
      handlers: [
        api.createOutputHandler(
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
              assert.strictEqual(this, logger);
              output = value;
              local = record;
            }
          }
        ),
        memory
      ]
    });

    assert.strictEqual(logger.info('private'), true);
    const shared = memory.getRecords()[0];

    assert.strictEqual(output, 'local');
    assert.strictEqual(shared.message, 'global');
    assert.strictEqual(local.level, shared.level);
    assert.strictEqual(local.timestamp, shared.timestamp);
    assert.strictEqual(Object.prototype.hasOwnProperty.call(local, 'timeStamp'), false);
  });
  check('retired own time keys reject in construction and full replacements without invoking getters', function () {
    let reads = 0;
    const input = Object.defineProperty({ timestamp: 1 }, 'timeStamp', {
      get: function () {
        reads++;
        throw Error('old getter');
      }
    });

    assert.throws(
      function () {
        api.LogRequest(input);
      },
      function (error) {
        return error.name === 'TypeError';
      }
    );
    const logger = new api.Logger({
      transformers: [
        function (record) {
          return Object.defineProperty(Object.assign({}, record), 'timeStamp', {
            get: function () {
              reads++;
              throw Error('old getter');
            }
          });
        }
      ]
    });

    assert.throws(
      function () {
        logger.info('x');
      },
      function (error) {
        return error.name === 'TypeError';
      }
    );
    assert.strictEqual(reads, 0);
  });
  for (const stage of ['transformer', 'filter', 'formatter', 'consume']) {
    check('output pipeline ' + stage + ' ignores shadowed call/apply properties', function () {
      let calls = 0;
      const callback = shadow(
        shadow(
          function (value) {
            calls++;
            assert.strictEqual(this, logger);

            return stage === 'filter' ? true : value;
          },
          'call',
          'throwing getter'
        ),
        'apply',
        'throwing getter'
      );
      const handler = api.createOutputHandler(
        stage === 'formatter'
          ? callback
          : function (r) {
              return r;
            },
        {
          transformers: [
            stage === 'transformer'
              ? callback
              : function (r) {
                  return r;
                }
          ],
          filter: stage === 'filter' ? callback : null,
          consume: stage === 'consume' ? callback : function () {}
        }
      );
      const logger = new api.Logger({ handlers: [handler] });

      assert.strictEqual(logger.info('x'), true);
      assert.strictEqual(calls, 1);
    });
  }

  check('disabled and rejected pipelines never inspect or invoke callbacks', function () {
    const fail = shadow(
      function () {
        assert.fail('callback should be gated');
      },
      'call',
      'throwing getter'
    );
    const logger = new api.Logger({ level: 'off', filters: [fail], formatter: fail, handlers: [fail] });

    assert.strictEqual(logger.info('disabled'), false);
    assert.strictEqual(logger.logLazy('info', fail), false);
    logger.setLevel('warn');
    assert.strictEqual(logger.info('below threshold'), false);
    assert.strictEqual(logger.logLazy('info', fail), false);
    assert.strictEqual(new api.Logger().logLazy('info', fail), false);
    const reject = shadow(
      function () {
        return false;
      },
      'call',
      'noncallable'
    );

    logger.setLevel('all').clearFilters().addFilter(reject);
    assert.strictEqual(logger.info('filtered'), false);
    const request = new api.LogRequest({ level: 'info', params: [] });

    for (const level of ['off', 'warn']) {
      assert.strictEqual(api.createHandler(fail, { level: level, filter: fail, formatter: fail })(request), undefined);
    }

    assert.strictEqual(api.createHandler(fail, { filter: reject, formatter: fail })(request), undefined);
  });
};
