'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');
const packageRoot = path.resolve(process.env.GO_LOGS_PACKAGE_ROOT || path.join(root, 'package'));

function benchmark(script, target, extra = []) {
  return spawnSync(
    process.execPath,
    [
      path.join(root, 'scripts', script),
      '--target',
      target,
      '--iterations',
      '1',
      '--samples',
      '1',
      '--warmup',
      '1',
      '--rounds',
      '1',
      ...extra
    ],
    { encoding: 'utf8', timeout: 10000, windowsHide: true }
  );
}

test('both benchmark workloads load directory entries ahead of neighbouring package.json files', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-benchmark-'));

  try {
    fs.writeFileSync(path.join(temp, 'package.json'), '{"unrelated":true}');
    const library = path.join(temp, 'package');

    fs.mkdirSync(library);
    const entry = path.join(library, 'entry.js');

    fs.writeFileSync(entry, 'module.exports = require(' + JSON.stringify(path.join(root, 'index.js')) + ');\n');
    fs.writeFileSync(path.join(library, 'package.json'), '{"main":"entry.js"}');
    for (const script of ['benchmark.js', 'benchmark-api.js']) {
      for (const target of [library, entry]) {
        const result = benchmark(script, target);

        assert.equal(result.error, undefined);
        assert.equal(result.status, 0, result.stdout + result.stderr);
      }
    }

    fs.unlinkSync(path.join(library, 'package.json'));
    fs.renameSync(entry, path.join(library, 'index.js'));
    for (const script of ['benchmark.js', 'benchmark-api.js']) {
      const result = benchmark(script, library);

      assert.equal(result.status, 0, result.stdout + result.stderr);
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('benchmark worker errors and bounded timeouts fail with distinct diagnostics', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-benchmark-failure-'));

  try {
    const target = path.join(temp, 'fixture.js');

    fs.writeFileSync(target, 'throw new Error("intentional worker failure");\n');
    const failed = benchmark('benchmark.js', target);

    assert.notEqual(failed.status, 0);
    assert.match(failed.stderr, /intentional worker failure/);
    fs.writeFileSync(target, 'while (true) {}\n');
    const timedOut = benchmark('benchmark.js', target, ['--timeout-ms', '100']);

    assert.notEqual(timedOut.status, 0);
    assert.match(timedOut.stderr, /Benchmark worker timed out after 100 ms/);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

const setupCases = [
  'construct-logger',
  'copy-logger',
  'bind-context',
  'construct-handler',
  'construct-history',
  'history-write-only',
  'history-clear-refill'
];
const wrapCases = [64, 1024].flatMap((capacity) => [
  `history-snapshot-wrapped-middle-${capacity}`,
  `history-snapshot-wrapped-last-${capacity}`
]);

for (const [kind, cases] of [
  ['setup and direct history', setupCases],
  ['middle and final wrap positions', wrapCases]
]) {
  test(`API benchmarks measure ${kind} with paired samples and observable results`, () => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-benchmark-results-'));

    try {
      // Exercise the workload with the existing self-contained library, not a
      // replacement implementation. This is not a source-freshness assertion.
      const target = path.join(packageRoot, 'dist/go-logs.js');
      const output = path.join(temp, 'results.json');
      const result = benchmark('benchmark-api.js', target, [
        '--cases',
        cases.join(','),
        '--baseline',
        target,
        '--output',
        output
      ]);

      assert.equal(result.status, 0, result.stdout + result.stderr);
      const data = JSON.parse(fs.readFileSync(output, 'utf8'));

      assert.deepEqual(Object.keys(data.summary), cases);
      for (const label of ['baseline', 'candidate']) {
        assert.equal(data.runs[label].length, 1);
        const run = data.runs[label][0];

        assert.equal(run.target, target);
        for (const name of cases) {
          assert.deepEqual(run.checksums[name], [1], name);
          assert.equal(run.times[name].length, 1);
          assert.ok(Number.isFinite(run.times[name][0]) && run.times[name][0] >= 0, name);
        }
      }
    } finally {
      fs.rmSync(temp, { recursive: true, force: true });
    }
  });
}

test('benchmark CLI rejects unknown or duplicate case selections before producing measurements', () => {
  const target = path.join(packageRoot, 'dist/go-logs.js');

  for (const script of ['benchmark.js', 'benchmark-api.js']) {
    const name = script === 'benchmark.js' ? 'one-handler' : 'direct';

    for (const [selection, expected] of [
      ['not-a-workload', /Unknown benchmark case/],
      [`${name},${name}`, /Duplicate benchmark case/]
    ]) {
      const result = benchmark(script, target, ['--cases', selection]);

      assert.notEqual(result.status, 0);
      assert.match(result.stderr, expected);
      assert.doesNotMatch(result.stdout, /Baseline ns/);
    }
  }
});

test('benchmark CLI rejects invalid sample configuration without writing a results file', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-benchmark-options-'));

  try {
    const output = path.join(temp, 'invalid.json');

    for (const [flag, value, expected] of [
      ['--iterations', '0', /--iterations must be a positive integer/],
      ['--samples', '1.5', /--samples must be a positive integer/],
      ['--warmup', 'NaN', /--warmup must be a positive integer/],
      ['--rounds', '-1', /--rounds must be a positive integer/],
      ['--timeout-ms', '0', /--timeout-ms must be a positive integer/],
      ['--round-offset', '-1', /--round-offset must be a nonnegative integer/]
    ]) {
      // The helper supplies its positive defaults first; CLI picks the first
      // occurrence, so call directly to test each invalid value unambiguously.
      const result = spawnSync(
        process.execPath,
        [path.join(root, 'scripts/benchmark.js'), flag, value, '--output', output],
        { encoding: 'utf8', timeout: 10000, windowsHide: true }
      );

      assert.notEqual(result.status, 0, flag);
      assert.match(result.stderr, expected);
      assert.equal(fs.existsSync(output), false);
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('benchmark comparison rejects equal-length history snapshots with incorrect ordering', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-benchmark-order-'));

  try {
    const library = path.join(packageRoot, 'dist/go-logs.js');
    const candidate = path.join(temp, 'reordered.js');

    fs.writeFileSync(
      candidate,
      `const api = require(${JSON.stringify(library)});
module.exports = { ...api, createMemoryHandler(options) {
  const handler = api.createMemoryHandler(options);
  const getRecords = handler.getRecords;
  handler.getRecords = () => getRecords().reverse();
  return handler;
} };\n`
    );
    const output = path.join(temp, 'invalid-comparison.json');
    const result = benchmark('benchmark-api.js', candidate, [
      '--baseline',
      library,
      '--cases',
      'history-snapshot-wrapped-64',
      '--output',
      output
    ]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Candidate behavior differs for history-snapshot-wrapped-64/);
    assert.equal(fs.existsSync(output), false);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('public type checks resolve a package directory before its sibling package.json', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-type-directory-'));

  try {
    const supplied = path.resolve(process.env.GO_LOGS_PACKAGE_ROOT || path.join(root, 'package'));
    const directory = path.join(temp, 'package');

    fs.cpSync(supplied, directory, { recursive: true });
    fs.writeFileSync(path.join(temp, 'package.json'), '{"notTheLibrary":true}');
    const result = spawnSync(process.execPath, [path.join(root, 'scripts/test-types.js'), '--package', directory], {
      cwd: root,
      encoding: 'utf8',
      timeout: 120000,
      windowsHide: true
    });

    assert.equal(result.error, undefined);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Public transformer declarations/);
    assert.match(result.stdout, /Combined typed output extension executed/);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('tooling benchmark controls use the supplied candidate in an isolated checkout', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-tooling-candidate-'));

  try {
    for (const relative of [
      'scripts/test-tooling.js',
      'scripts/benchmark.js',
      'scripts/benchmark-api.js',
      'scripts/lib/benchmark.js',
      'scripts/lib/load-library.js',
      'benchmarks/core.js',
      'benchmarks/api.js'
    ]) {
      const destination = path.join(temp, relative);

      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.copyFileSync(path.join(root, relative), destination);
    }

    const supplied = path.resolve(process.env.GO_LOGS_PACKAGE_ROOT || path.join(root, 'package'));
    const env = { ...process.env, GO_LOGS_PACKAGE_ROOT: supplied };

    delete env.NODE_TEST_CONTEXT;
    const local = path.join(temp, 'package/dist/go-logs.js');

    function checkControls(label) {
      // Select the real candidate-consuming tests only; this regression must
      // not recursively invoke itself in the copied checkout.
      const result = spawnSync(
        process.execPath,
        [
          '--test',
          '--test-reporter=tap',
          '--test-name-pattern=^(?:API benchmarks measure |benchmark CLI rejects unknown or duplicate |benchmark comparison rejects equal-length )',
          path.join(temp, 'scripts/test-tooling.js')
        ],
        { cwd: temp, encoding: 'utf8', timeout: 30000, windowsHide: true, env }
      );

      assert.equal(result.error, undefined, label);
      assert.equal(result.status, 0, label + '\n' + result.stdout + result.stderr);
      assert.match(result.stdout, /# pass 4(?:\r?\n|$)/, label);
      assert.match(result.stdout, /# fail 0(?:\r?\n|$)/, label);
    }

    assert.equal(fs.existsSync(path.join(temp, 'package')), false);
    checkControls('no local package output');
    fs.mkdirSync(path.dirname(local), { recursive: true });
    fs.writeFileSync(local, 'throw Error("The local fallback must not be loaded");\n');
    checkControls('supplied candidate overrides a broken local package');
    // The standalone command retains its documented generated-package default.
    fs.copyFileSync(path.join(supplied, 'dist/go-logs.js'), local);
    delete env.GO_LOGS_PACKAGE_ROOT;
    checkControls('standalone tooling uses its local package output');
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
