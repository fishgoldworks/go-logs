'use strict';

const assert = require('node:assert/strict');
const { it } = require('node:test');
const factory = require('./helpers/async-delivery-capabilities-contract');

for (const scenario of factory().cases)
  it('async delivery source capabilities: ' + scenario.name, () => {
    const contract = factory();
    const restore = contract.configure(global, scenario);

    try {
      for (const file of Object.keys(require.cache))
        if (file.includes('go-logs') && /(?:[\\/]src[\\/]|[\\/]index\.js$)/.test(file)) delete require.cache[file];
      contract.check(require('../index'), global, restore);
    } finally {
      restore();
    }
  });

it('captures Promise constructor and methods before later global replacement', async () => {
  const NativePromise = Promise;
  const originalResolve = NativePromise.resolve;
  const originalThen = NativePromise.prototype.then;
  const delivery = require('../src/createAsyncDelivery')(() => undefined);
  let result;

  try {
    global.Promise = undefined;
    NativePromise.resolve = () => {
      throw Error('changed resolve');
    };

    NativePromise.prototype.then = () => {
      throw Error('changed then');
    };

    delivery.consume('captured');
    result = delivery.close();
  } finally {
    global.Promise = NativePromise;
    NativePromise.resolve = originalResolve;
    NativePromise.prototype.then = originalThen;
  }

  assert.equal((await result).succeeded, 1);
});

it('enforces the safe sequence limit without losing precision', () => {
  const next = require('../src/internal/nextDeliverySequence');

  assert.equal(next(0), 1);
  assert.equal(next(9007199254740990), 9007199254740991);
  assert.throws(() => next(9007199254740991), RangeError);
});

it('uses the same inherited-capacity plain-object convention as memory handlers', async () => {
  const previous = Object.getOwnPropertyDescriptor(Object.prototype, 'capacity');
  let delivery;

  try {
    Object.defineProperty(Object.prototype, 'capacity', { configurable: true, value: 1 });
    delivery = require('../src/createAsyncDelivery')(() => {}, {});
    delivery.consume('first');
    assert.throws(() => delivery.consume('second'), { code: 'GO_LOGS_ASYNC_DELIVERY_FULL' });
  } finally {
    if (previous) Object.defineProperty(Object.prototype, 'capacity', previous);
    else delete Object.prototype.capacity;
  }

  assert.equal((await delivery.close()).succeeded, 1);
});

it('preserves the first native observation error if normalization also throws', async () => {
  const reason = {};
  const value = Promise.resolve();
  let reads = 0;

  Object.defineProperty(value, 'constructor', {
    get() {
      throw ++reads === 1 ? reason : new Error('later normalization failure');
    }
  });
  let calls = 0;
  const delivery = require('../src/createAsyncDelivery')(() => (++calls === 1 ? value : undefined));

  delivery.consume('bad constructor');
  delivery.consume('later');
  const report = await delivery.close();

  assert.equal(report.failed, 1);
  assert.equal(report.succeeded, 1);
  assert.equal(report.lastFailure.reason, reason);
});

it('checks fresh source modules before each optional-capability configuration', () => {
  assert.equal(
    require('./consumer/async-delivery-capabilities')(require('node:path').resolve(__dirname, '..'), false),
    135
  );
});

function runCapturedProbe(mode, entry) {
  const path = require('node:path');

  return require('node:child_process').execFileSync(
    process.execPath,
    [
      path.join(__dirname, 'helpers/async-delivery-capture-check.cjs'),
      entry || path.resolve(__dirname, '../src/createAsyncDelivery.js'),
      mode
    ],
    { encoding: 'utf8', timeout: 5000 }
  );
}

it('uses captured Promise capabilities while asynchronous sends actually run', () => {
  assert.equal(runCapturedProbe('normal'), 'ASYNC_DELIVERY_COMPLETED\n');
});

for (const [label, entry] of [
  ['source', require.resolve('../index')],
  ['package', require('node:path').join(require('./helpers/package-root'), 'index.js')]
]) {
  it('delivers queued work with optional Promise extras absent: ' + label, () => {
    assert.equal(runCapturedProbe('missing-extras', entry), 'ASYNC_DELIVERY_WITHOUT_EXTRAS_COMPLETED\n');
  });
}

it('detects an eager optional-Promise loading regression', () => {
  const directory = require('node:path').resolve(__dirname, '..');
  const loader = require('./consumer/optional-capabilities');
  const entry = { name: 'root', file: 'index.js' };

  for (const index of [1, 6, 8, 10, 11]) {
    assert.throws(
      () =>
        loader.check(
          directory,
          entry,
          factory().cases[index],
          (file, source) => {
            return file.endsWith('createAsyncDelivery.js')
              ? 'Promise.resolve().then(function () {});\n' + source
              : source;
          },
          factory
        ),
      (error) => error && /(?:Promise|resolve|then)/.test(error.message)
    );
  }
});

it('rejects lost pump progress even when the child exits successfully', () => {
  assert.throws(
    () => assert.equal(runCapturedProbe('lost-progress'), 'ASYNC_DELIVERY_COMPLETED\n'),
    (error) => error.code === 'ERR_ASSERTION' && error.actual === '' && error.expected === 'ASYNC_DELIVERY_COMPLETED\n'
  );
});
