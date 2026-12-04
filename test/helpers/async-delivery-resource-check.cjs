'use strict';

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const entry = process.argv[2];
let create;

if (entry.includes('dist')) {
  const scope = {};

  vm.runInNewContext(fs.readFileSync(entry, 'utf8'), scope);
  create = scope.goLogs.createAsyncDelivery;
} else create = require(entry);
assert.strictEqual(typeof global.gc, 'function');
if (process.argv[3] === '--retain-control') global.retainedControl = [];

(async function () {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const stalled = create(() => gate, { capacity: 1 });

  stalled.consume({ hung: true });
  let allocations = 0;
  const hook = require('async_hooks').createHook({
    init(id, type) {
      if (type === 'PROMISE') allocations++;
    }
  });

  hook.enable();
  const pending = stalled.drain();

  for (let i = 0; i < 10000; i++) assert.strictEqual(stalled.drain(), pending);
  hook.disable();
  assert.strictEqual(allocations, 1, 'Repeated stalled drains allocated additional Promise barriers');
  release();
  await stalled.close();

  const references = [];
  const reasons = [];
  let latestReason;
  const delivery = create(
    (output) => {
      if (output.fail) throw output.reason;
    },
    { capacity: 32 }
  );

  function enqueue(id) {
    const output = { id, fail: id % 2 === 1, reason: { id } };

    if (id % 31 === 0) references.push(new WeakRef(output));
    if (output.fail && id < 100) reasons.push(new WeakRef(output.reason));
    latestReason = new WeakRef(output.reason);
    if (global.retainedControl) global.retainedControl.push(output);
    delivery.consume(output);
  }

  enqueue(0);
  const retainedEarlyBarrier = delivery.drain();

  await retainedEarlyBarrier;
  for (let batch = 0; batch < 200; batch++) {
    for (let i = 0; i < 32; i++) enqueue(1 + batch * 32 + i);
    await delivery.drain();
  }

  // Make the latest admitted output a failure; its reason is intentionally retained.
  enqueue(6401);
  const final = await delivery.close();

  assert.strictEqual(final.accepted, 6402);
  assert.strictEqual(final.failed, 3201);
  assert.strictEqual(final.succeeded, 3201);
  assert.strictEqual((await retainedEarlyBarrier).accepted, 1);
  const retained = { control: true };
  const control = new WeakRef(retained);
  let attempts;
  let remaining;

  for (attempts = 0; attempts < 30; attempts++) {
    await new Promise(setImmediate);
    global.gc();
    await new Promise(setImmediate);
    remaining =
      references.filter((ref) => ref.deref() !== undefined).length +
      reasons.filter((ref) => ref.deref() !== undefined).length;
    if (remaining === 0) break;
  }

  assert.strictEqual(control.deref(), retained, 'Weak-reference collection control was invalid');
  assert.strictEqual(remaining, 0, 'Completed outputs or overwritten failure reasons remained retained');
  assert.strictEqual(latestReason.deref(), final.lastFailure.reason);
  assert.strictEqual(final.lastFailure.sequence, 6402);
  process.stdout.write(
    JSON.stringify({
      accepted: final.accepted,
      failed: final.failed,
      succeeded: final.succeeded,
      checkedOutputs: references.length,
      checkedOverwrittenReasons: reasons.length,
      liveSampledCompletedValues: remaining,
      stalledDrains: 10000,
      barrierAllocations: allocations,
      gcAttempts: attempts + 1
    }) + '\n'
  );
})().catch((error) => {
  process.stderr.write(String(error.stack || error));
  process.exitCode = 1;
});
