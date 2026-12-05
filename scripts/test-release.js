'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const { root, packageRoot } = require('./package-layout');
const { candidate, parseArgs, run } = require('./release-tools');

for (const name of ['go-logs.js', 'go-logs.min.js']) {
  test(name + ' maps a real exception to its authored module and line', () => {
    const directory = process.env.GO_LOGS_PACKAGE_ROOT || packageRoot;
    const source = fs.readFileSync(path.join(directory, 'dist', name), 'utf8');

    assert.match(source, new RegExp('//# sourceMappingURL=' + name.replaceAll('.', '\\.') + '\\.map\\s*$'));
    const map = JSON.parse(fs.readFileSync(path.join(directory, 'dist', name + '.map'), 'utf8'));
    const original = fs.readFileSync(path.join(directory, 'src/createMemoryHandler.js'), 'utf8');
    const mapped = map.sources.findIndex((file) => file.endsWith('/src/createMemoryHandler.js'));

    assert.notEqual(mapped, -1, 'Source maps must reach authored modules rather than stop at the readable bundle');
    assert.equal(map.sourcesContent[mapped].replace(/\r\n/g, '\n'), original.replace(/\r\n/g, '\n'));
    const scope = {};

    require('node:vm').runInNewContext(source, scope, { filename: name });
    let thrown;

    try {
      scope.goLogs.createMemoryHandler({ capacity: 0 });
    } catch (error) {
      thrown = error;
    }

    assert.equal(thrown?.name, 'RangeError');
    const frame = /go-logs(?:\.min)?\.js:(\d+):(\d+)/.exec(thrown.stack);

    assert(frame, 'The real bundled exception must include a generated position');
    const entry = new (require('node:module').SourceMap)(map).findEntry(Number(frame[1]) - 1, Number(frame[2]) - 1);

    assert.match(entry.originalSource, /\/src\/createMemoryHandler\.js$/);
    const expectedLine = original.split(/\r?\n/).findIndex((line) => line.includes("throw new RangeError('capacity"));

    assert.notEqual(expectedLine, -1);
    assert.equal(entry.originalLine, expectedLine, 'The composed map must identify the exact authored throw line');
  });
}

test('CI actions use immutable commits and checkout credentials are not retained', () => {
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8');
  const actions = [...workflow.matchAll(/^\s+- uses: (\S+)/gm)].map((match) => match[1]);

  assert(actions.length > 0);
  for (const action of actions) assert.match(action, /^[\w-]+\/[\w-]+@[a-f0-9]{40}$/, action);
  assert.equal(
    [...workflow.matchAll(/persist-credentials: false/g)].length,
    actions.filter((action) => action.startsWith('actions/checkout@')).length
  );
});

test('CI default contributor jobs share the checked-in Node pin', () => {
  const file = path.join(root, '.nvmrc');

  assert(fs.existsSync(file), 'The shared workflow requires a checked-in contributor Node pin');
  assert.match(fs.readFileSync(file, 'utf8').trim(), /^\d+\.\d+\.\d+$/);
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8');

  assert.match(workflow.split('\n  verify:')[0], /node-version-file: \.nvmrc/);
  assert.match(workflow.split('\n  typescript-compatibility:')[1], /node-version-file: \.nvmrc/);
});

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
for (const configuration of ['environment', 'project npmrc']) {
  test('packing replaces stale archives despite inherited dry-run from ' + configuration, () => {
    const npmCli = process.env.npm_execpath;

    assert(npmCli, 'Run packing fixtures via npm run test:release so npm_execpath is available.');
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-pack-fixture-'));
    const env = { ...process.env };

    for (const key of Object.keys(env)) {
      if (key.toLowerCase() === 'npm_config_dry_run') delete env[key];
    }

    try {
      const output = path.join(temp, 'candidate output');
      const source = path.join(temp, 'package');

      fs.mkdirSync(path.join(temp, 'scripts'));
      fs.mkdirSync(source);
      for (const name of ['pack-package.js', 'package-layout.js', 'release-tools.js']) {
        fs.copyFileSync(path.join(__dirname, name), path.join(temp, 'scripts', name));
      }

      fs.writeFileSync(
        path.join(temp, 'package.json'),
        JSON.stringify({ private: true, scripts: { build: 'node build.cjs' } })
      );
      fs.writeFileSync(
        path.join(temp, 'build.cjs'),
        "require('node:fs').copyFileSync('next-payload.js', 'package/index.js');\n"
      );
      fs.writeFileSync(
        path.join(source, 'package.json'),
        JSON.stringify({ name: 'go-logs-pack-fixture', version: '1.0.0', main: 'index.js' })
      );
      const pack = (environment) => {
        const stdout = run(process.execPath, [path.join(temp, 'scripts/pack-package.js'), '--destination', output], {
          cwd: temp,
          env: environment
        });

        return JSON.parse(stdout.split(/\r?\n/).pop());
      };

      const installedPayload = (tarball, name) => {
        const consumer = path.join(temp, name);

        fs.mkdirSync(consumer);
        fs.writeFileSync(path.join(consumer, 'package.json'), '{"private":true}');
        run(
          process.execPath,
          [
            npmCli,
            'install',
            '--offline',
            '--ignore-scripts',
            '--no-audit',
            '--no-fund',
            '--package-lock=false',
            '--dry-run=false',
            tarball
          ],
          { cwd: consumer, env }
        );

        return run(process.execPath, ['-e', "process.stdout.write(require('go-logs-pack-fixture'))"], {
          cwd: consumer
        });
      };

      fs.writeFileSync(path.join(temp, 'next-payload.js'), "module.exports = 'OLD';\n");
      const original = pack({ ...env, npm_config_dry_run: 'false' });

      assert.equal(installedPayload(original.tarball, 'original consumer'), 'OLD');
      fs.writeFileSync(path.join(temp, 'next-payload.js'), "module.exports = 'NEW';\n");
      if (configuration === 'environment') env.npm_config_dry_run = 'true';
      else fs.writeFileSync(path.join(source, '.npmrc'), 'dry-run=true\n');

      const replacement = pack(env);

      assert.equal(fs.readFileSync(path.join(source, 'index.js'), 'utf8'), "module.exports = 'NEW';\n");
      assert.equal(installedPayload(replacement.tarball, 'updated consumer'), 'NEW');
      assert.equal(replacement.tarball, original.tarball);
      assert.notEqual(replacement.sha256, original.sha256);
      assert.equal(candidate(replacement.tarball).sha256, replacement.sha256);
      assert.equal(
        fs.readFileSync(replacement.tarball + '.sha256', 'utf8'),
        replacement.sha256 + '  ' + path.basename(replacement.tarball) + '\n'
      );
    } finally {
      fs.rmSync(temp, { recursive: true, force: true });
    }
  });
}

test('source-map validation rejects corrupted authored sources in both maps and normalises line endings', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-map-'));

  try {
    const directory = path.join(temp, 'package');

    fs.cpSync(process.env.GO_LOGS_PACKAGE_ROOT || packageRoot, directory, { recursive: true });
    const validate = require('./validate-package');

    validate(directory);
    for (const name of ['go-logs.js.map', 'go-logs.min.js.map']) {
      const file = path.join(directory, 'dist', name);
      const original = fs.readFileSync(file, 'utf8');
      const map = JSON.parse(original);
      const index = map.sources.findIndex((file) => file.endsWith('/src/Logger.js'));

      assert.notEqual(index, -1);
      map.sourcesContent[index] = map.sourcesContent[index].replace(/\r?\n/g, '\r\n');
      fs.writeFileSync(file, JSON.stringify(map));
      validate(directory);
      map.sourcesContent[index] += '\n// corrupted fixture\n';
      fs.writeFileSync(file, JSON.stringify(map));
      assert.throws(() => validate(directory), /Stale embedded source-map content/);
      fs.writeFileSync(file, original);
    }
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
    fs.copyFileSync(path.join(__dirname, 'test-completion.cjs'), path.join(temp, 'scripts/test-completion.cjs'));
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
    'test/temp/experiment.test.js': "throw Error('UNOWNED_EXPERIMENT_EXECUTED');\n",
    'test/.tmp/experiment.test.js': "throw Error('UNOWNED_EXPERIMENT_EXECUTED');\n",
    'scripts/test-unowned.js': "throw Error('UNOWNED_TOOLING_EXECUTED');\n"
  });

  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /OWNED_RUNTIME_TEST/);
  assert.doesNotMatch(result.stdout + result.stderr, /UNOWNED_(?:HELPER|TOOLING|EXPERIMENT)_EXECUTED/);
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

test('runtime runner accepts a partial name match and rejects zero executed cases', () => {
  const files = {
    'test/first.test.js': "require('node:test')('first case', () => {});",
    'test/second.test.js': "require('node:test')('second case', () => {});"
  };
  const selected = runtimeFixture(files, ['--test-name-pattern=^second case$']);

  assert.equal(selected.status, 0, selected.stdout + selected.stderr);
  const missing = runtimeFixture(files, ['--test-name-pattern=^missing case$']);

  assert.notEqual(missing.status, 0, missing.stdout + missing.stderr);
  assert.match(missing.stdout + missing.stderr, /No test cases completed/);
});

test('runtime runner rejects a premature zero exit alongside a completed file', () => {
  const result = runtimeFixture({
    'test/completed.test.js': "require('node:test')('completed case', () => {});",
    'test/unfinished.test.js': "require('node:test')('unfinished case', () => process.exit(0));"
  });

  assert.notEqual(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout + result.stderr, /test file exited without completing/i);
});

test('runtime runner retains completion records when a worker PID is reused', () => {
  const body =
    "Object.defineProperty(process, 'pid', { value: 1234 });\n" + "require('node:test')('completed case', () => {});\n";
  const result = runtimeFixture({ 'test/first.test.js': body, 'test/second.test.js': body }, ['--test-concurrency=1']);

  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test('the full runtime runner rejects a discovered file that registers no tests', () => {
  const result = runtimeFixture({
    'test/completed.test.js': "require('node:test')('completed case', () => {});",
    'test/empty.test.js': '// no tests'
  });

  assert.notEqual(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout + result.stderr, /No test cases completed in: test[/\\]empty\.test\.js/);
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

    const forbidden = "node -e \"require('fs').writeFileSync('LIFECYCLE_RAN', 'unexpected')\"";
    const source = path.join(temp, 'candidate-source');

    put(path.join(source, 'package.json'), {
      name: 'go-logs',
      version: privateManifest.version,
      main: 'index.js',
      scripts: { postinstall: forbidden }
    });
    put(path.join(source, 'index.js'), "exports.name = 'CANDIDATE';\n");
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

    return action({ temp, source, tarball, initial, install, directories });
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

test('installer loads candidate bytes without lifecycle hooks or checkout links', () => {
  consumerFixture(({ source, tarball, initial, install, directories }) => {
    const before = directories();
    const installed = install(tarball);

    try {
      assert.equal(installed.release.sha256, initial.sha256);
      assert.equal(installed.release.tarball, tarball);
      assert.equal(fs.lstatSync(installed.root).isSymbolicLink(), false);
      assert.deepEqual(require(installed.root), {
        name: 'CANDIDATE'
      });
      assert.notEqual(fs.realpathSync(installed.root), fs.realpathSync(source));
      assert.deepEqual(
        JSON.parse(
          run(process.execPath, ['-e', "console.log(JSON.stringify(require('go-logs')))"], { cwd: installed.temp })
        ),
        require(installed.root)
      );
      for (const directory of [source, installed.root]) {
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

test('the transferred TypeScript gate requires a unique producer digest before installing', () => {
  consumerFixture(({ tarball, initial, install }) => {
    const { withTransferredCandidate } = require('./release-tools');
    const directory = path.dirname(tarball);
    const sidecar = tarball + '.sha256';
    const record = fs.readFileSync(sidecar, 'utf8');
    const check = (callback) => withTransferredCandidate(directory, callback);
    const unexpected = () => assert.fail('Unverified archive reached installation');

    fs.unlinkSync(sidecar);
    assert.throws(() => check(unexpected), /missing.*digest record/i);
    for (const invalid of [
      'garbage',
      initial.sha256 + '\n',
      record + record,
      record.replace(path.basename(tarball), 'wrong.tgz')
    ]) {
      fs.writeFileSync(sidecar, invalid);
      assert.throws(() => check(unexpected), /Malformed.*digest record/);
    }

    fs.writeFileSync(sidecar, record.replace(initial.sha256, '0'.repeat(64)));
    assert.throws(() => check(unexpected), /SHA-256 mismatch/);
    fs.writeFileSync(sidecar, record);
    for (const extra of ['other.tgz', 'other.tgz.sha256']) {
      const file = path.join(directory, extra);

      fs.writeFileSync(file, 'ambiguous delivery');
      assert.throws(() => check(unexpected), /exactly one archive and matching digest record/);
      fs.unlinkSync(file);
    }

    check((selected) => {
      assert.deepEqual(selected, initial);
      const installed = install(selected.tarball);

      try {
        assert.equal(require(installed.root).name, 'CANDIDATE');
      } finally {
        installed.cleanup();
      }
    });
    assert.throws(() => check(() => fs.appendFileSync(tarball, 'changed during intake')), /changed during intake/);
  });
});

test('retained bundle verification compares both builds and source maps despite a valid digest', async () => {
  const build = require('./build');
  const install = require('./consumer-package');
  const validate = require('./validate-package');
  const { npm, digest } = require('./release-tools');
  const temp = fs.mkdtempSync(path.join(root, '.build-stage-'));

  try {
    const output = path.join(temp, 'package');
    const alternativeOutput = path.join(temp, 'crlf-package');
    const alternativeSources = path.join(temp, 'crlf-sources');
    const archives = path.join(temp, 'archives');

    fs.mkdirSync(archives);
    await build(output);
    fs.cpSync(output, alternativeSources, { recursive: true });
    for (const relative of ['index.js', 'LICENSE.md']) {
      const file = path.join(alternativeSources, relative);

      fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/\r?\n/g, '\r\n'));
    }

    await build(alternativeOutput, alternativeSources);
    for (const [input, relative, alter] of [
      [output, undefined, undefined],
      [alternativeOutput, undefined, undefined],
      [
        output,
        'dist/go-logs.min.js',
        (source) => source.replace('//# sourceMappingURL=', 'void 0;\n//# sourceMappingURL=')
      ],
      [output, 'dist/go-logs.js.map', (source) => source + '\n']
    ]) {
      const file = relative && path.join(input, relative);
      const original = file && fs.readFileSync(file, 'utf8');

      if (file) fs.writeFileSync(file, alter(original));
      const [packed] = JSON.parse(
        npm(['pack', '--ignore-scripts', '--dry-run=false', '--json', '--pack-destination', archives], { cwd: input })
      );
      const tarball = path.join(archives, packed.filename);
      const sha256 = digest(tarball);

      fs.writeFileSync(tarball + '.sha256', sha256 + '  ' + packed.filename + '\n');
      const consumer = install(tarball);

      try {
        assert.equal(consumer.release.sha256, sha256);
        validate(consumer.root);
        if (relative)
          await assert.rejects(() => build.assertBundlesMatch(consumer.root), {
            message: 'Retained artefact differs from a fresh build: ' + relative
          });
        else await build.assertBundlesMatch(consumer.root);
      } finally {
        consumer.cleanup();
        if (file) fs.writeFileSync(file, original);
      }
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
