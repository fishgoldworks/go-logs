'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const { root, packageRoot } = require('./package-layout');
const { candidate, parseArgs, run } = require('./release-tools');
test('consumer gates reject a missing explicit tarball before doing other work', () => {
  const missing = path.join(os.tmpdir(), 'go-logs-missing-' + process.pid + '.tgz');
  for (const script of ['test-package.js', 'test-artifacts.js', 'test-browser.js', 'verify.js']) {
    const result = spawnSync(process.execPath, [path.join(__dirname, script), '--tarball', missing], {
      cwd: root,
      encoding: 'utf8',
      timeout: 5000,
      windowsHide: true
    });
    assert.equal(result.error, undefined);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Missing supplied tarball/);
  }
});
test('release digest mismatch is rejected', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-digest-'));
  try {
    const tarball = path.join(temp, 'candidate.tgz');
    fs.writeFileSync(tarball, 'fixture');
    const initial = candidate(tarball);
    fs.writeFileSync(tarball + '.sha256', initial.sha256 + '  candidate.tgz\n');
    assert.equal(candidate(tarball).sha256, initial.sha256);
    fs.appendFileSync(tarball, 'changed');
    assert.throws(() => candidate(tarball), /SHA-256 mismatch/);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
test('source-map validation rejects corrupted embedded source and normalises line endings', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-map-'));
  try {
    const directory = path.join(temp, 'package');
    fs.cpSync(process.env.GO_LOGS_PACKAGE_ROOT || packageRoot, directory, { recursive: true });
    const validate = require('./validate-package');
    validate(directory);
    const file = path.join(directory, 'dist/go-logs.min.js.map');
    const map = JSON.parse(fs.readFileSync(file, 'utf8'));
    map.sourcesContent[0] = map.sourcesContent[0].replace(/\r?\n/g, '\r\n');
    fs.writeFileSync(file, JSON.stringify(map));
    validate(directory);
    map.sourcesContent[0] += '\n// corrupted fixture\n';
    fs.writeFileSync(file, JSON.stringify(map));
    assert.throws(() => validate(directory), /Stale embedded source-map content/);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
test('ordinary root packing invokes the private-root guard', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-guard-'));
  try {
    const npmCli =
      process.env.npm_execpath || path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
    const result = spawnSync(process.execPath, [npmCli, 'pack', '--pack-destination', temp], {
      cwd: root,
      encoding: 'utf8',
      timeout: 30000,
      windowsHide: true
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr + result.stdout, /development root is private/);
    assert.deepEqual(fs.readdirSync(temp), []);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

// Exercise the actual runtime launcher in a disposable checkout, not a copy of
// its discovery logic. Helpers deliberately fail if automatic discovery leaks in.
function runtimeFixture(files, args = []) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-runner-'));
  try {
    fs.mkdirSync(path.join(temp, 'scripts'));
    fs.mkdirSync(path.join(temp, 'test'));
    fs.copyFileSync(path.join(__dirname, 'test.js'), path.join(temp, 'scripts/test.js'));
    for (const [name, source] of Object.entries(files)) {
      const file = path.join(temp, name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, source);
    }
    // Node sets this for the outer test process. A nested CLI invocation must
    // act like the user launching npm test, not suppress its own test discovery.
    // Pin TAP explicitly because these probes inspect the child reporter output.
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    return spawnSync(process.execPath, [path.join(temp, 'scripts/test.js'), '--test-reporter=tap', ...args], {
      cwd: os.tmpdir(),
      encoding: 'utf8',
      timeout: 10000,
      windowsHide: true,
      env
    });
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

test('runtime runner rejects empty discovery instead of executing helper files', () => {
  const result = runtimeFixture({
    'test/helpers/fixture.js': "console.log('UNOWNED_HELPER_EXECUTED');\n"
  });
  assert.equal(result.error, undefined);
  assert.notEqual(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stderr, /No runtime test files found/);
  assert.doesNotMatch(result.stdout + result.stderr, /UNOWNED_HELPER_EXECUTED/);
});

test('runtime runner discovers owned tests from its root and excludes tooling and helper fixtures', () => {
  const result = runtimeFixture({
    'test/owned.test.js': "require('node:test')('OWNED_RUNTIME_TEST', () => {});\n",
    'test/helpers/fixture.js': "throw Error('UNOWNED_HELPER_EXECUTED');\n",
    'scripts/test-unowned.js': "throw Error('UNOWNED_TOOLING_EXECUTED');\n"
  });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /OWNED_RUNTIME_TEST/);
  assert.doesNotMatch(result.stdout + result.stderr, /UNOWNED_(?:HELPER|TOOLING)_EXECUTED/);
});

test('runtime runner propagates a failing owned test', () => {
  const result = runtimeFixture({
    'test/failure.test.js':
      "require('node:test')('OWNED_FAILURE', () => { require('node:assert/strict').fail('regression sentinel'); });\n"
  });
  assert.equal(result.error, undefined);
  assert.notEqual(result.status, 0);
  assert.match(result.stdout + result.stderr, /regression sentinel/);
});

test('runtime runner forwards supported test flags and rejects invalid Node flags', () => {
  const files = {
    'test/selection.test.js':
      "const test = require('node:test'); test('SELECTED', () => {}); " +
      "test('EXCLUDED', () => { throw Error('excluded body'); });\n"
  };
  const selected = runtimeFixture(files, ['--test-name-pattern=^SELECTED$']);
  assert.equal(selected.error, undefined);
  assert.equal(selected.status, 0, selected.stdout + selected.stderr);
  assert.match(selected.stdout, /SELECTED/);
  assert.doesNotMatch(selected.stdout + selected.stderr, /excluded body/);
  const invalid = runtimeFixture(files, ['--go-logs-invalid-node-option']);
  assert.equal(invalid.error, undefined);
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stderr, /bad option/);
});

test('runtime runner isolates module and global state between owned test files', () => {
  const body =
    "const assert = require('node:assert/strict'); const state = require('./helpers/state'); " +
    "require('node:test')('isolated state', () => { assert.equal(state.value, 0); " +
    'assert.equal(globalThis.__goLogsRunnerState, undefined); state.value++; ' +
    'globalThis.__goLogsRunnerState = true; });\n';
  const result = runtimeFixture({
    'test/a.test.js': body,
    'test/b.test.js': body,
    'test/helpers/state.js': 'module.exports = { value: 0 };\n'
  });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal((result.stdout.match(/# Subtest: isolated state/g) || []).length, 2);
});

test('release subprocess preserves arguments, output, working directory and environment', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-process-'));
  try {
    const output = run(
      process.execPath,
      ['-e', 'console.log(JSON.stringify([process.cwd(), process.env.GO_LOGS_RUN_TEST, process.argv[1]]))', 'a b; c'],
      { cwd: temp, env: { ...process.env, GO_LOGS_RUN_TEST: 'sentinel' } }
    );
    const [cwd, value, argument] = JSON.parse(output);
    assert.equal(fs.realpathSync(cwd), fs.realpathSync(temp));
    assert.equal(value, 'sentinel');
    assert.equal(argument, 'a b; c');
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('release subprocess rejects exit failures and includes diagnostics', () => {
  assert.throws(
    () => run(process.execPath, ['-e', "console.error('child failure sentinel'); process.exit(7)"]),
    (error) => error.code === 'ERR_ASSERTION' && error.actual === 7 && /child failure sentinel/.test(error.message)
  );
});

test('release subprocess rejects missing executables, termination and timeouts', () => {
  const missing = path.join(os.tmpdir(), 'go-logs-missing-executable-' + process.pid);
  assert.throws(
    () => run(missing, []),
    (error) => error.code === 'ENOENT'
  );
  assert.throws(
    () => run(process.execPath, ['-e', "process.kill(process.pid, 'SIGTERM')"]),
    (error) => error.code === 'ERR_ASSERTION' && error.actual !== 0
  );
  assert.throws(
    () => run(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { timeout: 100 }),
    (error) => error.code === 'ETIMEDOUT'
  );
});

test('release arguments preserve explicit candidates and repeated consumer runtimes', () => {
  const options = parseArgs(
    ['--tarball', 'candidate file.tgz', '--node', 'runtime one', '--browser', '--node', 'runtime two'],
    ['tarball', 'destination', 'node', 'browser']
  );
  assert.deepEqual(options, {
    tarball: path.resolve('candidate file.tgz'),
    nodes: [path.resolve('runtime one'), path.resolve('runtime two')],
    browser: true
  });
  assert.deepEqual(parseArgs(['--destination', 'candidates'], ['destination']), {
    nodes: [],
    destination: path.resolve('candidates')
  });
  for (const args of [
    ['candidate.tgz'],
    ['--unknown'],
    ['--tarball'],
    ['--tarball', '--browser'],
    ['--tarball', 'one.tgz', '--tarball', 'two.tgz'],
    ['--tarball', 'one.tgz', '--destination', 'candidates']
  ]) {
    assert.throws(() => parseArgs(args, ['tarball', 'destination', 'node', 'browser']), { code: 'ERR_ASSERTION' });
  }
});

test('candidate routing uses the explicit package root without silently falling back', () => {
  const helper = path.join(root, 'test/helpers/package-root.js');
  const probe = 'console.log(JSON.stringify(require(' + JSON.stringify(helper) + ')))';
  const env = { ...process.env };
  delete env.GO_LOGS_PACKAGE_ROOT;
  assert.equal(JSON.parse(run(process.execPath, ['-e', probe], { env })), packageRoot);
  const selected = path.join(os.tmpdir(), 'explicit candidate without built files');
  assert.equal(
    JSON.parse(run(process.execPath, ['-e', probe], { env: { ...env, GO_LOGS_PACKAGE_ROOT: selected } })),
    selected
  );
});

test('native ESM runtime selection follows the documented release-line boundaries', () => {
  const supportsNativeEsm = require('./runtime-support');
  for (const [version, expected] of [
    ['v8.0.0', false],
    ['v12.19.1', false],
    ['v12.20.0', true],
    ['v12.22.12', true],
    ['v13.14.0', false],
    ['v14.12.0', false],
    ['v14.13.0', true],
    ['v14.21.3', true],
    ['v16.0.0', true],
    ['v22.16.0\n', true],
    ['24.0.0', true]
  ])
    assert.equal(supportsNativeEsm(version), expected, version);
});

test('verification rejects absent or wrong minimum-runtime prerequisites before installation', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-prerequisite-'));
  try {
    const tarball = path.join(temp, 'candidate.tgz');
    // Only a candidate identity is needed before preflight; no install may run.
    fs.writeFileSync(tarball, 'prerequisite fixture');
    const env = { ...process.env };
    delete env.GO_LOGS_NODE8;
    for (const [runtime, expected] of [
      [undefined, /Set GO_LOGS_NODE8/],
      [process.execPath, /GO_LOGS_NODE8 must be exactly Node 8\.0\.0/]
    ]) {
      const result = spawnSync(process.execPath, [path.join(__dirname, 'verify.js'), '--tarball', tarball], {
        cwd: root,
        encoding: 'utf8',
        timeout: 5000,
        windowsHide: true,
        env: runtime ? { ...env, GO_LOGS_NODE8: runtime } : env
      });
      assert.equal(result.error, undefined);
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, expected);
      assert.doesNotMatch(result.stdout + result.stderr, /Verified release candidate|Cannot find module/);
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

// exercise the actual installer with a local, deliberately synthetic
// dependency and candidate. These are offline lifecycle/routing tests, not
// evidence for the go-logs runtime, pinned dependency authenticity or releases.
function consumerFixture(action) {
  const npmCli = process.env.npm_execpath;
  assert(npmCli, 'Run installer fixtures via npm run test:release so npm_execpath is available.');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-install-fixture-'));
  const invokeNpm = (args, cwd) => run(process.execPath, [npmCli, ...args], { cwd });
  const put = (file, data) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data));
  };
  try {
    const fixture = path.join(temp, 'checkout');
    const candidates = path.join(temp, 'candidates');
    fs.mkdirSync(candidates);
    const privateManifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    put(path.join(fixture, 'package.json'), privateManifest);
    for (const script of ['consumer-package.js', 'package-layout.js', 'release-tools.js']) {
      put(path.join(fixture, 'scripts', script), fs.readFileSync(path.join(__dirname, script)));
    }
    const dependency = path.join(fixture, 'node_modules/go-constant');
    const forbidden = "node -e \"require('fs').writeFileSync('LIFECYCLE_RAN', 'unexpected')\"";
    put(path.join(dependency, 'package.json'), {
      name: 'go-constant',
      version: privateManifest.dependencies['go-constant'],
      main: 'index.js',
      scripts: { prepack: forbidden, postinstall: forbidden }
    });
    put(path.join(dependency, 'index.js'), "module.exports = 'LOCAL_DEPENDENCY_FIXTURE';\n");
    const source = path.join(temp, 'candidate-source');
    put(path.join(source, 'package.json'), {
      name: 'go-logs',
      version: privateManifest.version,
      main: 'index.js',
      dependencies: { 'go-constant': privateManifest.dependencies['go-constant'] },
      scripts: { postinstall: forbidden }
    });
    put(path.join(source, 'index.js'), "exports.sentinel = require('go-constant'); exports.name = 'CANDIDATE';\n");
    const [packed] = JSON.parse(
      invokeNpm(['pack', '--ignore-scripts', '--json', '--pack-destination', candidates], source)
    );
    const tarball = path.join(candidates, packed.filename);
    const initial = candidate(tarball);
    fs.writeFileSync(tarball + '.sha256', initial.sha256 + '  ' + packed.filename + '\n');
    const scratch = path.join(temp, 'consumers');
    fs.mkdirSync(scratch);
    const filename = path.join(fixture, 'scripts/consumer-package.js');
    const localRequire = require('node:module').createRequire(filename);
    // Scope only the temporary-directory base; the installer and npm commands
    // are real. Do not inspect global temporary directories owned by other tests.
    const scopedRequire = (name) => (name === 'node:os' ? { ...os, tmpdir: () => scratch } : localRequire(name));
    scopedRequire.resolve = localRequire.resolve;
    const loaded = { exports: {} };
    require('node:vm').runInThisContext(
      '(function (require, module) {\n' + fs.readFileSync(filename, 'utf8') + '\n})',
      {
        filename
      }
    )(scopedRequire, loaded);
    const install = loaded.exports;
    const directories = () => fs.readdirSync(scratch).sort();
    return action({ temp, dependency, source, tarball, initial, install, put, directories });
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

test('installer loads candidate bytes and its local dependency without lifecycle hooks or checkout links', () => {
  consumerFixture(({ dependency, source, tarball, initial, install, directories }) => {
    const before = directories();
    const installed = install(tarball);
    try {
      assert.equal(installed.release.sha256, initial.sha256);
      assert.equal(installed.release.tarball, tarball);
      assert.equal(fs.lstatSync(installed.root).isSymbolicLink(), false);
      assert.deepEqual(require(installed.root), {
        sentinel: 'LOCAL_DEPENDENCY_FIXTURE',
        name: 'CANDIDATE'
      });
      assert.notEqual(fs.realpathSync(installed.root), fs.realpathSync(source));
      assert.deepEqual(
        JSON.parse(
          run(process.execPath, ['-e', "console.log(JSON.stringify(require('go-logs')))"], { cwd: installed.temp })
        ),
        require(installed.root)
      );
      for (const directory of [
        source,
        dependency,
        installed.root,
        path.join(installed.temp, 'node_modules/go-constant')
      ]) {
        assert.equal(fs.existsSync(path.join(directory, 'LIFECYCLE_RAN')), false);
      }
      assert.equal(candidate(tarball).sha256, initial.sha256);
    } finally {
      installed.cleanup();
      installed.cleanup();
    }
    assert.equal(fs.existsSync(installed.temp), false);
    assert.deepEqual(directories(), before);
  });
});

test('failed candidate installation propagates failure and removes temporary consumer files', () => {
  consumerFixture(({ temp, install, directories }) => {
    const before = directories();
    const corrupt = path.join(temp, 'invalid.tgz');
    fs.writeFileSync(corrupt, 'not a tar archive');
    assert.throws(() => install(corrupt), /TAR_BAD_ARCHIVE|TAR_ENTRY_INVALID|Unrecognized archive format/);
    assert.deepEqual(directories(), before);
  });
});

test('a mismatched local dependency version is rejected before installation and cleaned up', () => {
  consumerFixture(({ dependency, tarball, install, put, directories }) => {
    const before = directories();
    const manifest = JSON.parse(fs.readFileSync(path.join(dependency, 'package.json'), 'utf8'));
    manifest.version = '0.0.0';
    put(path.join(dependency, 'package.json'), manifest);
    assert.throws(() => install(tarball), { code: 'ERR_ASSERTION', actual: '0.0.0' });
    assert.equal(fs.existsSync(path.join(dependency, 'LIFECYCLE_RAN')), false);
    assert.deepEqual(directories(), before);
  });
});

test('a changed explicit candidate is rejected before creating a consumer', () => {
  consumerFixture(({ tarball, install, directories }) => {
    const before = directories();
    fs.appendFileSync(tarball, 'changed');
    assert.throws(() => install(tarball), /Tarball SHA-256 mismatch/);
    assert.deepEqual(directories(), before);
  });
});
