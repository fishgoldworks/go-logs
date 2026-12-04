'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const LogRequest = require('../src/LogRequest');
const LogLevel = require('../src/LogLevel');

test('timestamp is the only canonical time key and survives public construction', () => {
  const request = LogRequest({ message: 'hello', level: LogLevel.INFO, params: [], timestamp: 42 });

  assert.equal(request.timestamp, 42);
  assert.equal(Object.hasOwn(request, 'timeStamp'), false);
  assert.equal(Object.getOwnPropertyDescriptor(request, 'timestamp').writable, false);
  assert.equal(JSON.parse(JSON.stringify(request)).timestamp, 42);
  assert.equal(JSON.stringify(request).includes('timeStamp'), false);
});

test('omitted and explicitly undefined timestamp retain the constructor clock default', () => {
  const now = Date.now;
  let calls = 0;

  Date.now = () => {
    calls++;

    return 43;
  };

  try {
    assert.equal(LogRequest({}).timestamp, 43);
    assert.equal(LogRequest({ timestamp: undefined }).timestamp, 43);
    assert.equal(calls, 2);
    assert.equal(LogRequest({ timestamp: null }).timestamp, null);
    assert.equal(calls, 2);
  } finally {
    Date.now = now;
  }
});

for (const both of [false, true]) {
  test('retired own timeStamp rejects before getters or clock; both keys: ' + both, () => {
    const now = Date.now;
    let reads = 0;

    Date.now = () => {
      throw new Error('unexpected clock');
    };

    const data = Object.defineProperties(
      {},
      {
        timeStamp: {
          get() {
            reads++;
            throw new Error('legacy getter');
          }
        },
        level: {
          get() {
            reads++;
            throw new Error('level getter');
          }
        }
      }
    );

    if (both)
      Object.defineProperty(data, 'timestamp', {
        get() {
          reads++;
          throw new Error('time getter');
        }
      });
    try {
      assert.throws(() => LogRequest(data), { name: 'TypeError', message: /timeStamp.*timestamp/ });
      assert.equal(reads, 0);
    } finally {
      Date.now = now;
    }
  });
}

test('inherited retired getters are ignored and nested business keys are retained', () => {
  const data = Object.create(
    Object.defineProperty({}, 'timeStamp', {
      get() {
        throw new Error('inherited getter');
      }
    })
  );

  data.timestamp = 1;
  data.message = { timeStamp: 'application data' };
  const request = LogRequest(data);

  assert.equal(request.timestamp, 1);
  assert.strictEqual(request.message, data.message);
});

test('retired-key descriptor proxy errors propagate unchanged', () => {
  const failure = { reason: 'descriptor failed' };
  const data = new Proxy(
    {},
    {
      getOwnPropertyDescriptor() {
        throw failure;
      }
    }
  );

  assert.throws(
    () => LogRequest(data),
    (error) => error === failure
  );
});
