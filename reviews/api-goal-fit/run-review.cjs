'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const options = { node: [], compiler: [] };

for (let i = 2; i < process.argv.length; i += 2) {
  const name = process.argv[i].replace(/^--/, '');

  assert(['repository', 'tarball', 'output', 'node', 'compiler', 'npm'].includes(name), 'Unknown option');
  assert(process.argv[i + 1], 'Missing option value');
  if (Array.isArray(options[name])) options[name].push(path.resolve(process.argv[i + 1]));
  else options[name] = path.resolve(process.argv[i + 1]);
}

assert(options.repository && options.tarball && options.output, 'Supply --repository, --tarball and --output');
fs.mkdirSync(options.output, { recursive: true });
const consumer = fs.mkdtempSync(path.join(options.output, 'consumer-'));
const results = {
  invocation: { executable: process.execPath, args: process.argv.slice(1), cwd: process.cwd() },
  host: process.version,
  platform: process.platform,
  architecture: process.arch,
  cpu: os.cpus()[0].model,
  archive: options.tarball,
  sha256: crypto.createHash('sha256').update(fs.readFileSync(options.tarball)).digest('hex'),
  consumer,
  commands: [],
  surfaces: [],
  compilers: [],
  measurements: {}
};

function save() {
  fs.writeFileSync(path.join(options.output, 'results.json'), JSON.stringify(results, null, 2) + '\n');
}

function run(label, executable, args, extra = {}) {
  const result = spawnSync(executable, args, {
    cwd: consumer,
    encoding: 'utf8',
    timeout: 120000,
    windowsHide: true,
    ...extra
  });

  results.commands.push({
    label,
    executable,
    args,
    cwd: extra.cwd || consumer,
    exitCode: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
    error: result.error && result.error.message
  });
  save();
  assert.equal(result.status, 0, label + '\n' + result.stdout + result.stderr + (result.error || ''));

  return result.stdout.trim();
}

async function main() {
  run('npm discovery regression tests', process.execPath, ['--test', path.join(__dirname, 'npm-cli.test.cjs')]);
  const npm = require('./npm-cli.cjs')({ explicit: options.npm });

  results.npmCli = npm;
  run('install exact archive offline', process.execPath, [
    npm,
    'install',
    '--prefix',
    consumer,
    '--offline',
    '--ignore-scripts',
    '--no-package-lock',
    '--no-audit',
    '--no-fund',
    options.tarball
  ]);
  const typeSources = ['extension-types.ts', 'combined-extension.ts'];

  for (const file of ['extensions.cjs', ...typeSources, 'esm-consumer.mjs'])
    fs.copyFileSync(path.join(__dirname, file), path.join(consumer, file));
  fs.writeFileSync(
    path.join(consumer, 'focused.cjs'),
    "'use strict';\nconst api = {};\n" +
      ['Logger', 'LogLevel', 'LogRequest', 'createHandler', 'createMemoryHandler']
        .map((name) => 'api.' + name + " = require('go-logs/" + name + "');")
        .join('\n') +
      "\nrequire('./extensions.cjs').exercise(api, 'installed function subpaths').then(r => console.log(JSON.stringify(r)), e => { console.error(e); process.exitCode=1; });\n"
  );
  const runtimes = [process.execPath, ...options.node].filter((value, index, array) => array.indexOf(value) === index);
  const installed = path.join(consumer, 'node_modules/go-logs');

  for (const runtime of runtimes) {
    const version = run('runtime version', runtime, ['--version']);

    for (const entry of ['index.js', 'dist/go-logs.js', 'dist/go-logs.min.js']) {
      const output = run(version + ' ' + entry, runtime, [path.join(consumer, 'extensions.cjs')], {
        env: { ...process.env, GO_LOGS_REVIEW_ENTRY: path.join(installed, entry) }
      });

      results.surfaces.push({ version, entry, result: JSON.parse(output) });
    }

    results.surfaces.push({
      version,
      entry: 'function subpaths',
      result: JSON.parse(run(version + ' focused subpaths', runtime, [path.join(consumer, 'focused.cjs')]))
    });
    const [major, minor] = version.slice(1).split('.').map(Number);

    if (major > 14 || (major === 14 && minor >= 13) || (major === 12 && minor >= 20)) {
      results.surfaces.push({
        version,
        entry: 'native ESM',
        result: JSON.parse(run(version + ' native ESM', runtime, [path.join(consumer, 'esm-consumer.mjs')]))
      });
    }
  }

  const fixtures = require('./extensions.cjs');

  for (const file of ['go-logs.js', 'go-logs.min.js']) {
    const sandbox = { console: {} };

    vm.runInNewContext(fs.readFileSync(path.join(installed, 'dist', file), 'utf8'), sandbox, {
      filename: file,
      timeout: 10000
    });
    results.surfaces.push({
      version: process.version,
      entry: 'script global in VM ' + file,
      result: await fixtures.exercise(sandbox.goLogs, 'VM goLogs global')
    });
  }

  const compilerPaths = options.compiler.length
    ? options.compiler
    : [path.join(options.repository, 'node_modules/typescript/lib/tsc.js')];

  for (const compiler of compilerPaths) {
    const ts = require(path.join(path.dirname(compiler), 'typescript.js'));
    const [major, minor] = ts.version.split('.').map(Number);
    const modern = major > 4 || (major === 4 && minor >= 7);
    const exact = major > 4 || (major === 4 && minor >= 4);
    const common = [
      '--strict',
      '--noUncheckedIndexedAccess',
      '--noEmitOnError',
      '--skipLibCheck',
      'false',
      '--target',
      'ES2017',
      '--lib',
      'ES2017',
      '--esModuleInterop',
      'true'
    ];

    if (exact) common.push('--exactOptionalPropertyTypes');
    const output = path.join(consumer, 'typed-' + ts.version);

    run('TypeScript ' + ts.version + ' legacy extension', process.execPath, [
      compiler,
      ...common,
      '--module',
      'CommonJS',
      '--moduleResolution',
      'node',
      '--outDir',
      output,
      ...typeSources
    ]);
    for (const runtime of runtimes)
      for (const source of typeSources)
        run('execute TS ' + ts.version + ' CommonJS ' + source, runtime, [
          path.join(output, source.replace(/\.ts$/, '.js'))
        ]);
    const esmSources = typeSources.map((source) => source.replace(/\.ts$/, '.mts'));

    for (let index = 0; index < typeSources.length; index++)
      fs.copyFileSync(path.join(consumer, typeSources[index]), path.join(consumer, esmSources[index]));
    if (modern) {
      const esmOutput = path.join(consumer, 'typed-esm-' + ts.version);

      for (const mode of ['Node16', 'NodeNext']) {
        run('TypeScript ' + ts.version + ' ' + mode, process.execPath, [
          compiler,
          ...common,
          '--module',
          mode,
          '--moduleResolution',
          mode,
          '--outDir',
          esmOutput,
          ...esmSources
        ]);
      }

      for (const runtime of runtimes) {
        const version = run('typed ESM runtime', runtime, ['--version']);
        const [a, b] = version.slice(1).split('.').map(Number);

        if (a > 14 || (a === 14 && b >= 13) || (a === 12 && b >= 20))
          for (const source of esmSources)
            run('execute TS ' + ts.version + ' native ESM ' + source, runtime, [
              path.join(esmOutput, source.replace(/\.mts$/, '.mjs'))
            ]);
      }

      if (major >= 5)
        run('TypeScript ' + ts.version + ' Bundler', process.execPath, [
          compiler,
          ...common,
          '--noEmit',
          '--module',
          'ESNext',
          '--moduleResolution',
          'Bundler',
          ...esmSources
        ]);
    }

    results.compilers.push({ version: ts.version, legacy: true, modern, fixtures: typeSources });
  }

  const footprint =
    "const fs=require('fs'),path=require('path');require(process.argv[1]);const root=path.resolve('node_modules/go-logs')+path.sep;const files=Object.keys(require.cache).filter(f=>f.startsWith(root));console.log(JSON.stringify({modules:files.length,bytes:files.reduce((n,f)=>n+fs.statSync(f).size,0),files:files.map(f=>path.relative(root,f))}));";

  for (const entry of ['go-logs', 'go-logs/info', 'go-logs/createHandler', 'go-logs/createMemoryHandler'])
    results.measurements[entry] = JSON.parse(
      run('fresh import footprint ' + entry, process.execPath, ['-e', footprint, entry])
    );
  const clock =
    "const {Logger,LogLevel,createHandler}=require('go-logs');const old=Date.now;let calls=0;Date.now=()=>{calls++;return 123;};const report={};try{function sample(k,l){calls=0;l.info('x');report[k]=calls;}sample('disabled',new Logger({level:LogLevel.OFF}));sample('empty',new Logger());sample('oneHandler',new Logger({handlers:[()=>{}]}));sample('localFormatting',new Logger({handlers:[createHandler(()=>{},{formatter:r=>'changed'})]}));}finally{Date.now=old;}console.log(JSON.stringify(report));";

  results.measurements.clockCalls = JSON.parse(run('clock work diagnostic', process.execPath, ['-e', clock]));
  results.measurements.files = {};
  for (const file of ['dist/go-logs.js', 'dist/go-logs.min.js', 'dist/go-logs.min.js.map']) {
    const data = fs.readFileSync(path.join(installed, file));

    results.measurements.files[file] = { bytes: data.length, gzipBytes: zlib.gzipSync(data, { level: 9 }).length };
  }

  results.measurements.archiveBytes = fs.statSync(options.tarball).size;
  results.measurements.runtimeDependencies = require(path.join(installed, 'package.json')).dependencies || {};
  results.success = true;
  save();
  console.log(
    JSON.stringify({
      success: true,
      surfaces: results.surfaces.length,
      scenariosPerSurface: results.surfaces[0].result.scenarios.length,
      compilers: results.compilers,
      measurements: results.measurements
    })
  );
}

main().catch((error) => {
  results.failure = error.stack;
  save();
  console.error(error);
  process.exitCode = 1;
});
