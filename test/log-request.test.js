'use strict';

var assert = require('node:assert/strict');
var { describe: suite, it: test } = require('node:test');

var LogRequest = require('../src/LogRequest');
var LogLevel = require('../src/LogLevel');

suite('LogRequest', function () {
  var req, props;

  suite('#constructor', function () {
    test('no args', function () {
      req = new LogRequest();
      props = Object.getOwnPropertyDescriptors(req);

      assert.deepEqual(props.message, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.level, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.params, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.equal(typeof props.timestamp.value, 'number');
      assert.equal(props.timestamp.writable, false);
      assert.equal(props.timestamp.enumerable, true);
      assert.equal(props.timestamp.configurable, false);
      assert.equal(Object.keys(props).length, 4);
    });

    test('empty object', function () {
      req = new LogRequest({});
      props = Object.getOwnPropertyDescriptors(req);

      assert.deepEqual(props.message, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.level, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.params, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.equal(typeof props.timestamp.value, 'number');
      assert.equal(props.timestamp.writable, false);
      assert.equal(props.timestamp.enumerable, true);
      assert.equal(props.timestamp.configurable, false);
      assert.equal(Object.keys(props).length, 4);
    });

    test('message only - string', function () {
      req = new LogRequest({ message: 'Hello, World!' });
      props = Object.getOwnPropertyDescriptors(req);

      assert.deepEqual(props.message, {
        value: 'Hello, World!',
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.level, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.params, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.equal(typeof props.timestamp.value, 'number');
      assert.equal(props.timestamp.writable, false);
      assert.equal(props.timestamp.enumerable, true);
      assert.equal(props.timestamp.configurable, false);
      assert.equal(Object.keys(props).length, 4);
    });

    test('message only - non-string', function () {
      req = new LogRequest({ message: { id: 1, text: 'Foo' } });
      props = Object.getOwnPropertyDescriptors(req);

      assert.deepEqual(props.message, {
        value: { id: 1, text: 'Foo' },
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.level, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.params, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.equal(typeof props.timestamp.value, 'number');
      assert.equal(props.timestamp.writable, false);
      assert.equal(props.timestamp.enumerable, true);
      assert.equal(props.timestamp.configurable, false);
      assert.equal(Object.keys(props).length, 4);
    });

    test('level only - LogLevel object', function () {
      req = new LogRequest({ level: LogLevel.DEBUG });
      props = Object.getOwnPropertyDescriptors(req);

      assert.deepEqual(props.message, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.level, {
        value: LogLevel.DEBUG,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.params, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.equal(typeof props.timestamp.value, 'number');
      assert.equal(props.timestamp.writable, false);
      assert.equal(props.timestamp.enumerable, true);
      assert.equal(props.timestamp.configurable, false);
      assert.equal(Object.keys(props).length, 4);
    });

    test('level only - string', function () {
      req = new LogRequest({ level: 'info' });
      props = Object.getOwnPropertyDescriptors(req);

      assert.deepEqual(props.message, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.level, {
        value: LogLevel.INFO,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.params, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.equal(typeof props.timestamp.value, 'number');
      assert.equal(props.timestamp.writable, false);
      assert.equal(props.timestamp.enumerable, true);
      assert.equal(props.timestamp.configurable, false);
      assert.equal(Object.keys(props).length, 4);
    });

    test('params only - array', function () {
      req = new LogRequest({ params: ['abc', 123] });
      props = Object.getOwnPropertyDescriptors(req);

      assert.deepEqual(props.message, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.level, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.params, {
        value: ['abc', 123],
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.equal(typeof props.timestamp.value, 'number');
      assert.equal(props.timestamp.writable, false);
      assert.equal(props.timestamp.enumerable, true);
      assert.equal(props.timestamp.configurable, false);
      assert.equal(Object.keys(props).length, 4);
    });

    test('params only - object', function () {
      req = new LogRequest({ params: { name: 'abc', value: 123 } });
      props = Object.getOwnPropertyDescriptors(req);

      assert.deepEqual(props.message, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.level, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.params, {
        value: { name: 'abc', value: 123 },
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.equal(typeof props.timestamp.value, 'number');
      assert.equal(props.timestamp.writable, false);
      assert.equal(props.timestamp.enumerable, true);
      assert.equal(props.timestamp.configurable, false);
      assert.equal(Object.keys(props).length, 4);
    });

    test('timestamp only - number', function () {
      req = new LogRequest({ timestamp: 987654321 });
      props = Object.getOwnPropertyDescriptors(req);

      assert.deepEqual(props.message, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.level, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.params, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.timestamp, {
        value: 987654321,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.equal(Object.keys(props).length, 4);
    });

    test('timestamp only - string', function () {
      req = new LogRequest({ timestamp: '1999-01-01T00:00:00' });
      props = Object.getOwnPropertyDescriptors(req);

      assert.deepEqual(props.message, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.level, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.params, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.timestamp, {
        value: new Date('1999-01-01T00:00:00').getTime(),
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.equal(Object.keys(props).length, 4);
    });

    test('timestamp only - Date object', function () {
      req = new LogRequest({ timestamp: new Date('1999-01-01T00:00:00') });
      props = Object.getOwnPropertyDescriptors(req);

      assert.deepEqual(props.message, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.level, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.params, {
        value: undefined,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.timestamp, {
        value: new Date('1999-01-01T00:00:00').getTime(),
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.equal(Object.keys(props).length, 4);
    });

    test('all parameters', function () {
      req = new LogRequest({
        message: 'Hello, World!',
        level: 'info',
        params: ['abc', 123],
        timestamp: '1999-01-01T00:00:00'
      });
      props = Object.getOwnPropertyDescriptors(req);

      assert.deepEqual(props.message, {
        value: 'Hello, World!',
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.level, {
        value: LogLevel.INFO,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.params, {
        value: ['abc', 123],
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.timestamp, {
        value: new Date('1999-01-01T00:00:00').getTime(),
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.equal(Object.keys(props).length, 4);
    });

    test('no new operator', function () {
      req = LogRequest({
        message: 'Hello, World!',
        level: 'info',
        params: ['abc', 123],
        timestamp: '1999-01-01T00:00:00'
      });

      assert(req instanceof LogRequest);

      props = Object.getOwnPropertyDescriptors(req);

      assert.deepEqual(props.message, {
        value: 'Hello, World!',
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.level, {
        value: LogLevel.INFO,
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.params, {
        value: ['abc', 123],
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.deepEqual(props.timestamp, {
        value: new Date('1999-01-01T00:00:00').getTime(),
        writable: false,
        enumerable: true,
        configurable: false
      });

      assert.equal(Object.keys(props).length, 4);

      assert.equal(req, LogRequest(req));
    });
  });
});
