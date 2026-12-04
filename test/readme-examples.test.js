'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const { spawnSync } = require('node:child_process');
const ts = require('typescript');
const { describe, it } = require('node:test');
const { recordPipelineSection, walkthrough } = require('./consumer/walkthrough');
const root = path.resolve(__dirname, '..');
const packageRoot = require('./helpers/package-root');
const apiRoot = process.env.GO_LOGS_PACKAGE_ROOT ? packageRoot : root;
const readme = ['README.md', 'docs/API.md']
  .map((file) => fs.readFileSync(path.join(apiRoot, file), 'utf8').replace(/\r\n/g, '\n'))
  .join('\n')
  .replace(recordPipelineSection, '');

function fresh() {
  for (const file of Object.keys(require.cache)) {
    if (file === path.join(apiRoot, 'index.js') || file.startsWith(path.join(apiRoot, 'src') + path.sep))
      delete require.cache[file];
  }

  // Node requires a forward slash here to force directory resolution on Windows.
  return require(apiRoot + '/');
}

const examples = [
  ...readme.matchAll(/<!-- example:([\w-]+) -->\s*```(?:js|javascript)\n([\s\S]*?)\n```/g),
  ...Array.from(readme.matchAll(/<!-- example:([\w-]+) -->\s*```typescript\n([\s\S]*?)\n```/g), (match) => [
    match[0],
    match[1],
    ts.transpileModule(match[2], {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, removeComments: false }
    }).outputText
  ])
];

const quickstartCalls = [
  { method: 'info', args: ['Service started'] },
  { method: 'debug', args: ['Request received', { id: 1 }] },
  { method: 'warn', args: ['Connection is slow'] },
  { method: 'error', args: ['Request failed'] }
];
const captureConsole = `const __calls = [];
globalThis.console = Object.fromEntries(['log', 'trace', 'debug', 'info', 'warn', 'error'].map(method =>
  [method, (...args) => { __calls.push({ method, args }); }]));
`;

function withExpectations(code) {
  return code
    .split('\n')
    .map((line) => {
      const match = /^(.*?)\s+\/\/ => (.+)$/.exec(line);

      if (!match) return line;
      const statement = match[1].trim().replace(/;$/, '');
      const expected = match[2].split('; ')[0];
      const thrown = /^throws ([A-Za-z]*Error)$/.exec(expected);

      if (thrown)
        return (
          '__assert.throws(() => { ' + statement + '; }, error => error.name === ' + JSON.stringify(thrown[1]) + ');'
        );
      if (/^console\.log\(/.test(statement))
        return '__assertPrinted(() => { ' + statement + '; }, (' + expected + '));';
      const declaration = /^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/.exec(statement);

      if (declaration) return statement + '; __assert.deepEqual(' + declaration[1] + ', (' + expected + '));';

      return '__assert.deepEqual((' + statement + '), (' + expected + '));';
    })
    .join('\n');
}

async function awaitCompletion(result) {
  let timer;

  try {
    await Promise.race([
      result,
      new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error('Documentation example did not complete')), 5000);
      })
    ]);
  } finally {
    clearTimeout(timer);
  }
}

describe('README examples', function () {
  it('executes the API record pipeline walkthrough in order', function () {
    walkthrough(apiRoot);
  });

  it('contains executable examples for all primary usage patterns', function () {
    assert.deepEqual(
      examples.map((match) => match[1]).sort(),
      [
        'output-pipeline',
        'default-logger',
        'top-level',
        'esm',
        'esm-named',
        'esm-focused',
        'custom-logger',
        'formatter',
        'is-enabled',
        'levels',
        'configuration',
        'self-removal',
        'request',
        'lazy',
        'console-handler',
        'context',
        'local-handler',
        'memory',
        'cjs-named',
        'cjs-focused',
        'direct-handler',
        'custom-severity',
        'configured-default',
        'content-filter',
        'json-output',
        'lazy-message',
        'queued-delivery',
        'queued-failure',
        'typed-output',
        'application-logger',
        'transformed-output',
        'destination-routing',
        'context-history',
        'recipe-sanitization',
        'recipe-failure-isolation',
        'recipe-async-delivery'
      ].sort()
    );
  });
  it('keeps practical recipes directly after Usage and before architecture details', function () {
    const document = fs.readFileSync(path.join(apiRoot, 'README.md'), 'utf8').replace(/\r\n/g, '\n');
    const headings = [...document.matchAll(/^## (.+)$/gm)].map((match) => match[1]);
    const index = headings.indexOf('Usage');

    assert.equal(headings[index + 1], 'Common tasks');
    const common = document.split('## Common tasks\n')[1].split('\n## ')[0];

    for (const name of [
      'configured-default',
      'application-logger',
      'direct-handler',
      'content-filter',
      'context-history',
      'destination-routing',
      'transformed-output',
      'json-output',
      'lazy-message',
      'queued-delivery',
      'queued-failure'
    ]) {
      assert.ok(common.includes('<!-- example:' + name + ' -->'), 'Expected a discoverable task example: ' + name);
    }
  });
  for (const [, name, code] of examples) {
    if (name === 'cjs-focused') {
      it('executes the focused CommonJS example through real package resolution', function () {
        const source =
          'const __assert = require("node:assert/strict");\n' +
          captureConsole +
          withExpectations(code) +
          '\n__assert.equal(info, require("go-logs").info);' +
          '\nprocess.stdout.write(JSON.stringify(__calls));';
        const result = spawnSync(process.execPath, ['-e', source], {
          cwd: packageRoot,
          encoding: 'utf8',
          timeout: 10000
        });

        assert.equal(result.status, 0, result.stderr);
        assert.deepEqual(JSON.parse(result.stdout), quickstartCalls);
      });
      continue;
    }

    if (name === 'esm' || name === 'esm-named' || name === 'esm-focused') {
      it(`executes the ${name} example with native imports`, function () {
        const source =
          'import __assert from "node:assert/strict";\n' +
          captureConsole +
          withExpectations(code)
            .replaceAll('"go-logs"', JSON.stringify(pathToFileURL(path.join(apiRoot, 'index.js')).href))
            .replaceAll('"go-logs/info"', JSON.stringify(pathToFileURL(path.join(packageRoot, 'info.js')).href))
            .replaceAll('"go-logs/warn"', JSON.stringify(pathToFileURL(path.join(packageRoot, 'warn.js')).href))
            .replaceAll('"go-logs/debug"', JSON.stringify(pathToFileURL(path.join(packageRoot, 'debug.js')).href))
            .replaceAll('"go-logs/error"', JSON.stringify(pathToFileURL(path.join(packageRoot, 'error.js')).href)) +
          '\nprocess.stdout.write(JSON.stringify(__calls));';
        const result = spawnSync(process.execPath, ['--input-type=module', '-e', source], {
          encoding: 'utf8',
          timeout: 10000
        });

        assert.equal(result.status, 0, result.stderr);
        assert.deepEqual(JSON.parse(result.stdout), quickstartCalls);
      });
      continue;
    }

    it(`executes the ${name} example and checks its output`, async function () {
      const calls = [];
      const fakeConsole = {};

      for (const method of ['log', 'trace', 'debug', 'info', 'warn', 'error'])
        fakeConsole[method] = (...args) => {
          calls.push({ method, args });
        };

      const oldConsole = global.console;
      let context;

      try {
        global.console = fakeConsole;
        const api = fresh();

        context = vm.createContext({
          console: fakeConsole,
          exports: {},
          __assert: assert,
          __assertPrinted(run, expected) {
            const before = calls.length;

            run();
            assert.equal(calls.length, before + 1, 'Expected one console output');
            assert.equal(calls[before].args.length, 1, 'Expected one printed value');
            const actual = calls[before].args[0];

            // Console values cross the VM boundary; compare array contents
            // without requiring the two realms to share an Array prototype.
            if (Array.isArray(expected)) {
              assert.ok(Array.isArray(actual));
              assert.deepEqual(Array.from(actual), Array.from(expected));
            } else assert.deepEqual(actual, expected);
          },
          require(id) {
            assert.equal(id, 'go-logs');

            return api;
          }
        });
        const completion = vm.runInContext(withExpectations(code), context, {
          filename: `README:${name}`,
          timeout: 1000
        });

        if (completion && typeof completion.then === 'function') await awaitCompletion(completion);
      } finally {
        global.console = oldConsole;
      }

      const expectedCounts = {
        'output-pipeline': 0,
        'default-logger': 2,
        'top-level': 7,
        'custom-logger': 1,
        formatter: 1,
        'is-enabled': 0,
        levels: 1,
        configuration: 0,
        'self-removal': 3,
        request: 0,
        lazy: 1,
        'console-handler': 1,
        context: 3,
        'local-handler': 3,
        memory: 1,
        'application-logger': 1,
        'cjs-named': 4,
        'configured-default': 3,
        'custom-severity': 0,
        'direct-handler': 0,
        'content-filter': 0,
        'json-output': 0,
        'lazy-message': 0,
        'queued-delivery': 0,
        'queued-failure': 0,
        'typed-output': 0,
        'transformed-output': 0,
        'destination-routing': 2,
        'context-history': 0,
        'recipe-sanitization': 0,
        'recipe-failure-isolation': 0,
        'recipe-async-delivery': 0
      };

      assert.equal(calls.length, expectedCounts[name]);
      if (name === 'default-logger')
        assert.deepEqual(
          calls.map((call) => call.method),
          ['info', 'warn']
        );
      if (name === 'custom-logger') assert.deepEqual(calls[0].args, ['info', 'hello', 42]);
      if (name === 'cjs-named') {
        assert.deepEqual(JSON.parse(JSON.stringify(calls)), quickstartCalls);
      }

      if (name === 'configured-default') {
        assert.deepEqual(
          calls.map((call) => call.method),
          ['info', 'warn', 'error']
        );
        assert.equal(calls[0].args[1].orderId, 'ORD-1042');
        assert.equal(calls[2].args[0].message, 'Payment failed');
        assert.equal(vm.runInContext('defaultLogger.getLevel() === LogLevel.OFF', context), true);
      }

      if (name === 'application-logger') {
        assert.equal(calls[0].method, 'info');
        assert.equal(calls[0].args[0], 'Checkout started');
        assert.equal(calls[0].args[1].orderId, 'ORD-1042');
      }

      if (name === 'transformed-output') {
        const records = vm.runInContext('history.getRecords()', context);

        assert.equal(records.length, 2);
        assert.equal(records[0].message, 'Order accepted');
        assert.equal(records[1].message, 'Payment failed');
        assert.equal(records[0].level.name, 'info');
        assert.equal(records[1].level.name, 'error');
        for (const record of records) {
          assert.equal(record.context.service, 'checkout');
          assert.equal(Object.isFrozen(record.context), true);
          assert.equal(typeof record.timestamp, 'number');
        }

        assert.equal(vm.runInContext('lines.length', context), 1);
        assert.equal(vm.runInContext('lines[0]', context), 'checkout: Payment failed');
      }

      if (name === 'destination-routing') {
        assert.deepEqual(
          calls.map((call) => call.method),
          ['info', 'warn']
        );
        assert.equal(vm.runInContext('history.getRecords().length', context), 1);
      }

      if (name === 'context-history') {
        assert.equal(vm.runInContext('operationLogger.getLevel() === LogLevel.INFO', context), true);
        assert.equal(vm.runInContext('logger.getLevel() === LogLevel.ERROR', context), true);
        assert.equal(vm.runInContext('record.context.order === order', context), true);
        assert.equal(vm.runInContext('Object.isFrozen(record.context)', context), true);
        assert.equal(vm.runInContext('history.getRecords().length', context), 0);
      }

      if (name === 'recipe-sanitization') {
        assert.equal(vm.runInContext('JSON.stringify(history.getRecords()).includes("PRIVATE")', context), false);
        assert.equal(vm.runInContext('JSON.stringify(written).includes("PRIVATE")', context), false);
        assert.equal(vm.runInContext('JSON.stringify(written).includes("ORD-42")', context), false);
        assert.equal(vm.runInContext('input.order.state', context), 'completed');
        assert.equal(vm.runInContext('history.getRecords()[0].params[0] === input.order', context), false);
        assert.equal(vm.runInContext('written[0].at === history.getRecords()[0].timestamp', context), true);
      }

      if (name === 'recipe-failure-isolation') {
        assert.equal(vm.runInContext('failures.length', context), 1);
        assert.throws(
          () =>
            vm.runInContext(
              'const strictHistory = createMemoryHandler(); new Logger({ name: "strict", handlers: [unavailableDestination, strictHistory] }).error("failure");',
              context
            ),
          (error) => error.message === 'strict: destination unavailable'
        );
        assert.equal(vm.runInContext('strictHistory.getRecords().length', context), 0);
        assert.throws(
          () =>
            vm.runInContext(
              'new Logger({ handlers: [isolateFailure(() => Promise.resolve(), () => {})] }).info("invalid async handler");',
              context
            ),
          (error) => error.name === 'TypeError'
        );
      }

      if (name === 'recipe-async-delivery') {
        assert.equal(vm.runInContext('delivered[0].requestId', context), 'REQ-218');
        assert.equal(vm.runInContext('deliveryFailures[0].error.message', context), 'Destination unavailable');
        assert.throws(
          () => vm.runInContext('queue.enqueue({})', context),
          (error) => /closed/.test(error.message)
        );
        vm.runInContext(
          'const overflowQueue = createDeliveryQueue(() => {}, () => {}, 1); const overflowLogger = new Logger({ context: { requestId: "overflow" }, handlers: [overflowQueue.enqueue] }); overflowLogger.info("first", order);',
          context
        );
        assert.throws(
          () => vm.runInContext('overflowLogger.info("second", order)', context),
          (error) => /full/.test(error.message)
        );
        const closing = vm.runInContext('overflowQueue.close()', context);

        assert.equal(vm.runInContext('overflowQueue.close()', context), closing);
        await awaitCompletion(closing);
        await awaitCompletion(
          vm.runInContext(
            `(async () => {
          const attempted = [];
          const idleQueue = createDeliveryQueue(entry => { attempted.push(entry.message); }, () => {}, 2);
          const idleLogger = new Logger({ context: { requestId: "idle" }, handlers: [idleQueue.enqueue] });
          idleQueue.drain();
          idleLogger.info("accepted after idle drain", order);
          await idleQueue.close();
          __assert.equal(attempted.join(","), "accepted after idle drain");
        })()`,
            context
          )
        );
        await awaitCompletion(
          vm.runInContext(
            `(async () => {
          const attempted = [];
          let release;
          const lateQueue = createDeliveryQueue(entry => {
            attempted.push(entry.message);
            if (entry.message === "first") return new Promise(resolve => { release = resolve; });
          }, () => {}, 2);
          const lateLogger = new Logger({ context: { requestId: "late" }, handlers: [lateQueue.enqueue] });
          lateLogger.info("first", order);
          lateQueue.drain();
          await Promise.resolve();
          release();
          await Promise.resolve().then(() => {
            lateLogger.info("second", order);
            return lateQueue.close();
          });
          __assert.equal(attempted.join(","), "first,second");
        })()`,
            context
          )
        );
        await awaitCompletion(
          vm.runInContext(
            `(async () => {
          let observedDrain;
          const reentrantQueue = createDeliveryQueue(() => { observedDrain = reentrantQueue.drain(); }, () => {}, 2);
          new Logger({ context: { requestId: "reentrant" }, handlers: [reentrantQueue.enqueue] }).info("entry", order);
          const initialDrain = reentrantQueue.drain();
          await initialDrain;
          __assert.equal(observedDrain, initialDrain);
        })()`,
            context
          )
        );
      }

      if (name === 'formatter') {
        assert.equal(calls[0].args[0], '[checkout] warn: retrying');
        assert.equal(calls[0].args[1].attempt, 2);
      }

      if (name === 'levels') assert.deepEqual(calls[0].args, ['a notice']);
      if (name === 'self-removal')
        assert.deepEqual(
          calls.map((call) => call.args),
          [
            ['once:', 'first'],
            ['always:', 'first'],
            ['always:', 'second']
          ]
        );
      if (name === 'configuration') {
        assert.equal(vm.runInContext('same === logger && copy !== logger', context), true);
        assert.equal(vm.runInContext('copy.getName()', context), 'copy');
      }

      if (name === 'console-handler') {
        assert.equal(calls[0].method, 'warn');
        assert.equal(calls[0].args[0], 'Payment retry required');
        assert.equal(calls[0].args[1].orderId, 'ORD-1042');
      }

      if (name === 'lazy') {
        assert.equal(calls[0].args[0], 'Order pricing breakdown');
        assert.equal(calls[0].args[1].total, 42);
        assert.equal(vm.runInContext('calculations', context), 1);
      }

      if (name === 'context') {
        assert.deepEqual(
          calls.map((c) => Array.from(c.args)),
          [
            ['checkout', 'REQ-218', 'Validation completed'],
            ['checkout', 'REQ-218', 'Payment authorised'],
            ['checkout', 'REQ-218', 'Order confirmed']
          ]
        );
      }

      if (name === 'local-handler') {
        assert.deepEqual(
          calls.map((c) => c.method),
          ['warn', 'error', 'log']
        );
        assert.deepEqual(Array.from(calls[2].args[0]), ['Payment failed']);
        assert.equal(calls[0].args[0], '[warn] Retrying payment');
      }

      if (name === 'memory') {
        assert.deepEqual(Array.from(calls[0].args[0]), ['validated', 'saved', 'finished']);
        assert.equal(vm.runInContext('history.getRecords().length', context), 0);
      }

      if (name === 'request') {
        assert.equal(vm.runInContext('request.level === LogLevel.INFO', context), true);
        assert.equal(vm.runInContext('request.timestamp', context), Date.parse('2026-09-18T00:00:00.000Z'));
      }
    });
  }

  const unmarked = [...readme.matchAll(/```javascript\n([\s\S]*?)\n```/g)].filter((match) => {
    const prefix = readme.slice(0, match.index);

    return !/<!-- example:[\w-]+ -->\s*$/.test(prefix);
  });

  for (const file of [
    'Logger',
    'LogLevel',
    'LogRequest',
    'defaultLogger',
    'createHandler',
    'createOutputHandler',
    'createAsyncDelivery',
    'createMemoryHandler',
    'consoleHandler'
  ]) {
    const source = fs.readFileSync(path.join(apiRoot, 'src', file + '.js'), 'utf8');

    for (const [, body] of source.matchAll(/\/\*\*([\s\S]*?)\*\//g)) {
      const prose = body
        .split('\n')
        .map((line) => line.replace(/^\s*\* ?/, ''))
        .join('\n');
      const example = /@example\n([\s\S]*?)(?=\n@|$)/.exec(prose);

      if (example) unmarked.push([null, example[1].trim()]);
    }
  }

  for (const [index, [, code]] of unmarked.entries()) {
    it(`executes API reference example ${index + 1}`, async function () {
      const calls = [];
      const fakeConsole = Object.fromEntries(
        ['log', 'trace', 'debug', 'info', 'warn', 'error'].map((name) => [name, (...args) => calls.push(args)])
      );
      const previous = global.console;

      try {
        global.console = fakeConsole;
        const api = fresh();
        const context = vm.createContext({
          ...api,
          console: fakeConsole,
          require(name) {
            assert.equal(name, 'go-logs');

            return api;
          },
          __assert: {
            throws: assert.throws,
            deepEqual(left, right) {
              assert.deepEqual(structuredClone(left), structuredClone(right));
            }
          },
          __assertPrinted(run, expected) {
            const before = calls.length;

            run();
            assert.equal(calls.length, before + 1);
            assert.equal(calls[before].length, 1);
            assert.deepEqual(structuredClone(calls[before][0]), structuredClone(expected));
          }
        });
        const checked = withExpectations(code);

        await vm.runInContext(
          /\bawait\b/.test(code) ? '(async function () {\n' + checked + '\n})()' : checked,
          context,
          { filename: `README:reference-${index + 1}`, timeout: 1000 }
        );
      } finally {
        global.console = previous;
      }
    });
  }

  it('rejects incorrect result and exception annotations', function () {
    const context = vm.createContext({ __assert: assert });

    assert.throws(() => vm.runInContext(withExpectations('1 + 1; // => 3'), context), { name: 'AssertionError' });
    assert.throws(() => vm.runInContext(withExpectations('1 + 1; // => throws TypeError'), context), {
      name: 'AssertionError'
    });
    vm.runInContext(withExpectations('(() => { throw new TypeError("example"); })(); // => throws TypeError'), context);
  });
  for (const name of ['Error', 'TypeError', 'RangeError']) {
    it(`executes a matching throws ${name} annotation`, function () {
      const context = vm.createContext({ __assert: assert });

      vm.runInContext(withExpectations(`(() => { throw new ${name}("example"); })(); // => throws ${name}`), context);
    });
  }

  it('a throws Error annotation rejects a missing exception as an assertion failure', function () {
    const context = vm.createContext({ __assert: assert });

    assert.throws(() => vm.runInContext(withExpectations('1 + 1; // => throws Error'), context), {
      name: 'AssertionError'
    });
  });
  it('a throws Error annotation rejects a different error name as an assertion failure', function () {
    const context = vm.createContext({ __assert: assert });

    assert.throws(
      () =>
        vm.runInContext(withExpectations('(() => { throw new TypeError("example"); })(); // => throws Error'), context),
      { name: 'AssertionError' }
    );
  });
  it('executes the browser script example with the shipped bundle', function () {
    const metadata = JSON.parse(fs.readFileSync(path.join(packageRoot, 'package.json'), 'utf8'));
    const cdnPrefix = 'https://cdn.jsdelivr.net/npm/' + metadata.name + '@' + metadata.version + '/';
    const match = readme
      .replaceAll(cdnPrefix, '')
      .match(/```html\s*<script src="dist\/go-logs.min.js"><\/script>\s*<script>([\s\S]*?)<\/script>\s*```/);

    assert(match, 'Browser example should remain executable.');
    const calls = [];
    const context = vm.createContext({
      __assert: assert,
      console: {
        info: (...args) => {
          calls.push({ method: 'info', args });
        },
        debug: (...args) => {
          calls.push({ method: 'debug', args });
        },
        warn: (...args) => {
          calls.push({ method: 'warn', args });
        },
        error: (...args) => {
          calls.push({ method: 'error', args });
        }
      }
    });

    vm.runInContext(fs.readFileSync(path.join(packageRoot, 'dist/go-logs.min.js'), 'utf8'), context);
    vm.runInContext(withExpectations(match[1]), context);
    assert.deepEqual(JSON.parse(JSON.stringify(calls)), quickstartCalls);
  });
});
