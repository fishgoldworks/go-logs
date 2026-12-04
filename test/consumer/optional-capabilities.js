'use strict';

// Runs actual package files with a separate global and module cache per case.
// No library module is loaded by the host before the capability setup runs.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Module = require('module');
const contractFactory = require('../helpers/optional-capabilities-contract');
const cases = contractFactory().cases;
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

function entries(directory, bundles) {
  const result = [{ name: 'root', file: 'index.js' }];

  focused.forEach(function (name) {
    result.push({ name: name, file: 'src/' + name + '.js', focused: name });
  });
  if (bundles)
    ['go-logs.js', 'go-logs.min.js'].forEach(function (bundle) {
      ['global', 'commonjs', 'amd', 'exports-only'].forEach(function (mode) {
        result.push({ name: bundle + ' ' + mode, file: 'dist/' + bundle, mode: mode });
      });
    });

  return result;
}

function check(directory, entry, scenario, transform, factory = contractFactory) {
  const sandbox = vm.createContext({});

  // Emulate a worker host as well as the VM's native globalThis. Each fallback
  // must be exercised with the other candidate actually present or absent.
  vm.runInContext('this.self = this;', sandbox);
  const realm = vm.runInContext('this', sandbox);
  const contract = vm.runInContext('(' + factory.toString() + ')()', sandbox);
  const state = contract.configure(realm, scenario);

  function source(filename) {
    const code = fs.readFileSync(filename, 'utf8');

    return transform ? transform(filename, code) : code;
  }

  const cache = Object.create(null);

  function load(filename) {
    if (cache[filename]) return cache[filename].exports;
    // Node's own resolver keeps installed dependency lookup honest, including
    // dependencies hoisted beside the installed package. Nothing is executed
    // through host require; all resolved JavaScript runs in the fresh realm.
    const module = new Module(filename);

    module.filename = filename;
    module.paths = Module._nodeModulePaths(path.dirname(filename));
    cache[filename] = module;
    const code = source(filename);
    const fn = vm.runInContext(Module.wrap(code), sandbox, {
      // VM wrappers have different offsets from Node's native CommonJS loader.
      // Give these fixture executions distinct names so coverage of the real
      // checkout files still comes from their normal, unmodified imports.
      filename: path.join(__dirname, 'realms', path.relative(directory, filename))
    });

    fn.call(
      module.exports,
      module.exports,
      function (request) {
        return load(Module._resolveFilename(request, module));
      },
      module,
      filename,
      path.dirname(filename)
    );

    return module.exports;
  }

  let api;

  if (entry.mode) {
    if (entry.mode === 'commonjs') vm.runInContext('this.exports = (this.module = {exports: {}}).exports;', sandbox);
    if (entry.mode === 'exports-only') vm.runInContext('this.exports = {};', sandbox);
    if (entry.mode === 'amd')
      vm.runInContext(
        'this.define = function (dependencies, factory) { this.amdResult = factory(); }; this.define.amd = {};',
        sandbox
      );
    vm.runInContext(source(path.join(directory, entry.file)), sandbox, { filename: entry.file });
    api =
      entry.mode === 'commonjs'
        ? realm.module.exports
        : entry.mode === 'exports-only'
          ? realm.exports.goLogs
          : entry.mode === 'amd'
            ? realm.amdResult
            : realm.goLogs;
  } else {
    const first = load(path.join(directory, entry.file));

    api = entry.focused ? load(path.join(directory, 'index.js')) : first;
    if (entry.focused) assert.strictEqual(api[entry.focused], first, 'Focused import identity changed');
  }

  contract.check(api, realm, state);
}

function run(directory, bundles) {
  let count = 0;

  entries(directory, bundles).forEach(function (entry) {
    cases.forEach(function (scenario) {
      try {
        check(directory, entry, scenario);
      } catch (error) {
        error.message = entry.name + ' / ' + scenario.name + ': ' + error.message;
        throw error;
      }

      count++;
    });
  });

  return count;
}

module.exports = { cases: cases, entries: entries, check: check, run: run };
if (require.main === module) {
  const directory = path.resolve(process.argv[2]);

  console.log('Optional capability checks: ' + run(directory, true) + ' on ' + process.version);
}
