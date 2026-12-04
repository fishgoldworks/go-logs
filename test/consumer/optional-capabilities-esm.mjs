import assert from 'assert';
import path from 'path';
import { pathToFileURL } from 'url';
import contractFactory from '../helpers/optional-capabilities-contract.js';

// Static fixture imports do not load the library. Native package imports happen
// only after deleting capabilities in this fresh consumer process.
(async function () {
  const directory = path.resolve(process.argv[2]);
  const index = Number(process.argv[3]);
  const contract = contractFactory();
  const scenario = contract.cases[index];
  const originalConsole = global.console;
  const state = contract.configure(global, scenario);

  try {
    const focused = [
      'Logger',
      'LogLevel',
      'LogRequest',
      'consoleHandler',
      'createHandler',
      'createMemoryHandler',
      'createOutputHandler',
      'createAsyncDelivery'
    ];
    // Rotate the first native focused import; the VM matrix separately tests
    // every focused entry cold under every absence scenario.
    const first = index % focused.length;
    const imports = {};

    for (let offset = 0; offset < focused.length; offset++) {
      const name = focused[(first + offset) % focused.length];

      imports[name] = await import(pathToFileURL(path.join(directory, 'src', name + '.js')).href);
    }

    const namespace = await import(pathToFileURL(path.join(directory, 'index.js')).href);
    const api = namespace.default;

    focused.forEach(function (name) {
      assert.strictEqual(namespace[name], api[name]);
      assert.strictEqual(imports[name].default, api[name]);
    });
    contract.check(api, global, state);
  } finally {
    global.console = originalConsole;
  }
})().catch(function (error) {
  process.stderr.write(String(error.stack || error) + '\n');
  process.exitCode = 1;
});
