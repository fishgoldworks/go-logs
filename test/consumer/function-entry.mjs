import assert from 'assert';
import { createRequire } from 'module';

async function check() {
  const require = createRequire(import.meta.url);
  const name = process.argv[2];
  const specifier = 'go-logs/' + name;
  const root = require.resolve('go-logs');

  delete global.console;

  const entry = await import(specifier);

  assert.strictEqual(require.cache[root], undefined, specifier + ' loaded the package root');
  assert.strictEqual(typeof entry.default, name === 'defaultLogger' ? 'object' : 'function');

  if (name === 'createAsyncDelivery')
    assert.strictEqual(require.cache[require.resolve('go-logs/src/Logger.js')], undefined, 'adapter imported Logger');

  const Constructor = require('go-logs/Logger');
  const originalSetName = Constructor.prototype.setName;
  let constructions = 0;

  Constructor.prototype.setName = function (name) {
    constructions++;

    return originalSetName.call(this, name);
  };

  const api = await import('go-logs');

  const rootConstructions = name === 'defaultLogger' ? 0 : 1;

  assert.strictEqual(constructions, rootConstructions, 'root must expose an initialized default');
  if (name === 'createAsyncDelivery') {
    const delivery = entry.default(() => {});

    delivery.consume('cold');
    assert.strictEqual((await delivery.close()).succeeded, 1);
    assert.strictEqual(constructions, rootConstructions, 'adapter changed the default');
  }

  assert.strictEqual(entry.default, entry[name]);
  assert.strictEqual(entry[name], api[name]);
  assert.strictEqual(entry[name], api.default[name]);
  assert.strictEqual(entry[name], require(specifier));

  if (name === 'Logger') {
    const legacy = await import('go-logs/src/Logger.js');

    assert.strictEqual(legacy.default, entry.default);
    for (const file of ['go-logs.js', 'go-logs.min.js']) {
      const bundle = 'go-logs/dist/' + file;

      assert.strictEqual((await import(bundle)).default, require(bundle));
    }
  }

  const history = api.createMemoryHandler();

  api.defaultLogger.clearHandlers().addHandler(history);
  assert.strictEqual(constructions, rootConstructions, 'configuration must reuse the default');
  assert.strictEqual(require('go-logs/src/defaultLogger.js'), api.defaultLogger);
  assert.strictEqual(api.getDefaultLogger, undefined);
  for (const retired of [
    'go-logs/getDefaultLogger',
    'go-logs/src/getDefaultLogger.js',
    'go-logs/isEnabled',
    'go-logs/isEnabled.js'
  ]) {
    assert.throws(() => require(retired), /Cannot find module|not defined by "exports"/);
    await assert.rejects(import(retired), /Cannot find module|Cannot find package|not defined by "exports"/);
  }

  Constructor.prototype.setName = originalSetName;
  const { info } = await import('go-logs/info');

  assert.strictEqual(info('subpath'), true);
  assert.strictEqual(history.getRecords()[0].message, 'subpath');
}

let completed = false;

process.on('beforeExit', () => {
  assert.strictEqual(completed, true, 'Focused ESM child exited before completion');
});
check()
  .then(() => {
    completed = true;
  })
  .catch((error) => {
    process.stderr.write(String(error.stack || error) + '\n');
    process.exitCode = 1;
  });
