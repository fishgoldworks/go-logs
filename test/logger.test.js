'use strict';

var assert = require('node:assert/strict');
var { describe: suite, it: test, beforeEach: setup } = require('node:test');

var Logger = require('../src/Logger');
const defaultLogger = require('../src/defaultLogger');
var LogLevel = require('../src/LogLevel');
var LogRequest = require('../src/LogRequest');

suite('Logger', function () {
  function newLogs() {
    return {
      all: [],
      trace: [],
      debug: [],
      info: [],
      warn: [],
      error: [],
      fatal: []
    };
  }

  function newHandler() {
    var logs = newLogs();

    var handler = function (req) {
      assert(req instanceof LogRequest);

      var args = [req.message].concat(req.params);

      logs.all.push(args);

      var level = req.level;

      if (level !== LogLevel.ALL) {
        var key = level.name || level.value;

        if (logs[key] == null) {
          logs[key] = [];
        }

        logs[key].push(args);
      }
    };

    handler.logs = logs;

    return handler;
  }

  var logger0, logger, logs, logs2, data, data1, data2, data3, data4;

  var filter1 = function (req) {
    assert(req instanceof LogRequest);

    return typeof req.message === 'string';
  };

  var filter2 = function (req) {
    assert(req instanceof LogRequest);

    return typeof req.params[0] === 'number';
  };

  var formatter = function (req) {
    return '!' + req.message + req.params;
  };

  var fn = function () {};

  setup(function () {
    logger0 = new Logger();
    logger = null;
    data = null;
    logs = null;

    // only 1 handler
    data1 = {
      arg: {
        name: 'logger1',
        level: LogLevel.ALL,
        handlers: [newHandler()]
      }
    };

    data1.logger = new Logger(data1.arg);

    // 1 filter and 1 handler
    data2 = {
      arg: {
        name: 'logger2',
        level: LogLevel.DEBUG,
        filters: [filter1],
        handlers: [newHandler()]
      }
    };

    data2.logger = new Logger(data2.arg);

    // 1 filter, 1 handler and 1 formatter
    data3 = {
      arg: {
        name: 'logger3',
        level: LogLevel.INFO,
        filters: [filter1],
        handlers: [newHandler()],
        formatter: formatter
      }
    };

    data3.logger = new Logger(data3.arg);

    // 2 filters, 2 handlers and 1 formatter
    data4 = {
      arg: {
        name: 'logger4',
        level: LogLevel.WARN,
        filters: [filter1, filter2],
        handlers: [newHandler(), newHandler()],
        formatter: formatter
      }
    };

    data4.logger = new Logger(data4.arg);
  });

  suite('#datasets', function () {
    test('dataset1', function () {
      data = data1;

      assert.equal(data.arg.name, 'logger1');
      assert.equal(data.arg.level, LogLevel.ALL);
      assert.equal(data.arg.handlers.length, 1);
      assert.equal(typeof data.arg.handlers[0], 'function');
      assert.equal(data.arg.filters, undefined);
      assert.equal(data.arg.formatter, undefined);

      assert(data.logger instanceof Logger);
    });

    test('dataset2', function () {
      data = data2;

      assert.equal(data.arg.name, 'logger2');
      assert.equal(data.arg.level, LogLevel.DEBUG);
      assert.equal(data.arg.handlers.length, 1);
      assert.equal(typeof data.arg.handlers[0], 'function');
      assert.equal(data.arg.filters.length, 1);
      assert.equal(typeof data.arg.filters[0], 'function');
      assert.equal(data.arg.formatter, undefined);

      assert(data.logger instanceof Logger);
    });

    test('dataset3', function () {
      data = data3;

      assert.equal(data.arg.name, 'logger3');
      assert.equal(data.arg.level, LogLevel.INFO);
      assert.equal(data.arg.handlers.length, 1);
      assert.equal(typeof data.arg.handlers[0], 'function');
      assert.equal(data.arg.filters.length, 1);
      assert.equal(typeof data.arg.filters[0], 'function');
      assert.equal(typeof data.arg.formatter, 'function');

      assert(data.logger instanceof Logger);
    });

    test('dataset4', function () {
      data = data4;

      assert.equal(data.arg.name, 'logger4');
      assert.equal(data.arg.level, LogLevel.WARN);
      assert.equal(data.arg.handlers.length, 2);
      assert.equal(typeof data.arg.handlers[0], 'function');
      assert.equal(typeof data.arg.handlers[1], 'function');
      assert.equal(data.arg.filters.length, 2);
      assert.equal(typeof data.arg.filters[0], 'function');
      assert.equal(typeof data.arg.filters[1], 'function');
      assert.equal(typeof data.arg.formatter, 'function');

      assert(data.logger instanceof Logger);
    });
  });

  suite('#constructor', function () {
    test('no aruments', function () {
      assert.equal(logger0.getName(), null);
      assert.equal(logger0.getLevel(), LogLevel.ALL);
      assert.deepEqual(logger0.getAllFilters(), []);
      assert.deepEqual(logger0.getAllHandlers(), []);
    });

    test('nullish aruments', function () {
      logger = new Logger(undefined);
      assert.equal(logger.getName(), null);
      assert.equal(logger.getLevel(), LogLevel.ALL);
      assert.deepEqual(logger.getAllFilters(), []);
      assert.deepEqual(logger.getAllHandlers(), []);

      logger = new Logger(null);
      assert.equal(logger.getName(), null);
      assert.equal(logger.getLevel(), LogLevel.ALL);
      assert.deepEqual(logger.getAllFilters(), []);
      assert.deepEqual(logger.getAllHandlers(), []);
    });

    test('constructor options', function () {
      logger = new Logger({
        name: 'Foo',
        level: LogLevel.WARN,
        filters: [filter1, filter2],
        handlers: [console.log, console.warn],
        formatter: formatter
      });

      assert.equal(logger.getName(), 'Foo');
      assert.equal(logger.getLevel(), LogLevel.WARN);
      assert.deepEqual(logger.getAllFilters(), [filter1, filter2]);
      assert.deepEqual(logger.getAllHandlers(), [console.log, console.warn]);
      assert.equal(logger.getFormatter(), formatter);
    });

    test('copy constructor', function () {
      logger = data4.logger;

      var copy = new Logger(logger);

      assert.equal(copy.getName(), logger.getName());
      assert.equal(copy.getLevel(), logger.getLevel());
      assert.deepEqual(copy.getAllFilters(), logger.getAllFilters());
      assert.deepEqual(copy.getAllHandlers(), logger.getAllHandlers());
      assert.equal(copy.getFormatter(), logger.getFormatter());
    });

    test('with no new operator', function () {
      assert.equal(logger0, Logger(logger0));
      assert.equal(data1.logger, Logger(data1.logger));
      assert.equal(data2.logger, Logger(data2.logger));
      assert.equal(data3.logger, Logger(data3.logger));
      assert.equal(data4.logger, Logger(data4.logger));
      assert(Logger({}) instanceof Logger);
    });

    test('exception', function () {
      assert.throws(function () {
        new Logger(false);
      }, TypeError);
    });
  });

  suite('#getName', function () {
    test('default', function () {
      assert.equal(new Logger().getName(), null);
    });

    test('set via constructor', function () {
      assert.equal(new Logger({ name: 'foo' }).getName(), 'foo');
    });

    test('set via copy constructor', function () {
      assert.equal(new Logger(new Logger({ name: 'foo' })).getName(), 'foo');
    });

    test('set via setter', function () {
      logger0.setName('foo');

      assert.equal(logger0.getName(), 'foo');
    });
  });

  suite('#setName', function () {
    test('nullish', function () {
      logger0.setName();
      assert.equal(logger0.getName(), null);

      logger0.setName(undefined);
      assert.equal(logger0.getName(), null);

      logger0.setName(null);
      assert.equal(logger0.getName(), null);
    });

    test('string', function () {
      logger0.setName('');
      assert.equal(logger0.getName(), '');

      logger0.setName('foo');
      assert.equal(logger0.getName(), 'foo');
    });

    test('non-string', function () {
      logger0.setName(1);
      assert.equal(logger0.getName(), '1');

      logger0.setName(false);
      assert.equal(logger0.getName(), 'false');
    });
  });

  suite('#getLevel', function () {
    test('default', function () {
      assert.equal(new Logger().getLevel(), LogLevel.ALL);
    });

    test('set via constructor', function () {
      assert.equal(new Logger({ level: LogLevel.DEBUG }).getLevel(), LogLevel.DEBUG);
    });

    test('set via copy constructor', function () {
      assert.equal(new Logger(new Logger({ level: LogLevel.DEBUG })).getLevel(), LogLevel.DEBUG);
    });

    test('set via setter', function () {
      logger0.setLevel(LogLevel.DEBUG);
      assert.equal(logger0.getLevel(), LogLevel.DEBUG);
    });
  });

  suite('#setLevel', function () {
    test('using value', function () {
      logger0.setLevel(LogLevel.INFO.value);
      assert.equal(logger0.getLevel(), LogLevel.INFO);

      logger0.setLevel(LogLevel.WARN.value);
      assert.equal(logger0.getLevel(), LogLevel.WARN);
    });

    test('using name', function () {
      logger0.setLevel(LogLevel.INFO.name);
      assert.equal(logger0.getLevel(), LogLevel.INFO);

      logger0.setLevel(LogLevel.WARN.name);
      assert.equal(logger0.getLevel(), LogLevel.WARN);
    });

    test('using constant object', function () {
      logger0.setLevel(LogLevel.INFO);
      assert.equal(logger0.getLevel(), LogLevel.INFO);

      logger0.setLevel(LogLevel.WARN);
      assert.equal(logger0.getLevel(), LogLevel.WARN);
    });

    test('custom levels', function () {
      logger0.setLevel(123);
      assert.equal(logger0.getLevel().value, 123);

      logger0.setLevel(456);
      assert.equal(logger0.getLevel().value, 456);
    });
  });

  suite('#getAllHandlers', function () {
    test('0 handlers', function () {
      assert.deepEqual(logger0.getAllHandlers(), []);
    });

    test('1 handler', function () {
      assert.deepEqual(data1.logger.getAllHandlers(), data1.arg.handlers);
    });

    test('2 handlers', function () {
      assert.deepEqual(data4.logger.getAllHandlers(), data4.arg.handlers);
    });
  });

  suite('#addHandler', function () {
    var handler1, handler2;

    test('1 handler', function () {
      handler1 = newHandler();

      assert.deepEqual(logger0.getAllHandlers(), []);
      logger0.addHandler(handler1);
      assert.deepEqual(logger0.getAllHandlers(), [handler1]);
    });

    test('2 handlers - unique', function () {
      handler1 = newHandler();
      handler2 = newHandler();

      assert.deepEqual(logger0.getAllHandlers(), []);
      logger0.addHandler(handler1);
      logger0.addHandler(handler2);
      assert.deepEqual(logger0.getAllHandlers(), [handler1, handler2]);
    });

    test('2 handlers - same', function () {
      handler1 = newHandler();

      assert.deepEqual(logger0.getAllHandlers(), []);
      logger0.addHandler(handler1);
      logger0.addHandler(handler1);
      assert.deepEqual(logger0.getAllHandlers(), [handler1, handler1]);
    });

    test('exceptions', function () {
      assert.throws(function () {
        logger0.addHandler(null);
      }, TypeError);

      assert.throws(function () {
        logger0.addHandler(0);
      }, TypeError);
    });
  });

  suite('#removeHandler', function () {
    test('null', function () {
      logger = data1.logger;

      assert.equal(logger.getAllHandlers().length, 1);
      logger.removeHandler(null);
      assert.equal(logger.getAllHandlers().length, 1);
    });

    test('non-existent', function () {
      logger = data1.logger;

      assert.equal(logger.getAllHandlers().length, 1);
      logger.removeHandler(function () {});
      assert.equal(logger.getAllHandlers().length, 1);
    });

    test('1 handler', function () {
      data = data1;
      logger = data.logger;

      assert.equal(logger.getAllHandlers().length, 1);
      logger.removeHandler(data.arg.handlers[0]);
      assert.deepEqual(logger.getAllHandlers(), []);

      logger.removeHandler(data.arg.handlers[0]);
      assert.deepEqual(logger.getAllHandlers(), []);
    });

    test('2 handlers', function () {
      data = data4;
      logger = data.logger;

      assert.equal(logger.getAllHandlers().length, 2);
      logger.removeHandler(data.arg.handlers[0]);
      assert.deepEqual(logger.getAllHandlers(), [data.arg.handlers[1]]);

      logger.removeHandler(data.arg.handlers[1]);
      assert.deepEqual(logger.getAllHandlers(), []);

      logger.removeHandler(data.arg.handlers[0]);
      logger.removeHandler(data.arg.handlers[1]);
      assert.deepEqual(logger.getAllHandlers(), []);
    });
  });

  suite('#clearHandlers', function () {
    test('0 handlers', function () {
      assert.deepEqual(logger0.getAllHandlers(), []);
      logger0.clearHandlers();
      assert.deepEqual(logger0.getAllHandlers(), []);
    });

    test('1 handler', function () {
      logger = data1.logger;

      assert.equal(logger.getAllHandlers().length, 1);
      logger.clearHandlers();
      assert.deepEqual(logger.getAllHandlers(), []);
    });

    test('2 handlers', function () {
      logger = data4.logger;

      assert.equal(logger.getAllHandlers().length, 2);
      logger.clearHandlers();
      assert.deepEqual(logger.getAllHandlers(), []);
    });
  });

  suite('#getAllFilters', function () {
    test('no filter', function () {
      assert.deepEqual(logger0.getAllFilters(), []);
    });

    test('with 1 filter', function () {
      assert.deepEqual(data2.logger.getAllFilters(), data2.arg.filters);
    });

    test('with 2 filters', function () {
      assert.deepEqual(data4.logger.getAllFilters(), data4.arg.filters);
    });
  });

  suite('#addFilter', function () {
    var filter1 = function () {},
      filter2 = function () {};

    test('1 filter', function () {
      assert.deepEqual(logger0.getAllFilters(), []);

      logger0.addFilter(filter1);
      assert.deepEqual(logger0.getAllFilters(), [filter1]);
    });

    test('2 filters', function () {
      assert.deepEqual(logger0.getAllFilters(), []);

      logger0.addFilter(filter1);
      logger0.addFilter(filter2);
      assert.deepEqual(logger0.getAllFilters(), [filter1, filter2]);
    });

    test('exceptions', function () {
      assert.throws(function () {
        logger0.addFilter(null);
      }, TypeError);

      assert.throws(function () {
        logger0.addFilter(1);
      }, TypeError);
    });
  });

  suite('#removeFilter', function () {
    test('null', function () {
      logger0.removeFilter(null);
      assert.deepEqual(logger0.getAllFilters(), []);
    });

    test('non-existent', function () {
      logger = data2.logger;

      assert.equal(logger.getAllFilters().length, 1);
      logger.removeFilter(function () {});
      assert.equal(logger.getAllFilters().length, 1);
    });

    test('1 filter', function () {
      logger = data2.logger;

      assert.equal(logger.getAllFilters().length, 1);
      logger.removeFilter(data2.arg.filters[0]);
      assert.deepEqual(logger.getAllFilters(), []);
    });

    test('2 filters', function () {
      data = data4;
      logger = data.logger;

      assert.equal(logger.getAllFilters().length, 2);
      logger.removeFilter(data.arg.filters[0]);
      assert.deepEqual(logger.getAllFilters(), [data.arg.filters[1]]);

      logger.removeFilter(data.arg.filters[1]);
      assert.deepEqual(logger.getAllFilters(), []);
    });
  });

  suite('#clearFilters', function () {
    test('0 filters', function () {
      assert.deepEqual(logger0.getAllFilters(), []);
      logger0.clearFilters();
      assert.deepEqual(logger0.getAllFilters(), []);
    });

    test('1 filter', function () {
      logger = data2.logger;

      assert.equal(logger.getAllFilters().length, 1);
      logger.clearFilters();
      assert.deepEqual(logger.getAllFilters(), []);
    });

    test('2 filters', function () {
      logger = data4.logger;

      assert.equal(logger.getAllFilters().length, 2);
      logger.clearFilters();
      assert.deepEqual(logger.getAllFilters(), []);
    });
  });

  suite('#getFormatter', function () {
    test('no formatter', function () {
      assert.equal(logger0.getFormatter(), null);
    });

    test('with formatter', function () {
      assert.equal(data3.logger.getFormatter(), data3.arg.formatter);
      assert.equal(data4.logger.getFormatter(), data4.arg.formatter);
    });
  });

  suite('#setFormatter', function () {
    test('nullish', function () {
      logger0.setFormatter();
      assert.equal(logger0.getFormatter(), null);

      logger0.setFormatter(undefined);
      assert.equal(logger0.getFormatter(), null);

      logger0.setFormatter(null);
      assert.equal(logger0.getFormatter(), null);
    });

    test('function', function () {
      var formatter = function () {};

      logger0.setFormatter(formatter);
      assert.equal(logger0.getFormatter(), formatter);
    });

    test('exceptions', function () {
      assert.throws(function () {
        logger0.setFormatter(0);
      }, TypeError);
    });
  });

  suite('#log', function () {
    test('no handler', function () {
      logger0.log(LogLevel.ALL);
      logger0.log(LogLevel.TRACE);
      logger0.log(LogLevel.DEBUG);
      logger0.log(LogLevel.INFO);
      logger0.log(LogLevel.WARN);
      logger0.log(LogLevel.ERROR);
      logger0.log(LogLevel.FATAL);
    });

    test('1 handler only', function () {
      logger = data1.logger;
      logs = data1.arg.handlers[0].logs;

      var emptyLogs = newLogs();

      // not logged
      logger.setLevel(LogLevel.OFF);

      assert.deepEqual(logs, emptyLogs);
      logger.log(LogLevel.ALL, '1');
      assert.deepEqual(logs, emptyLogs);

      // not logged
      logger.setLevel(LogLevel.INFO);

      logger.log(LogLevel.DEBUG, '1');
      assert.deepEqual(logs, emptyLogs);

      // logged
      logger.log(LogLevel.INFO, '1');
      assert.deepEqual(logs.info, [['1']]);

      // logged
      logger.log(LogLevel.INFO, '2', 1);
      assert.deepEqual(logs.all, [['1'], ['2', 1]]);
      assert.deepEqual(logs.trace, []);
      assert.deepEqual(logs.debug, []);
      assert.deepEqual(logs.info, [['1'], ['2', 1]]);
      assert.deepEqual(logs.warn, []);
      assert.deepEqual(logs.error, []);
      assert.deepEqual(logs.fatal, []);

      // logged
      logger.log(LogLevel.WARN, '3', 1, 2);
      assert.deepEqual(logs.all, [['1'], ['2', 1], ['3', 1, 2]]);
      assert.deepEqual(logs.trace, []);
      assert.deepEqual(logs.debug, []);
      assert.deepEqual(logs.info, [['1'], ['2', 1]]);
      assert.deepEqual(logs.warn, [['3', 1, 2]]);
      assert.deepEqual(logs.error, []);
      assert.deepEqual(logs.fatal, []);
    });

    test('1 handler only - different message types', function () {
      logger = data1.logger;
      logs = data1.arg.handlers[0].logs;

      logger.log(LogLevel.DEBUG, ' Abc ');
      assert.deepEqual(logs.debug, [[' Abc ']]);

      logger.log(LogLevel.DEBUG, 123);
      assert.deepEqual(logs.debug, [[' Abc '], [123]]);

      logger.log(LogLevel.DEBUG, false);
      assert.deepEqual(logs.debug, [[' Abc '], [123], [false]]);

      logger.log(LogLevel.DEBUG, undefined);
      assert.deepEqual(logs.debug, [[' Abc '], [123], [false], [undefined]]);

      logger.log(LogLevel.DEBUG, null);
      assert.deepEqual(logs.debug, [[' Abc '], [123], [false], [undefined], [null]]);

      logger.log(LogLevel.DEBUG, { name: 'Foo' });
      assert.deepEqual(logs.debug, [[' Abc '], [123], [false], [undefined], [null], [{ name: 'Foo' }]]);

      logger.log(LogLevel.DEBUG, ['One', 'Two', 'Three']);
      assert.deepEqual(logs.debug, [
        [' Abc '],
        [123],
        [false],
        [undefined],
        [null],
        [{ name: 'Foo' }],
        [['One', 'Two', 'Three']]
      ]);

      logger.log(LogLevel.DEBUG, fn);
      assert.deepEqual(logs.debug, [
        [' Abc '],
        [123],
        [false],
        [undefined],
        [null],
        [{ name: 'Foo' }],
        [['One', 'Two', 'Three']],
        [fn]
      ]);
    });

    test('1 handler only - using level objects', function () {
      logger = data1.logger;
      logs = data1.arg.handlers[0].logs;

      assert.deepEqual(logs.all, []);
      logger.log(LogLevel.ALL, '1');
      assert.deepEqual(logs.all, [['1']]);

      assert.deepEqual(logs.trace, []);
      logger.log(LogLevel.TRACE, '2');
      assert.deepEqual(logs.trace, [['2']]);

      assert.deepEqual(logs.debug, []);
      logger.log(LogLevel.DEBUG, '3');
      assert.deepEqual(logs.debug, [['3']]);

      assert.deepEqual(logs.info, []);
      logger.log(LogLevel.INFO, '4');
      assert.deepEqual(logs.info, [['4']]);

      assert.deepEqual(logs.warn, []);
      logger.log(LogLevel.WARN, '5');
      assert.deepEqual(logs.warn, [['5']]);

      assert.deepEqual(logs.error, []);
      logger.log(LogLevel.ERROR, '6');
      assert.deepEqual(logs.error, [['6']]);

      assert.deepEqual(logs.fatal, []);
      logger.log(LogLevel.FATAL, '7');
      assert.deepEqual(logs.fatal, [['7']]);

      assert.deepEqual(logs.all, [['1'], ['2'], ['3'], ['4'], ['5'], ['6'], ['7']]);
      assert.deepEqual(logs.trace, [['2']]);
      assert.deepEqual(logs.debug, [['3']]);
      assert.deepEqual(logs.info, [['4']]);
      assert.deepEqual(logs.warn, [['5']]);
      assert.deepEqual(logs.error, [['6']]);
      assert.deepEqual(logs.fatal, [['7']]);
    });

    test('1 handler only - using level values', function () {
      logger = data1.logger;
      logs = data1.arg.handlers[0].logs;

      assert.deepEqual(logs.all, []);
      logger.log(LogLevel.ALL.value, '1');
      assert.deepEqual(logs.all, [['1']]);

      assert.deepEqual(logs.trace, []);
      logger.log(LogLevel.TRACE.value, '2');
      assert.deepEqual(logs.trace, [['2']]);

      assert.deepEqual(logs.debug, []);
      logger.log(LogLevel.DEBUG.value, '3');
      assert.deepEqual(logs.debug, [['3']]);

      assert.deepEqual(logs.info, []);
      logger.log(LogLevel.INFO.value, '4');
      assert.deepEqual(logs.info, [['4']]);

      assert.deepEqual(logs.warn, []);
      logger.log(LogLevel.WARN.value, '5');
      assert.deepEqual(logs.warn, [['5']]);

      assert.deepEqual(logs.error, []);
      logger.log(LogLevel.ERROR.value, '6');
      assert.deepEqual(logs.error, [['6']]);

      assert.deepEqual(logs.fatal, []);
      logger.log(LogLevel.FATAL.value, '7');
      assert.deepEqual(logs.fatal, [['7']]);

      assert.deepEqual(logs.all, [['1'], ['2'], ['3'], ['4'], ['5'], ['6'], ['7']]);
      assert.deepEqual(logs.trace, [['2']]);
      assert.deepEqual(logs.debug, [['3']]);
      assert.deepEqual(logs.info, [['4']]);
      assert.deepEqual(logs.warn, [['5']]);
      assert.deepEqual(logs.error, [['6']]);
      assert.deepEqual(logs.fatal, [['7']]);
    });

    test('1 handler only - using level names', function () {
      logger = data1.logger;
      logs = data1.arg.handlers[0].logs;

      assert.deepEqual(logs.all, []);
      logger.log(LogLevel.ALL.name, '1');
      assert.deepEqual(logs.all, [['1']]);

      assert.deepEqual(logs.trace, []);
      logger.log(LogLevel.TRACE.name, '2');
      assert.deepEqual(logs.trace, [['2']]);

      assert.deepEqual(logs.debug, []);
      logger.log(LogLevel.DEBUG.name, '3');
      assert.deepEqual(logs.debug, [['3']]);

      assert.deepEqual(logs.info, []);
      logger.log(LogLevel.INFO.name, '4');
      assert.deepEqual(logs.info, [['4']]);

      assert.deepEqual(logs.warn, []);
      logger.log(LogLevel.WARN.name, '5');
      assert.deepEqual(logs.warn, [['5']]);

      assert.deepEqual(logs.error, []);
      logger.log(LogLevel.ERROR.name, '6');
      assert.deepEqual(logs.error, [['6']]);

      assert.deepEqual(logs.fatal, []);
      logger.log(LogLevel.FATAL.name, '7');
      assert.deepEqual(logs.fatal, [['7']]);

      assert.deepEqual(logs.all, [['1'], ['2'], ['3'], ['4'], ['5'], ['6'], ['7']]);
      assert.deepEqual(logs.trace, [['2']]);
      assert.deepEqual(logs.debug, [['3']]);
      assert.deepEqual(logs.info, [['4']]);
      assert.deepEqual(logs.warn, [['5']]);
      assert.deepEqual(logs.error, [['6']]);
      assert.deepEqual(logs.fatal, [['7']]);
    });

    test('1 handler only - using custom levels', function () {
      logger = data1.logger;
      logs = data1.arg.handlers[0].logs;

      assert.deepEqual(logs.all, []);
      assert.deepEqual(logs[111], undefined);

      assert(logger.log(111, '1'));
      assert.deepEqual(logs[111], [['1']]);

      assert(logger.log(111, '2', '3'));
      assert.deepEqual(logs[111], [['1'], ['2', '3']]);

      assert(logger.log(112, 1));
      assert.deepEqual(logs[112], [[1]]);

      assert(logger.log('112', 'abc'));
      assert.deepEqual(logs[112], [[1], ['abc']]);

      // falsy values
      assert(!logger.log(null, null));
      assert.deepEqual(logs.null, undefined);

      assert(!logger.log(undefined, undefined));
      assert.deepEqual(logs.undefined, undefined);

      assert(!logger.log(false, false));
      assert.deepEqual(logs.false, undefined);

      assert(!logger.log(Number.NaN, Number.NaN));
      assert.deepEqual(logs.NaN, undefined);

      assert(!logger.log('', ''));
      assert.deepEqual(logs[''], undefined);

      assert(!logger.log(0, 'off'));
      assert.deepEqual(logs[0], undefined);

      assert.deepEqual(logs.all, [['1'], ['2', '3'], [1], ['abc']]);
      assert.deepEqual(logs.trace, []);
      assert.deepEqual(logs.debug, []);
      assert.deepEqual(logs.info, []);
      assert.deepEqual(logs.warn, []);
      assert.deepEqual(logs.error, []);
      assert.deepEqual(logs.fatal, []);
    });

    test('1 handler, 1 filter, no formatter', function () {
      logger = data2.logger;
      logs = data2.arg.handlers[0].logs;

      // different levels
      assert.deepEqual(logs.all, []);
      logger.log(LogLevel.ALL, '1');
      assert.deepEqual(logs.all, []);

      assert.deepEqual(logs.trace, []);
      logger.log(LogLevel.TRACE, '2');
      assert.deepEqual(logs.trace, []);

      assert.deepEqual(logs.debug, []);
      logger.log(LogLevel.DEBUG, '3');
      assert.deepEqual(logs.debug, [['3']]);

      assert.deepEqual(logs.info, []);
      logger.log(LogLevel.INFO, '4');
      assert.deepEqual(logs.info, [['4']]);

      assert.deepEqual(logs.warn, []);
      logger.log(LogLevel.WARN, '5');
      assert.deepEqual(logs.warn, [['5']]);

      assert.deepEqual(logs.error, []);
      logger.log(LogLevel.ERROR, '6');
      assert.deepEqual(logs.error, [['6']]);

      assert.deepEqual(logs.fatal, []);
      logger.log(LogLevel.FATAL, '7');
      assert.deepEqual(logs.fatal, [['7']]);

      assert.deepEqual(logs.all, [['3'], ['4'], ['5'], ['6'], ['7']]);
      assert.deepEqual(logs.trace, []);
      assert.deepEqual(logs.debug, [['3']]);
      assert.deepEqual(logs.info, [['4']]);
      assert.deepEqual(logs.warn, [['5']]);
      assert.deepEqual(logs.error, [['6']]);
      assert.deepEqual(logs.fatal, [['7']]);

      // different types of messages
      logger.log(LogLevel.DEBUG, ' Abc ');
      assert.deepEqual(logs.debug, [['3'], [' Abc ']]);

      logger.log(LogLevel.DEBUG, 'One', 'Two', 'Three');
      assert.deepEqual(logs.debug, [['3'], [' Abc '], ['One', 'Two', 'Three']]);

      logger.log(LogLevel.DEBUG, 123);
      assert.deepEqual(logs.debug, [['3'], [' Abc '], ['One', 'Two', 'Three']]);

      logger.log(LogLevel.DEBUG, false);
      assert.deepEqual(logs.debug, [['3'], [' Abc '], ['One', 'Two', 'Three']]);

      logger.log(LogLevel.DEBUG, undefined);
      assert.deepEqual(logs.debug, [['3'], [' Abc '], ['One', 'Two', 'Three']]);

      logger.log(LogLevel.DEBUG, null);
      assert.deepEqual(logs.debug, [['3'], [' Abc '], ['One', 'Two', 'Three']]);

      logger.log(LogLevel.DEBUG, { name: 'Foo' });
      assert.deepEqual(logs.debug, [['3'], [' Abc '], ['One', 'Two', 'Three']]);

      logger.log(LogLevel.DEBUG, filter1);
      assert.deepEqual(logs.debug, [['3'], [' Abc '], ['One', 'Two', 'Three']]);
    });

    test('1 handler, 1 filter, 1 formatter', function () {
      logger = data3.logger;
      logs = data3.arg.handlers[0].logs;

      assert.deepEqual(logs.all, []);
      logger.log(LogLevel.ALL, '1');
      assert.deepEqual(logs.all, []);

      assert.deepEqual(logs.trace, []);
      logger.log(LogLevel.TRACE, '2');
      assert.deepEqual(logs.trace, []);

      assert.deepEqual(logs.debug, []);
      logger.log(LogLevel.DEBUG, '3');
      assert.deepEqual(logs.debug, []);

      assert.deepEqual(logs.info, []);
      logger.log(LogLevel.INFO, 4);
      assert.deepEqual(logs.info, []);
      logger.log(LogLevel.INFO, '4');
      assert.deepEqual(logs.info, [['!4']]);

      assert.deepEqual(logs.warn, []);
      logger.log(LogLevel.WARN, 5);
      assert.deepEqual(logs.warn, []);
      logger.log(LogLevel.WARN, '5');
      assert.deepEqual(logs.warn, [['!5']]);

      assert.deepEqual(logs.error, []);
      logger.log(LogLevel.ERROR, 6);
      assert.deepEqual(logs.error, []);
      logger.log(LogLevel.ERROR, '6');
      assert.deepEqual(logs.error, [['!6']]);

      assert.deepEqual(logs.fatal, []);
      logger.log(LogLevel.FATAL, 7);
      assert.deepEqual(logs.fatal, []);
      logger.log(LogLevel.FATAL, '7');
      assert.deepEqual(logs.fatal, [['!7']]);
      logger.log(LogLevel.FATAL, 'f', 8);
      assert.deepEqual(logs.fatal, [['!7'], ['!f8', 8]]);

      assert.deepEqual(logs.all, [['!4'], ['!5'], ['!6'], ['!7'], ['!f8', 8]]);
      assert.deepEqual(logs.trace, []);
      assert.deepEqual(logs.debug, []);
      assert.deepEqual(logs.info, [['!4']]);
      assert.deepEqual(logs.warn, [['!5']]);
      assert.deepEqual(logs.error, [['!6']]);
      assert.deepEqual(logs.fatal, [['!7'], ['!f8', 8]]);
    });

    test('2 handlers, 2 filters, 1 formatter', function () {
      logger = data4.logger;
      logs = data4.arg.handlers[0].logs;
      logs2 = data4.arg.handlers[1].logs;

      assert.deepEqual(logs.all, []);
      logger.log(LogLevel.ALL, 'Foo');
      assert.deepEqual(logs.all, []);
      logger.log(LogLevel.ALL, 'Foo', 1);
      assert.deepEqual(logs.all, []);

      assert.deepEqual(logs.trace, []);
      logger.log(LogLevel.TRACE, 'Foo');
      assert.deepEqual(logs.trace, []);
      logger.log(LogLevel.TRACE, 'Foo', 2);
      assert.deepEqual(logs.trace, []);

      assert.deepEqual(logs.debug, []);
      logger.log(LogLevel.DEBUG, 'Foo');
      assert.deepEqual(logs.debug, []);
      logger.log(LogLevel.DEBUG, 'Foo', 3);
      assert.deepEqual(logs.debug, []);

      assert.deepEqual(logs.info, []);
      logger.log(LogLevel.INFO, 'Foo');
      assert.deepEqual(logs.info, []);
      logger.log(LogLevel.INFO, 'Foo', 4);
      assert.deepEqual(logs.info, []);

      assert.deepEqual(logs.warn, []);
      logger.log(LogLevel.WARN, 'Foo');
      assert.deepEqual(logs.warn, []);
      logger.log(LogLevel.WARN, 'Foo', 5);
      assert.deepEqual(logs.warn, [['!Foo5', 5]]);

      assert.deepEqual(logs.error, []);
      logger.log(LogLevel.ERROR, 'Foo');
      assert.deepEqual(logs.error, []);
      logger.log(LogLevel.ERROR, 'Foo', 6);
      assert.deepEqual(logs.error, [['!Foo6', 6]]);

      assert.deepEqual(logs.fatal, []);
      logger.log(LogLevel.FATAL, 'Foo');
      assert.deepEqual(logs.fatal, []);
      logger.log(LogLevel.FATAL, 'Foo', 7);
      assert.deepEqual(logs.fatal, [['!Foo7', 7]]);
      logger.log(LogLevel.FATAL, 'Bar', 8);
      assert.deepEqual(logs.fatal, [
        ['!Foo7', 7],
        ['!Bar8', 8]
      ]);

      logger.log(LogLevel.FATAL, 'Cde', true);
      assert.deepEqual(logs.fatal, [
        ['!Foo7', 7],
        ['!Bar8', 8]
      ]);

      assert.deepEqual(logs.all, [
        ['!Foo5', 5],
        ['!Foo6', 6],
        ['!Foo7', 7],
        ['!Bar8', 8]
      ]);
      assert.deepEqual(logs.trace, []);
      assert.deepEqual(logs.debug, []);
      assert.deepEqual(logs.info, []);
      assert.deepEqual(logs.warn, [['!Foo5', 5]]);
      assert.deepEqual(logs.error, [['!Foo6', 6]]);
      assert.deepEqual(logs.fatal, [
        ['!Foo7', 7],
        ['!Bar8', 8]
      ]);

      assert.deepEqual(logs, logs2);
    });
  });

  function testLogs(logger, logs, level) {
    level = LogLevel.get(level);

    // prechecks
    assert.deepEqual(logs.all, []);
    assert.deepEqual(logs.trace, []);
    assert.deepEqual(logs.debug, []);
    assert.deepEqual(logs.info, []);
    assert.deepEqual(logs.warn, []);
    assert.deepEqual(logs.error, []);
    assert.deepEqual(logs.fatal, []);

    logger.setLevel(LogLevel.OFF);
    logger[level.name]('1');

    assert.deepEqual(logs.all, []);
    assert.deepEqual(logs.trace, []);
    assert.deepEqual(logs.debug, []);
    assert.deepEqual(logs.info, []);
    assert.deepEqual(logs.warn, []);
    assert.deepEqual(logs.error, []);
    assert.deepEqual(logs.fatal, []);

    logger.setLevel(LogLevel.above(level) || new LogLevel(LogLevel.FATAL.value + 1));
    logger[level.name]('1');

    assert.deepEqual(logs.all, []);
    assert.deepEqual(logs.trace, []);
    assert.deepEqual(logs.debug, []);
    assert.deepEqual(logs.info, []);
    assert.deepEqual(logs.warn, []);
    assert.deepEqual(logs.error, []);
    assert.deepEqual(logs.fatal, []);

    logger.setLevel(level);

    logger[level.name]('1');
    assert.deepEqual(logs[level.name], [['1']]);

    logger[level.name](' Abc ');
    assert.deepEqual(logs[level.name], [['1'], [' Abc ']]);

    logger[level.name]('One', 'Two', 'Three');
    assert.deepEqual(logs[level.name], [['1'], [' Abc '], ['One', 'Two', 'Three']]);

    logger[level.name](123);
    assert.deepEqual(logs[level.name], [['1'], [' Abc '], ['One', 'Two', 'Three'], [123]]);

    logger[level.name](false);
    assert.deepEqual(logs[level.name], [['1'], [' Abc '], ['One', 'Two', 'Three'], [123], [false]]);

    logger[level.name](undefined);
    assert.deepEqual(logs[level.name], [['1'], [' Abc '], ['One', 'Two', 'Three'], [123], [false], [undefined]]);

    logger[level.name](null);
    assert.deepEqual(logs[level.name], [
      ['1'],
      [' Abc '],
      ['One', 'Two', 'Three'],
      [123],
      [false],
      [undefined],
      [null]
    ]);

    logger[level.name]({ name: 'Foo' });
    assert.deepEqual(logs[level.name], [
      ['1'],
      [' Abc '],
      ['One', 'Two', 'Three'],
      [123],
      [false],
      [undefined],
      [null],
      [{ name: 'Foo' }]
    ]);

    logger[level.name](filter1);
    assert.deepEqual(logs[level.name], [
      ['1'],
      [' Abc '],
      ['One', 'Two', 'Three'],
      [123],
      [false],
      [undefined],
      [null],
      [{ name: 'Foo' }],
      [filter1]
    ]);

    assert.deepEqual(logs.all, [
      ['1'],
      [' Abc '],
      ['One', 'Two', 'Three'],
      [123],
      [false],
      [undefined],
      [null],
      [{ name: 'Foo' }],
      [filter1]
    ]);

    for (var name in logs) {
      if (name !== 'all' && name !== level.name) {
        assert.deepEqual(logs[name], []);
      }
    }
  }

  function testLogsWithFilter(logger, logs, level) {
    level = LogLevel.get(level);

    // precheck
    assert.deepEqual(logs.all, []);
    assert.deepEqual(logs.trace, []);
    assert.deepEqual(logs.debug, []);
    assert.deepEqual(logs.info, []);
    assert.deepEqual(logs.warn, []);
    assert.deepEqual(logs.error, []);
    assert.deepEqual(logs.fatal, []);

    logger.setLevel(LogLevel.OFF);
    logger[level.name]('a');

    assert.deepEqual(logs.all, []);
    assert.deepEqual(logs.trace, []);
    assert.deepEqual(logs.debug, []);
    assert.deepEqual(logs.info, []);
    assert.deepEqual(logs.warn, []);
    assert.deepEqual(logs.error, []);
    assert.deepEqual(logs.fatal, []);

    logger.setLevel(LogLevel.above(level) || new LogLevel(LogLevel.FATAL.value + 1));
    logger[level.name]('a');

    assert.deepEqual(logs.all, []);
    assert.deepEqual(logs.trace, []);
    assert.deepEqual(logs.debug, []);
    assert.deepEqual(logs.info, []);
    assert.deepEqual(logs.warn, []);
    assert.deepEqual(logs.error, []);
    assert.deepEqual(logs.fatal, []);

    logger.setLevel(level);

    // logged
    logger[level.name]('a');

    assert.deepEqual(logs, {
      all: [['a']],
      trace: [],
      debug: [],
      info: [],
      warn: [],
      error: [],
      fatal: [],
      [level.name]: [['a']]
    });

    // logged
    logger[level.name]('b', 2);

    assert.deepEqual(logs, {
      all: [['a'], ['b', 2]],
      trace: [],
      debug: [],
      info: [],
      warn: [],
      error: [],
      fatal: [],
      [level.name]: [['a'], ['b', 2]]
    });

    // not logged
    logger[level.name](1);

    assert.deepEqual(logs, {
      all: [['a'], ['b', 2]],
      trace: [],
      debug: [],
      info: [],
      warn: [],
      error: [],
      fatal: [],
      [level.name]: [['a'], ['b', 2]]
    });
  }

  function testLogsWithFilterFormatter(logger, logs, level) {
    level = LogLevel.get(level);

    // precheck
    assert.deepEqual(logs.all, []);
    assert.deepEqual(logs.trace, []);
    assert.deepEqual(logs.debug, []);
    assert.deepEqual(logs.info, []);
    assert.deepEqual(logs.warn, []);
    assert.deepEqual(logs.error, []);
    assert.deepEqual(logs.fatal, []);

    logger.setLevel(LogLevel.OFF);
    logger[level.name]('a'); // not logged

    assert.deepEqual(logs.all, []);
    assert.deepEqual(logs.trace, []);
    assert.deepEqual(logs.debug, []);
    assert.deepEqual(logs.info, []);
    assert.deepEqual(logs.warn, []);
    assert.deepEqual(logs.error, []);
    assert.deepEqual(logs.fatal, []);

    logger.setLevel(LogLevel.above(level) || new LogLevel(LogLevel.FATAL.value + 1));
    logger[level.name]('a'); // not logged

    assert.deepEqual(logs.all, []);
    assert.deepEqual(logs.trace, []);
    assert.deepEqual(logs.debug, []);
    assert.deepEqual(logs.info, []);
    assert.deepEqual(logs.warn, []);
    assert.deepEqual(logs.error, []);
    assert.deepEqual(logs.fatal, []);

    logger.setLevel(level);

    // logged
    logger[level.name]('Foo');

    assert.deepEqual(logs, {
      all: [['!Foo']],
      trace: [],
      debug: [],
      info: [],
      warn: [],
      error: [],
      fatal: [],
      [level.name]: [['!Foo']]
    });

    // logged
    logger[level.name]('Bar', 2);

    assert.deepEqual(logs, {
      all: [['!Foo'], ['!Bar2', 2]],
      trace: [],
      debug: [],
      info: [],
      warn: [],
      error: [],
      fatal: [],
      [level.name]: [['!Foo'], ['!Bar2', 2]]
    });

    // not logged
    logger[level.name](1);

    assert.deepEqual(logs, {
      all: [['!Foo'], ['!Bar2', 2]],
      trace: [],
      debug: [],
      info: [],
      warn: [],
      error: [],
      fatal: [],
      [level.name]: [['!Foo'], ['!Bar2', 2]]
    });
  }

  function testLogsWithFiletersFormatter(logger, logs, logs2, level) {
    level = LogLevel.get(level);

    // precheck
    assert.deepEqual(logs.all, []);
    assert.deepEqual(logs.trace, []);
    assert.deepEqual(logs.debug, []);
    assert.deepEqual(logs.info, []);
    assert.deepEqual(logs.warn, []);
    assert.deepEqual(logs.error, []);
    assert.deepEqual(logs.fatal, []);
    assert.deepEqual(logs, logs2);

    // not logged
    logger.setLevel(LogLevel.OFF);
    logger[level.name]('a', 1);

    assert.deepEqual(logs.all, []);
    assert.deepEqual(logs.trace, []);
    assert.deepEqual(logs.debug, []);
    assert.deepEqual(logs.info, []);
    assert.deepEqual(logs.warn, []);
    assert.deepEqual(logs.error, []);
    assert.deepEqual(logs.fatal, []);
    assert.deepEqual(logs, logs2);

    // not logged
    logger.setLevel(LogLevel.above(level) || new LogLevel(LogLevel.FATAL.value + 1));
    logger[level.name]('a', 1);

    assert.deepEqual(logs.all, []);
    assert.deepEqual(logs.trace, []);
    assert.deepEqual(logs.debug, []);
    assert.deepEqual(logs.info, []);
    assert.deepEqual(logs.warn, []);
    assert.deepEqual(logs.error, []);
    assert.deepEqual(logs.fatal, []);
    assert.deepEqual(logs, logs2);

    logger.setLevel(level);

    // logged
    logger[level.name]('Foo', 1);

    assert.deepEqual(logs, {
      all: [['!Foo1', 1]],
      trace: [],
      debug: [],
      info: [],
      warn: [],
      error: [],
      fatal: [],
      [level.name]: [['!Foo1', 1]]
    });
    assert.deepEqual(logs, logs2);

    // logged
    logger[level.name]('Bar', 2);

    assert.deepEqual(logs, {
      all: [
        ['!Foo1', 1],
        ['!Bar2', 2]
      ],
      trace: [],
      debug: [],
      info: [],
      warn: [],
      error: [],
      fatal: [],
      [level.name]: [
        ['!Foo1', 1],
        ['!Bar2', 2]
      ]
    });
    assert.deepEqual(logs, logs2);

    // not logged
    logger[level.name]('Chu', true);

    assert.deepEqual(logs, {
      all: [
        ['!Foo1', 1],
        ['!Bar2', 2]
      ],
      trace: [],
      debug: [],
      info: [],
      warn: [],
      error: [],
      fatal: [],
      [level.name]: [
        ['!Foo1', 1],
        ['!Bar2', 2]
      ]
    });
    assert.deepEqual(logs, logs2);
  }

  suite('#trace', function () {
    test('no handler', function () {
      logger0.trace();
    });

    test('1 handler, no filter, no formatter', function () {
      testLogs(data1.logger, data1.arg.handlers[0].logs, LogLevel.TRACE);
    });

    test('1 handler, 1 filter, no formatter', function () {
      testLogsWithFilter(data2.logger, data2.arg.handlers[0].logs, LogLevel.TRACE);
    });

    test('1 handler, 1 filter, 1 formatter', function () {
      testLogsWithFilterFormatter(data3.logger, data3.arg.handlers[0].logs, LogLevel.TRACE);
    });

    test('2 handlers, 2 filters, 1 formatter', function () {
      testLogsWithFiletersFormatter(
        data4.logger,
        data4.arg.handlers[0].logs,
        data4.arg.handlers[1].logs,
        LogLevel.TRACE
      );
    });
  });

  suite('#debug', function () {
    test('no handler', function () {
      logger0.debug();
    });

    test('1 handler, no filter, no formatter', function () {
      testLogs(data1.logger, data1.arg.handlers[0].logs, LogLevel.DEBUG);
    });

    test('1 handler, 1 filter, no formatter', function () {
      testLogsWithFilter(data2.logger, data2.arg.handlers[0].logs, LogLevel.DEBUG);
    });

    test('1 handler, 1 filter, 1 formatter', function () {
      testLogsWithFilterFormatter(data3.logger, data3.arg.handlers[0].logs, LogLevel.DEBUG);
    });

    test('2 handlers, 2 filters, 1 formatter', function () {
      testLogsWithFiletersFormatter(
        data4.logger,
        data4.arg.handlers[0].logs,
        data4.arg.handlers[1].logs,
        LogLevel.DEBUG
      );
    });
  });

  suite('#info', function () {
    test('no handler', function () {
      logger0.info();
    });

    test('1 handler, no filter, no formatter', function () {
      testLogs(data1.logger, data1.arg.handlers[0].logs, LogLevel.INFO);
    });

    test('1 handler, 1 filter, no formatter', function () {
      testLogsWithFilter(data2.logger, data2.arg.handlers[0].logs, LogLevel.INFO);
    });

    test('1 handler, 1 filter, 1 formatter', function () {
      testLogsWithFilterFormatter(data3.logger, data3.arg.handlers[0].logs, LogLevel.INFO);
    });

    test('2 handlers, 2 filters, 1 formatter', function () {
      testLogsWithFiletersFormatter(
        data4.logger,
        data4.arg.handlers[0].logs,
        data4.arg.handlers[1].logs,
        LogLevel.INFO
      );
    });
  });

  suite('#warn', function () {
    test('no handler', function () {
      logger0.warn();
    });

    test('1 handler, no filter, no formatter', function () {
      testLogs(data1.logger, data1.arg.handlers[0].logs, LogLevel.WARN);
    });

    test('1 handler, 1 filter, no formatter', function () {
      testLogsWithFilter(data2.logger, data2.arg.handlers[0].logs, LogLevel.WARN);
    });

    test('1 handler, 1 filter, 1 formatter', function () {
      testLogsWithFilterFormatter(data3.logger, data3.arg.handlers[0].logs, LogLevel.WARN);
    });

    test('2 handlers, 2 filters, 1 formatter', function () {
      testLogsWithFiletersFormatter(
        data4.logger,
        data4.arg.handlers[0].logs,
        data4.arg.handlers[1].logs,
        LogLevel.WARN
      );
    });
  });

  suite('#error', function () {
    test('no handler', function () {
      logger0.error();
    });

    test('1 handler, no filter, no formatter', function () {
      testLogs(data1.logger, data1.arg.handlers[0].logs, LogLevel.ERROR);
    });

    test('1 handler, 1 filter, no formatter', function () {
      testLogsWithFilter(data2.logger, data2.arg.handlers[0].logs, LogLevel.ERROR);
    });

    test('1 handler, 1 filter, 1 formatter', function () {
      testLogsWithFilterFormatter(data3.logger, data3.arg.handlers[0].logs, LogLevel.ERROR);
    });

    test('2 handlers, 2 filters, 1 formatter', function () {
      testLogsWithFiletersFormatter(
        data4.logger,
        data4.arg.handlers[0].logs,
        data4.arg.handlers[1].logs,
        LogLevel.ERROR
      );
    });
  });

  suite('#fatal', function () {
    test('no handler', function () {
      logger0.fatal();
    });

    test('1 handler, no filter, no formatter', function () {
      testLogs(data1.logger, data1.arg.handlers[0].logs, LogLevel.FATAL);
    });

    test('1 handler, 1 filter, no formatter', function () {
      testLogsWithFilter(data2.logger, data2.arg.handlers[0].logs, LogLevel.FATAL);
    });

    test('1 handler, 1 filter, 1 formatter', function () {
      testLogsWithFilterFormatter(data3.logger, data3.arg.handlers[0].logs, LogLevel.FATAL);
    });

    test('2 handlers, 2 filters, 1 formatter', function () {
      testLogsWithFiletersFormatter(
        data4.logger,
        data4.arg.handlers[0].logs,
        data4.arg.handlers[1].logs,
        LogLevel.FATAL
      );
    });
  });

  suite('#default logger', function () {
    test('is a Logger instance', function () {
      assert(defaultLogger instanceof Logger);
    });

    test('is a singleton', function () {
      assert(defaultLogger === defaultLogger);
    });

    test('explicit default instance methods', function () {
      logger = defaultLogger;
      const records = [];

      defaultLogger.clearHandlers().addHandler((request) => {
        records.push(request);
      });

      defaultLogger.setLevel(LogLevel.ALL);

      assert.equal(defaultLogger.log(LogLevel.ALL, 'abc'), true);
      assert.equal(defaultLogger.log(LogLevel.ALL.name, 'abc'), true);
      assert.equal(defaultLogger.log(LogLevel.ALL.value, 'abc'), true);
      assert.equal(defaultLogger.log(LogLevel.ALL.value + 1, 'abc'), true);

      assert.equal(defaultLogger.trace('abc'), true);
      assert.equal(defaultLogger.debug('abc'), true);
      assert.equal(defaultLogger.info('abc'), true);
      assert.equal(defaultLogger.warn('abc'), true);
      assert.equal(defaultLogger.error('abc'), true);
      assert.equal(defaultLogger.fatal('abc'), true);
      assert.equal(records.length, 10);
      assert(records.every((request) => request.message === 'abc'));

      assert.equal(defaultLogger.setName('foo'), logger);
      assert.equal(defaultLogger.getName(), logger.getName());

      assert.equal(defaultLogger.setLevel(LogLevel.INFO), logger);
      assert.equal(defaultLogger.getLevel(), logger.getLevel());

      assert.equal(defaultLogger.addFilter(filter1), logger);
      assert.equal(defaultLogger.addFilter(filter2), logger);
      assert.deepEqual(defaultLogger.getAllFilters(), logger.getAllFilters());

      assert.equal(defaultLogger.removeFilter(filter2), logger);
      assert.deepEqual(defaultLogger.getAllFilters(), logger.getAllFilters());

      assert.equal(defaultLogger.clearFilters(), logger);
      assert.deepEqual(defaultLogger.getAllFilters(), logger.getAllFilters());

      assert.deepEqual(defaultLogger.getAllHandlers(), logger.getAllHandlers());

      assert.equal(defaultLogger.addHandler(newHandler()), logger);
      assert.deepEqual(defaultLogger.getAllHandlers(), logger.getAllHandlers());

      assert.equal(defaultLogger.removeHandler(defaultLogger.getAllHandlers()[0]), logger);
      assert.deepEqual(defaultLogger.getAllHandlers(), logger.getAllHandlers());

      assert.equal(defaultLogger.clearHandlers(), logger);
      assert.deepEqual(defaultLogger.getAllHandlers(), logger.getAllHandlers());

      assert.equal(defaultLogger.setFormatter(formatter), logger);
      assert.equal(defaultLogger.getFormatter(), logger.getFormatter());
    });
  });
});
