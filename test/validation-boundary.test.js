'use strict';

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const vm = require('node:vm');
const { Logger, LogLevel, LogRequest } = require('..');

describe('cross-realm and malformed configuration boundaries', function () {
  it('source logger accepts cross-realm plain options', function () {
    const options = vm.runInNewContext('({name: "other realm", level: "warn"})');
    const logger = new Logger(options);

    assert.equal(logger.getName(), 'other realm');
    assert.equal(logger.getLevel(), LogLevel.WARN);
  });
  it('direct records accept cross-realm Date instances', function () {
    const date = vm.runInNewContext('new Date("2026-09-18T00:00:00.000Z")');

    assert.equal(new LogRequest({ timestamp: date }).timestamp, Date.parse('2026-09-18T00:00:00.000Z'));
  });
  for (const proto of [
    Object.create(null),
    Object.assign(Object.create(null), { constructor: 1 }),
    Object.assign(Object.create(null), { constructor: function NotObject() {} })
  ]) {
    it('a custom prototype is not accepted merely because its parent is null', function () {
      assert.throws(() => new Logger(Object.create(proto)), TypeError);
    });
  }

  for (const value of [undefined, '350', NaN, Infinity, null]) {
    it(`a malformed LogLevel-shaped instance with value ${String(value)} is not valid configuration`, function () {
      const malformed = Object.create(LogLevel.prototype);

      malformed.value = value;
      assert.equal(new Logger().log(malformed, 'message'), false);
      assert.equal(new Logger().isLevelEnabled(malformed), false);
      assert.throws(() => new Logger({ level: malformed }), TypeError);
      assert.throws(() => new LogRequest({ level: malformed }), TypeError);
    });
  }
});
