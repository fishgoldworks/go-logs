'use strict';

const assert = require('assert');
const entry = require(process.argv[2]);
const create = typeof entry === 'function' ? entry : entry.createAsyncDelivery;
const observationError = new Error('persistent constructor observation refusal');
const senderError = new Error('persistent result rejection');
const notifications = [];
let original;
let calls = 0;

function blockedConstructor() {
  throw observationError;
}

// Diagnostic only: production adapter code installs no process/global listeners.
process.on('unhandledRejection', function (reason, promise) {
  notifications.push({ originalReason: reason === senderError, originalPromise: promise === original });
});
const delivery = create(function (output) {
  calls++;
  if (output !== 'first') return undefined;
  original = Promise.reject(senderError);
  Object.defineProperty(original, 'constructor', { get: blockedConstructor });

  return original;
});

delivery.consume('first');
delivery.consume('later');
delivery.close().then(
  function (report) {
    setTimeout(function () {
      assert.strictEqual(calls, 2);
      assert.strictEqual(report.accepted, 2);
      assert.strictEqual(report.failed, 1);
      assert.strictEqual(report.succeeded, 1);
      assert.strictEqual(report.lastFailure.reason, observationError);
      assert.deepStrictEqual(notifications, [{ originalReason: true, originalPromise: true }]);
      assert.strictEqual(Object.getOwnPropertyDescriptor(original, 'constructor').get, blockedConstructor);
      process.stdout.write(
        JSON.stringify({
          diagnostic: 'persistently unobservable protocol boundary',
          originalRejectionHandled: false,
          hostUnhandledNotifications: notifications.length,
          originalPromiseIdentity: true,
          callerInputUnmodified: true,
          accepted: report.accepted,
          failed: report.failed,
          succeeded: report.succeeded
        }) + '\n'
      );
    }, 30);
  },
  function (error) {
    process.stderr.write(String(error.stack || error));
    process.exitCode = 1;
  }
);
