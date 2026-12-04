'use strict';

var assert = require('node:assert/strict');
var { describe: suite, it: test } = require('node:test');

var LogLevel = require('../src/LogLevel');

suite('LogLevel', function () {
  suite('#get', function () {
    test('by name', function () {
      assert.equal(LogLevel.get(LogLevel.ALL.name), LogLevel.ALL);
      assert.equal(LogLevel.get(LogLevel.TRACE.name), LogLevel.TRACE);
      assert.equal(LogLevel.get(LogLevel.DEBUG.name), LogLevel.DEBUG);
      assert.equal(LogLevel.get(LogLevel.INFO.name), LogLevel.INFO);
      assert.equal(LogLevel.get(LogLevel.WARN.name), LogLevel.WARN);
      assert.equal(LogLevel.get(LogLevel.ERROR.name), LogLevel.ERROR);
      assert.equal(LogLevel.get(LogLevel.FATAL.name), LogLevel.FATAL);
    });

    test('by value', function () {
      assert.equal(LogLevel.get(LogLevel.ALL.value), LogLevel.ALL);
      assert.equal(LogLevel.get(LogLevel.TRACE.value), LogLevel.TRACE);
      assert.equal(LogLevel.get(LogLevel.DEBUG.value), LogLevel.DEBUG);
      assert.equal(LogLevel.get(LogLevel.INFO.value), LogLevel.INFO);
      assert.equal(LogLevel.get(LogLevel.WARN.value), LogLevel.WARN);
      assert.equal(LogLevel.get(LogLevel.ERROR.value), LogLevel.ERROR);
      assert.equal(LogLevel.get(LogLevel.FATAL.value), LogLevel.FATAL);
    });

    test('by level object', function () {
      assert.equal(LogLevel.get(LogLevel.ALL), LogLevel.ALL);
      assert.equal(LogLevel.get(LogLevel.TRACE), LogLevel.TRACE);
      assert.equal(LogLevel.get(LogLevel.DEBUG), LogLevel.DEBUG);
      assert.equal(LogLevel.get(LogLevel.INFO), LogLevel.INFO);
      assert.equal(LogLevel.get(LogLevel.WARN), LogLevel.WARN);
      assert.equal(LogLevel.get(LogLevel.ERROR), LogLevel.ERROR);
      assert.equal(LogLevel.get(LogLevel.FATAL), LogLevel.FATAL);
    });

    test('non-existent', function () {
      assert.equal(LogLevel.get(123), undefined);
      assert.equal(LogLevel.get('foo'), undefined);
      assert.equal(LogLevel.get(false), undefined);
    });
  });

  suite('#below', function () {
    test('by level object', function () {
      assert.equal(LogLevel.below(LogLevel.OFF), undefined);
      assert.equal(LogLevel.below(LogLevel.ALL), LogLevel.OFF);
      assert.equal(LogLevel.below(LogLevel.TRACE), LogLevel.ALL);
      assert.equal(LogLevel.below(LogLevel.DEBUG), LogLevel.TRACE);
      assert.equal(LogLevel.below(LogLevel.INFO), LogLevel.DEBUG);
      assert.equal(LogLevel.below(LogLevel.WARN), LogLevel.INFO);
      assert.equal(LogLevel.below(LogLevel.ERROR), LogLevel.WARN);
      assert.equal(LogLevel.below(LogLevel.FATAL), LogLevel.ERROR);
    });

    test('by name', function () {
      assert.equal(LogLevel.below(LogLevel.OFF.name), undefined);
      assert.equal(LogLevel.below(LogLevel.ALL.name), LogLevel.OFF);
      assert.equal(LogLevel.below(LogLevel.TRACE.name), LogLevel.ALL);
      assert.equal(LogLevel.below(LogLevel.DEBUG.name), LogLevel.TRACE);
      assert.equal(LogLevel.below(LogLevel.INFO.name), LogLevel.DEBUG);
      assert.equal(LogLevel.below(LogLevel.WARN.name), LogLevel.INFO);
      assert.equal(LogLevel.below(LogLevel.ERROR.name), LogLevel.WARN);
      assert.equal(LogLevel.below(LogLevel.FATAL.name), LogLevel.ERROR);
    });

    test('by value', function () {
      assert.equal(LogLevel.below(LogLevel.OFF.value), undefined);
      assert.equal(LogLevel.below(LogLevel.ALL.value), LogLevel.OFF);
      assert.equal(LogLevel.below(LogLevel.TRACE.value), LogLevel.ALL);
      assert.equal(LogLevel.below(LogLevel.DEBUG.value), LogLevel.TRACE);
      assert.equal(LogLevel.below(LogLevel.INFO.value), LogLevel.DEBUG);
      assert.equal(LogLevel.below(LogLevel.WARN.value), LogLevel.INFO);
      assert.equal(LogLevel.below(LogLevel.ERROR.value), LogLevel.WARN);
      assert.equal(LogLevel.below(LogLevel.FATAL.value), LogLevel.ERROR);
    });

    test('by custom value', function () {
      assert.equal(LogLevel.below(LogLevel.OFF.value + 1), LogLevel.OFF);
      assert.equal(LogLevel.below(LogLevel.ALL.value + 1), LogLevel.ALL);
      assert.equal(LogLevel.below(LogLevel.TRACE.value + 1), LogLevel.TRACE);
      assert.equal(LogLevel.below(LogLevel.DEBUG.value + 1), LogLevel.DEBUG);
      assert.equal(LogLevel.below(LogLevel.INFO.value + 1), LogLevel.INFO);
      assert.equal(LogLevel.below(LogLevel.WARN.value + 1), LogLevel.WARN);
      assert.equal(LogLevel.below(LogLevel.ERROR.value + 1), LogLevel.ERROR);
      assert.equal(LogLevel.below(LogLevel.FATAL.value + 1), LogLevel.FATAL);
    });
  });

  suite('#above', function () {
    test('by level object', function () {
      assert.equal(LogLevel.above(LogLevel.OFF), LogLevel.ALL);
      assert.equal(LogLevel.above(LogLevel.ALL), LogLevel.TRACE);
      assert.equal(LogLevel.above(LogLevel.TRACE), LogLevel.DEBUG);
      assert.equal(LogLevel.above(LogLevel.DEBUG), LogLevel.INFO);
      assert.equal(LogLevel.above(LogLevel.INFO), LogLevel.WARN);
      assert.equal(LogLevel.above(LogLevel.WARN), LogLevel.ERROR);
      assert.equal(LogLevel.above(LogLevel.ERROR), LogLevel.FATAL);
      assert.equal(LogLevel.above(LogLevel.FATAL), undefined);
    });

    test('by name', function () {
      assert.equal(LogLevel.above(LogLevel.OFF.name), LogLevel.ALL);
      assert.equal(LogLevel.above(LogLevel.ALL.name), LogLevel.TRACE);
      assert.equal(LogLevel.above(LogLevel.TRACE.name), LogLevel.DEBUG);
      assert.equal(LogLevel.above(LogLevel.DEBUG.name), LogLevel.INFO);
      assert.equal(LogLevel.above(LogLevel.INFO.name), LogLevel.WARN);
      assert.equal(LogLevel.above(LogLevel.WARN.name), LogLevel.ERROR);
      assert.equal(LogLevel.above(LogLevel.ERROR.name), LogLevel.FATAL);
      assert.equal(LogLevel.above(LogLevel.FATAL.name), undefined);
    });

    test('by value', function () {
      assert.equal(LogLevel.above(LogLevel.OFF.value), LogLevel.ALL);
      assert.equal(LogLevel.above(LogLevel.ALL.value), LogLevel.TRACE);
      assert.equal(LogLevel.above(LogLevel.TRACE.value), LogLevel.DEBUG);
      assert.equal(LogLevel.above(LogLevel.DEBUG.value), LogLevel.INFO);
      assert.equal(LogLevel.above(LogLevel.INFO.value), LogLevel.WARN);
      assert.equal(LogLevel.above(LogLevel.WARN.value), LogLevel.ERROR);
      assert.equal(LogLevel.above(LogLevel.ERROR.value), LogLevel.FATAL);
      assert.equal(LogLevel.above(LogLevel.FATAL.value), undefined);
    });

    test('by custom value', function () {
      assert.equal(LogLevel.above(LogLevel.OFF.value - 1), LogLevel.OFF);
      assert.equal(LogLevel.above(LogLevel.ALL.value - 1), LogLevel.ALL);
      assert.equal(LogLevel.above(LogLevel.TRACE.value - 1), LogLevel.TRACE);
      assert.equal(LogLevel.above(LogLevel.DEBUG.value - 1), LogLevel.DEBUG);
      assert.equal(LogLevel.above(LogLevel.INFO.value - 1), LogLevel.INFO);
      assert.equal(LogLevel.above(LogLevel.WARN.value - 1), LogLevel.WARN);
      assert.equal(LogLevel.above(LogLevel.ERROR.value - 1), LogLevel.ERROR);
      assert.equal(LogLevel.above(LogLevel.FATAL.value - 1), LogLevel.FATAL);
    });
  });
});
