import assert from 'assert';
import path from 'path';
import { pathToFileURL } from 'url';
import factory from '../helpers/async-delivery-capabilities-contract.js';

const then = Promise.prototype.then;
const task = (async function () {
  const directory = path.resolve(process.argv[2]);
  const contract = factory();
  const restore = contract.configure(global, contract.cases[Number(process.argv[3])]);

  try {
    const focused = await import(pathToFileURL(path.join(directory, 'createAsyncDelivery.mjs')).href);
    const source = await import(pathToFileURL(path.join(directory, 'src/createAsyncDelivery.js')).href);
    const root = await import(pathToFileURL(path.join(directory, 'index.js')).href);

    assert.strictEqual(focused.default, root.createAsyncDelivery);
    assert.strictEqual(source.default, focused.default);
    contract.check(root.default, global, restore);
  } finally {
    restore();
  }
})();

Reflect.apply(then, task, [
  function () {
    process.stdout.write('ASYNC_DELIVERY_ESM_CAPABILITIES_COMPLETED\n');
  },
  function (error) {
    process.stderr.write(String(error.stack || error) + '\n');
    process.exitCode = 1;
  }
]);
