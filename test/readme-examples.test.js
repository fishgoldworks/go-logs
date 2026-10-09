'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const { spawnSync } = require('node:child_process');
const { describe, it } = require('node:test');
const root = path.resolve(__dirname, '..');
const packageRoot = require('./helpers/package-root');
const apiRoot = process.env.GO_LOGS_PACKAGE_ROOT ? packageRoot : root;
const readme = ['README.md', 'docs/API.md']
  .map((file) => fs.readFileSync(path.join(apiRoot, file), 'utf8').replace(/\r\n/g, '\n'))
  .join('\n');
function fresh() {
  for (const file of Object.keys(require.cache)) {
    if (file === path.join(apiRoot, 'index.js') || file.startsWith(path.join(apiRoot, 'src') + path.sep))
      delete require.cache[file];
  }
  // Node requires a forward slash here to force directory resolution on Windows.
  return require(apiRoot + '/');
}
const examples = [...readme.matchAll(/<!-- example:([\w-]+) -->\s*```(?:js|javascript)\n([\s\S]*?)\n```/g)];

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

describe('README examples', function () {
  it('contains executable examples for all primary usage patterns', function () {
    assert.deepEqual(
      examples.map((match) => match[1]).sort(),
      [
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
        'memory'
      ].sort()
    );
  });
  for (const [, name, code] of examples) {
    if (name === 'esm' || name === 'esm-named' || name === 'esm-focused') {
      it(`executes the ${name} example with native imports`, function () {
        const source =
          'import __assert from "node:assert/strict";\n' +
          withExpectations(code)
            .replaceAll('"go-logs"', JSON.stringify(pathToFileURL(path.join(apiRoot, 'index.js')).href))
            .replaceAll(
              '"go-logs/src/Logger.js"',
              JSON.stringify(pathToFileURL(path.join(apiRoot, 'src/Logger.js')).href)
            );
        const result = spawnSync(process.execPath, ['--input-type=module', '-e', source], {
          encoding: 'utf8',
          timeout: 10000
        });
        assert.equal(result.status, 0, result.stderr);
        assert.equal(result.stdout.trim(), 'hello from an ES module');
      });
      continue;
    }
    it(`executes the ${name} example and checks its output`, function () {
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
        vm.runInContext(withExpectations(code), context, { filename: `README:${name}`, timeout: 1000 });
      } finally {
        global.console = oldConsole;
      }
      const expectedCounts = {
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
        memory: 1
      };
      assert.equal(calls.length, expectedCounts[name]);
      if (name === 'default-logger')
        assert.deepEqual(
          calls.map((call) => call.method),
          ['info', 'warn']
        );
      if (name === 'custom-logger') assert.deepEqual(calls[0].args, ['info', 'hello', 42]);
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
        assert.equal(vm.runInContext('request.level === Level.INFO', context), true);
        assert.equal(vm.runInContext('request.timeStamp', context), Date.parse('2026-09-18T00:00:00.000Z'));
      }
    });
  }

  const unmarked = [...readme.matchAll(/```javascript\n([\s\S]*?)\n```/g)].filter((match) => {
    const prefix = readme.slice(0, match.index);
    return !/<!-- example:[\w-]+ -->\s*$/.test(prefix);
  });
  for (const file of ['Logger', 'Level', 'LogRequest', 'createHandler', 'createMemoryHandler', 'consoleHandler']) {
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
    it(`executes API reference example ${index + 1}`, function () {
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
        vm.runInContext(withExpectations(code), context, { filename: `README:reference-${index + 1}`, timeout: 1000 });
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
    const match = readme.match(
      /```html\s*<script src="dist\/go-logs.min.js"><\/script>\s*<script>([\s\S]*?)<\/script>\s*```/
    );
    assert(match, 'Browser example should remain executable.');
    const calls = [];
    const context = vm.createContext({
      __assert: assert,
      console: {
        info: (...args) => {
          calls.push(args);
        }
      }
    });
    vm.runInContext(fs.readFileSync(path.join(packageRoot, 'dist/go-logs.min.js'), 'utf8'), context);
    vm.runInContext(withExpectations(match[1]), context);
    assert.deepEqual(calls, [['hello from the browser']]);
  });
});
