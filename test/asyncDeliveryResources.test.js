'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { it } = require('node:test');
const { AsyncLocalStorage } = require('node:async_hooks');
const root = require('./helpers/package-root');

for (const [name, entry] of [
  ['source', path.join(__dirname, '../src/createAsyncDelivery.js')],
  ['readable', path.join(root, 'dist/go-logs.js')],
  ['minified', path.join(root, 'dist/go-logs.min.js')]
]) {
  it(name + ' releases completed outputs and overwritten failures while retaining prefix Promises', () => {
    const output = require('node:child_process').execFileSync(
      process.execPath,
      ['--expose-gc', path.join(__dirname, 'helpers/async-delivery-resource-check.cjs'), entry],
      { encoding: 'utf8', timeout: 30000 }
    );
    const evidence = JSON.parse(output);

    assert.equal(evidence.accepted, 6402);
    assert.equal(evidence.liveSampledCompletedValues, 0);
    assert.equal(evidence.barrierAllocations, 1);
    console.log(name + ' resource diagnostic: ' + JSON.stringify(evidence));
  });
  it(name + ' observes actual ambient context without promising it, preserving explicit metadata', async () => {
    let create;

    if (name === 'source') create = require(entry);
    else {
      const scope = {};

      vm.runInNewContext(fs.readFileSync(entry, 'utf8'), scope);
      create = scope.goLogs.createAsyncDelivery;
    }

    const storage = new AsyncLocalStorage();
    const observed = [];
    let release;
    const first = new Promise((resolve) => {
      release = resolve;
    });
    const delivery = create((output) => {
      observed.push({ explicit: output.requestId, ambient: storage.getStore() });
      if (output.requestId === 'A') return first;
    });

    storage.run('ambient-A', () => delivery.consume({ requestId: 'A' }));
    await Promise.resolve();
    storage.run('ambient-B', () => delivery.consume({ requestId: 'B' }));
    release();
    const report = await delivery.close();

    assert.deepEqual(
      observed.map((item) => item.explicit),
      ['A', 'B']
    );
    assert.equal(report.succeeded, 2);
    console.log(name + ' actual-adapter ALS diagnostic (no ambient contract): ' + JSON.stringify(observed));
    storage.disable();
  });
}

it('resource collection control detects intentionally retained outputs and reasons', () => {
  assert.throws(
    () =>
      require('node:child_process').execFileSync(
        process.execPath,
        [
          '--expose-gc',
          path.join(__dirname, 'helpers/async-delivery-resource-check.cjs'),
          path.join(__dirname, '../src/createAsyncDelivery.js'),
          '--retain-control'
        ],
        { encoding: 'utf8', stdio: 'pipe', timeout: 30000 }
      ),
    (error) =>
      error.status === 1 &&
      String(error.stderr).includes('Completed outputs or overwritten failure reasons remained retained')
  );
});

for (const entry of [
  path.join(__dirname, '../src/createAsyncDelivery.js'),
  path.join(root, 'dist/go-logs.js'),
  path.join(root, 'dist/go-logs.min.js')
]) {
  it('documents the unobservable-protocol boundary for ' + path.basename(entry), () => {
    const output = require('node:child_process').execFileSync(
      process.execPath,
      [path.join(__dirname, 'helpers/async-delivery-observation-boundary.cjs'), entry],
      { encoding: 'utf8', timeout: 5000 }
    );
    const diagnostic = JSON.parse(output);

    assert.equal(diagnostic.originalRejectionHandled, false);
    assert.equal(diagnostic.hostUnhandledNotifications, 1);
    assert.equal(diagnostic.originalPromiseIdentity, true);
    console.log('Boundary diagnostic (not a handled-rejection guarantee): ' + output.trim());
  });
}

it('persistent observation refusal still fails under strict host rejection policy', () => {
  assert.throws(
    () =>
      require('node:child_process').execFileSync(
        process.execPath,
        [
          '--unhandled-rejections=strict',
          path.join(__dirname, 'helpers/async-delivery-observation-boundary.cjs'),
          path.join(__dirname, '../src/createAsyncDelivery.js')
        ],
        { encoding: 'utf8', timeout: 5000, stdio: 'pipe' }
      ),
    (error) => error.status === 1 && String(error.stderr).includes('persistent result rejection')
  );
});
