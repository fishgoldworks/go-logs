'use strict';

// An explicitly selected compiler checks the same contracts at an isolated package boundary.
if (require.main === module && (process.env.TSC || process.argv.includes('--compiler'))) {
  require('./test-types-compatibility').cli();

  return;
}

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const compiler = require.resolve('typescript/bin/tsc');

function run(executable, args, cwd) {
  const result = spawnSync(executable, args, { cwd, encoding: 'utf8', timeout: 60000 });

  if (result.error) throw result.error;
  assert.equal(result.status, 0, executable + ' ' + args.join(' ') + '\n' + result.stdout + result.stderr);

  return result.stdout.trim();
}

function testTypes(packageRoot, runtimes) {
  assert(path.isAbsolute(packageRoot), '--package must be an absolute package root.');
  assert(fs.existsSync(path.join(packageRoot, 'index.d.ts')), 'Missing package declarations.');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-types-'));

  try {
    const declarationOptions = ['--noEmit', 'false', '--declaration', '--emitDeclarationOnly', '--outDir'];

    if (packageRoot === root) {
      run(
        process.execPath,
        [compiler, '-p', 'test/types/tsconfig.json', ...declarationOptions, path.join(temp, 'source-declarations')],
        root
      );
    }

    fs.mkdirSync(path.join(temp, 'node_modules'));
    // Resolve imports from a real package boundary, keeping its own dependency tree.
    fs.symlinkSync(
      packageRoot,
      path.join(temp, 'node_modules/go-logs'),
      process.platform === 'win32' ? 'junction' : 'dir'
    );
    // Repeat the complete positive/negative declaration suite at the installed
    // package boundary, including every supported source-entry declaration.
    for (const name of fs.readdirSync(path.join(root, 'test/types'))) {
      if (!/\.(?:ts|mts|json)$/.test(name)) continue;
      const source = fs.readFileSync(path.join(root, 'test/types', name), 'utf8');

      fs.writeFileSync(path.join(temp, name), source.replace(/(['"])\.\.\/\.\.\//g, '$1go-logs/'));
    }

    run(
      process.execPath,
      [
        compiler,
        '-p',
        path.join(temp, 'tsconfig.json'),
        ...declarationOptions,
        path.join(temp, 'package-declarations')
      ],
      temp
    );
    const fixture = fs.readFileSync(path.join(root, 'test/types/consumer/default-import.ts'), 'utf8');

    fs.writeFileSync(path.join(temp, 'consumer.cts'), fixture);
    fs.writeFileSync(path.join(temp, 'consumer.mts'), fixture);
    fs.copyFileSync(path.join(root, 'test/types/consumer/focused-import.mts'), path.join(temp, 'focused-import.mts'));
    const cjsEntries = [];
    const esmEntries = [];

    if (packageRoot !== root) {
      const fixture = require('./function-entry-types');
      const names = Object.keys(require('./lib/load-library')(packageRoot));

      cjsEntries.push('function-entries.cts');
      esmEntries.push('function-entries.mts');
      fs.writeFileSync(path.join(temp, cjsEntries[0]), fixture(names, false));
      fs.writeFileSync(path.join(temp, esmEntries[0]), fixture(names, true));
    }

    const common = [
      '--declaration',
      '--strict',
      '--isolatedModules',
      '--noUncheckedIndexedAccess',
      '--exactOptionalPropertyTypes',
      '--forceConsistentCasingInFileNames',
      '--noEmitOnError',
      '--skipLibCheck',
      'false',
      '--target',
      'ES2017',
      '--lib',
      'ES2017'
    ];

    fs.copyFileSync(
      path.join(root, 'test/types/consumer/downstream-augmentation.ts'),
      path.join(temp, 'downstream-augmentation.ts')
    );
    run(
      process.execPath,
      [
        compiler,
        ...common,
        '--noEmit',
        '--module',
        'Node16',
        '--moduleResolution',
        'Node16',
        'downstream-augmentation.ts'
      ],
      temp
    );
    // UMD globals belong to script consumers, not to Node16 module fixtures.
    const globalFixture = fs.readFileSync(path.join(root, 'test/types/consumer/umd-global.ts'), 'utf8');

    fs.writeFileSync(path.join(temp, 'consumer-global.ts'), globalFixture);
    run(
      process.execPath,
      [
        compiler,
        ...common.filter((option) => option !== '--isolatedModules'),
        '--noEmit',
        '--module',
        'None',
        '--moduleResolution',
        'Node',
        path.join(packageRoot, 'index.d.ts'),
        'consumer-global.ts'
      ],
      temp
    );
    for (const interop of [false, true]) {
      const output = path.join(temp, interop ? 'interop' : 'direct');

      run(
        process.execPath,
        [
          compiler,
          ...common,
          '--module',
          'CommonJS',
          '--moduleResolution',
          'Node',
          '--esModuleInterop',
          String(interop),
          '--outDir',
          output,
          'consumer.cts',
          ...cjsEntries
        ],
        temp
      );
      for (const runtime of runtimes) run(runtime, [path.join(output, 'consumer.cjs')], temp);
    }

    run(
      process.execPath,
      [
        compiler,
        ...common,
        '--verbatimModuleSyntax',
        '--module',
        'Node16',
        '--moduleResolution',
        'Node16',
        '--outDir',
        path.join(temp, 'esm'),
        'consumer.mts',
        'focused-import.mts',
        ...esmEntries
      ],
      temp
    );
    // Strict modern resolution must retain the focused and root ESM shapes.
    for (const [module, resolution] of [
      ['NodeNext', 'NodeNext'],
      ['ESNext', 'Bundler']
    ]) {
      run(
        process.execPath,
        [
          compiler,
          ...common,
          '--noEmit',
          '--verbatimModuleSyntax',
          '--module',
          module,
          '--moduleResolution',
          resolution,
          'focused-import.mts',
          ...esmEntries
        ],
        temp
      );
    }

    for (const runtime of runtimes) {
      const version = run(runtime, ['--version'], temp);

      if (require('./runtime-support')(version)) {
        run(runtime, [path.join(temp, 'esm/consumer.mjs')], temp);
        run(runtime, [path.join(temp, 'esm/focused-import.mjs')], temp);
      }
    }

    require('./test-transformer-types')(packageRoot, require('typescript'));
    require('./test-output-consumer')(packageRoot, require('typescript'), runtimes);
    if (packageRoot !== root) require('./documentation-types')(packageRoot, require('typescript'), runtimes);
    console.log(
      'Compiled and executed default/named TypeScript consumers (CommonJS interop on/off; native ESM where supported).'
    );
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

module.exports = testTypes;
if (require.main === module) {
  let packageRoot = root;
  const runtimes = [];

  for (let i = 2; i < process.argv.length; i++) {
    if (process.argv[i] === '--package' && process.argv[i + 1]) {
      packageRoot = process.argv[++i];
    } else if (process.argv[i] === '--node' && process.argv[i + 1]) {
      runtimes.push(process.argv[++i]);
    } else throw new Error('Usage: node scripts/test-types.js [--package <absolute root>] [--node <node executable>]');
  }

  testTypes(packageRoot, runtimes.length ? runtimes : [process.execPath]);
}
