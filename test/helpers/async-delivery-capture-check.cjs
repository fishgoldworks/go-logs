'use strict';

const assert = require('assert');

function fail(error) {
  process.stderr.write(String(error.stack || error));
  process.exitCode = 1;
}

async function checkWithoutExtras(filename) {
  const { configure } = require('./async-delivery-capabilities-contract')();

  // Keep the before-load capability profile active until the subprocess exits.
  configure(global, { extras: true });
  const { createAsyncDelivery } = require(filename);
  const calls = [];
  const reason = new Error('destination failure');
  let releaseThenable;
  let markThenableStarted;
  const thenableStarted = new Promise((resolve) => {
    markThenableStarted = resolve;
  });
  const delivery = createAsyncDelivery((value) => {
    calls.push(value);
    if (value === 'thenable') {
      return {
        then(resolve) {
          releaseThenable = resolve;
          markThenableStarted();
        }
      };
    }

    if (value === 'rejected') return Promise.reject(reason);
  });

  for (const value of ['thenable', 'rejected', 'later']) delivery.consume(value);
  assert.deepStrictEqual(calls, []);
  let drained = false;
  const drain = delivery.drain().then((report) => {
    drained = true;

    return report;
  });

  await thenableStarted;
  assert.deepStrictEqual(calls, ['thenable']);
  assert.strictEqual(drained, false);
  releaseThenable();
  const report = await drain;

  assert.deepStrictEqual(calls, ['thenable', 'rejected', 'later']);
  assert.deepStrictEqual([report.accepted, report.succeeded, report.failed, report.lastFailure.sequence], [3, 2, 1, 2]);
  assert.strictEqual(report.lastFailure.reason, reason);
  const closed = delivery.close();

  assert.strictEqual(delivery.close(), closed);
  assert.deepStrictEqual(await closed, report);
  assert.strictEqual(Promise.allSettled, undefined);
  assert.strictEqual(Promise.prototype.finally, undefined);
}

if (process.argv[3] === 'missing-extras') {
  checkWithoutExtras(process.argv[2]).then(
    () => process.stdout.write('ASYNC_DELIVERY_WITHOUT_EXTRAS_COMPLETED\n'),
    fail
  );

  return;
}

const Module = require('module');
const compile = Module.prototype._compile;

if (process.argv[3] === 'lost-progress') {
  Module.prototype._compile = function (source, filename) {
    if (filename === process.argv[2]) {
      assert.ok(source.includes('function pump() {'));
      source = source.replace('function pump() {', "function pump() { if (typeof Promise === 'undefined') return;");
    }

    const reportedFilename =
      filename === process.argv[2] ? require('path').join(__dirname, 'realms/capture-progress-mutant.js') : filename;

    return Reflect.apply(compile, this, [source, reportedFilename]);
  };
}

const NativePromise = Promise;
const resolve = NativePromise.resolve;
const then = NativePromise.prototype.then;
let calls = 0;
const entry = require(process.argv[2]);
const create = typeof entry === 'function' ? entry : entry.createAsyncDelivery;
const delivery = create(function () {
  assert.strictEqual(global.Promise, undefined);
  calls++;

  return Reflect.apply(resolve, NativePromise, []);
});

global.Promise = undefined;
NativePromise.resolve = function () {
  throw Error('changed resolve');
};

NativePromise.prototype.then = function () {
  throw Error('changed then');
};

delivery.consume('one');
delivery.consume('two');
Reflect.apply(then, delivery.close(), [
  function (report) {
    global.Promise = NativePromise;
    NativePromise.resolve = resolve;
    NativePromise.prototype.then = then;
    assert.strictEqual(calls, 2);
    assert.strictEqual(report.succeeded, 2);
    process.stdout.write('ASYNC_DELIVERY_COMPLETED\n');
  },
  fail
]);
