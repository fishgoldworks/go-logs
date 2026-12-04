'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const settings = {
  name: 'go-logs',
  minimum: '4.3.5',
  dom: false,
  unchecked: true,
  runtimeFile: 'consumer/default-import.ts'
};

function check({ compiler, directory, runtimes = [process.execPath] } = {}) {
  compiler = path.resolve(compiler || process.env.TSC || require.resolve('typescript/lib/tsc.js'));
  directory = path.resolve(
    directory || (fs.existsSync(path.join(root, 'package/package.json')) ? path.join(root, 'package') : root)
  );
  const ts = require('./lib/typescript-compiler')(compiler);
  const [major, minor] = ts.version.split('.').map(Number);
  const at = (a, b) => major > a || (major === a && minor >= b);
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), settings.name + '-compiler-'));
  const normalize = (file) => file.replace(/\\/g, '/');
  const expected = new Map();

  console.log('TypeScript ' + ts.version + ': ' + directory);
  try {
    fs.mkdirSync(path.join(temporary, 'node_modules'));
    // This package boundary preserves the selected installed package and its dependencies.
    // No paths/baseUrl aliases or ambient package shims participate in resolution.
    fs.symlinkSync(
      directory,
      path.join(temporary, 'node_modules', settings.name),
      process.platform === 'win32' ? 'junction' : 'dir'
    );
    fs.writeFileSync(path.join(temporary, 'package.json'), '{"private":true,"type":"commonjs"}');
    const fixtureRoot = path.join(root, 'test/types');
    const legacy = [];
    const modern = [];
    const esm = [];

    function write(source, name, old) {
      source = source.replace(/(['"])\.\.\/\.\.(?:\/index\.(?:mjs|js))?(?=['"/])/g, '$1' + settings.name);
      if (old && !at(3, 8)) source = source.replace(/import type /g, 'import ');
      const file = path.join(temporary, old ? 'legacy' : 'modern', name);

      fs.mkdirSync(path.dirname(file), { recursive: true });
      if (!at(3, 9)) {
        const marks = [];
        const lines = source.split('\n');

        for (let line = 0; line < lines.length; line++) {
          if (!lines[line].includes('@ts-expect-error')) continue;
          marks.push(line + 1);
          lines[line] = lines[line].replace('@ts-expect-error', 'expected-error');
        }

        expected.set(normalize(file), marks);
        source = lines.join('\n');
      }

      fs.writeFileSync(file, source);

      return file;
    }

    for (const name of fs.readdirSync(fixtureRoot)) {
      if (
        !/\.(?:cts|mts|ts)$/.test(name) ||
        ['browser.ts', 'browser-global.ts', 'global.ts', 'default-bundler.ts'].includes(name)
      )
        continue;
      // This accepted-use fixture uses syntax introduced in 4.4. All its checks
      // still run on supporting compilers; it does not set the package minimum.
      if (name === 'pattern-records.cts' && !at(4, 4)) continue;
      const source = fs.readFileSync(path.join(fixtureRoot, name), 'utf8');

      if (!name.endsWith('.mts')) legacy.push(write(source, name.replace(/\.cts$/, '.ts'), true));
      if (at(4, 7)) {
        const file = write(source, name, false);

        modern.push(file);
        if (name.endsWith('.mts')) esm.push(file);
      }
    }

    if (directory !== root) {
      const fixture = require('./function-entry-types');
      const names = Object.keys(require('./lib/load-library')(directory));

      legacy.push(write(fixture(names, false), 'function-entries.ts', true));
      if (at(4, 7)) {
        modern.push(write(fixture(names, false), 'function-entries.cts', false));
        const file = write(fixture(names, true), 'function-entries.mts', false);

        modern.push(file);
        esm.push(file);
      }
    }

    const libraries = settings.dom ? ['lib.es2017.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'] : ['lib.es2017.d.ts'];
    const options = {
      strict: true,
      skipLibCheck: false,
      types: [],
      noEmit: true,
      target: at(3, 8) ? ts.ScriptTarget.ES2020 : ts.ScriptTarget.ESNext,
      module: ts.native ? ts.ModuleKind.Node16 : ts.ModuleKind.CommonJS,
      moduleResolution: ts.native ? ts.ModuleResolutionKind.Node16 : ts.ModuleResolutionKind.NodeJs,
      esModuleInterop: true,
      lib: [...libraries.filter((x) => x !== 'lib.es2017.d.ts'), at(3, 8) ? 'lib.es2020.d.ts' : 'lib.esnext.d.ts']
    };

    if (at(3, 5)) options.allowUmdGlobalAccess = true;
    if (at(4, 1) && settings.unchecked) options.noUncheckedIndexedAccess = true;
    if (at(4, 4)) options.exactOptionalPropertyTypes = true;
    function compile(
      files,
      overrides = {},
      label = ts.native ? 'Node16 CommonJS resolution' : 'Legacy Node resolution'
    ) {
      const program = ts.createProgram(files, { ...options, ...overrides });
      const syntax = ts.native ? [] : program.getSyntacticDiagnostics();
      const diagnostics = ts.getPreEmitDiagnostics(program);
      const matched = new Set();
      const failures = diagnostics.filter((d) => {
        if (!d.file || d.start === undefined || syntax.includes(d)) return true;
        const file = normalize(d.file.fileName);
        const line = d.file.getLineAndCharacterOfPosition(d.start).line;

        if (!(expected.get(file) || []).includes(line)) return true;
        matched.add(file + ':' + line);

        return false;
      });

      for (const file of files)
        for (const line of expected.get(normalize(file)) || []) {
          if (!matched.has(normalize(file) + ':' + line))
            failures.push({
              category: ts.DiagnosticCategory.Error,
              code: 9999,
              messageText: 'Unused expected error: ' + file + ':' + (line + 1)
            });
        }

      if (failures.length)
        throw new Error(
          ts.formatDiagnostics(failures, {
            getCanonicalFileName: (f) => f,
            getCurrentDirectory: () => temporary,
            getNewLine: () => '\n'
          })
        );
      if (overrides.noEmit === false) assert.equal(program.emit().emitSkipped, false, 'Expected consumer output');
      console.log(label + ': ' + files.length + ' shared fixtures passed');
    }

    compile(legacy);
    if (at(4, 4))
      compile(
        legacy,
        { exactOptionalPropertyTypes: false },
        ts.native ? 'Node16 CommonJS non-exact optional properties' : 'Legacy non-exact optional properties'
      );
    if (ts.native)
      console.log('Legacy Node10 resolution: unavailable in this compiler; shared CJS fixtures checked with Node16');
    const baseline = write("import Subject = require('" + settings.name + "');\nvoid Subject;\n", 'baseline.ts', true);

    compile(
      [baseline],
      { lib: settings.name === 'go-event-bus' ? ['lib.es2020.d.ts'] : libraries },
      'Baseline ambient libraries'
    );
    if (at(4, 7)) {
      for (const mode of ['Node16', 'NodeNext'])
        compile(modern, { module: ts.ModuleKind[mode], moduleResolution: ts.ModuleResolutionKind[mode] }, mode);
    }

    if (at(5, 0) && esm.length) {
      // Before Preserve, use the existing ESNext Bundler fixtures: mixed
      // import-equals consumers are still checked in both native Node modes.
      const bundlerFiles =
        settings.bundlerFiles && !at(5, 4)
          ? settings.bundlerFiles.map((name) =>
              write(fs.readFileSync(path.join(fixtureRoot, name), 'utf8'), name, false)
            )
          : esm;

      compile(
        bundlerFiles,
        {
          module: at(5, 4) ? ts.ModuleKind.Preserve : ts.ModuleKind.ESNext,
          moduleResolution: ts.ModuleResolutionKind.Bundler
        },
        'Bundler'
      );
    }

    const globalName =
      settings.name === 'go-prop-path'
        ? 'browser-global.ts'
        : settings.name === 'go-url-query'
          ? 'global.ts'
          : settings.name === 'go-logs'
            ? 'consumer/umd-global.ts'
            : null;

    if (globalName) {
      const source = fs
        .readFileSync(path.join(fixtureRoot, globalName), 'utf8')
        .replace(/\.\.\/\.\.\/index\.d\.ts/g, normalize(path.join(directory, 'index.d.ts')));
      const globalFile = write(source, 'global.ts', true);

      compile(
        [path.join(directory, 'index.d.ts'), globalFile],
        { module: ts.native ? ts.ModuleKind.Node16 : ts.ModuleKind.None },
        'Browser global'
      );
    }

    // Execute only a safe accepted-use fixture, never the deliberate rejection suite.
    const runtime = settings.runtimeFile
      ? fs.readFileSync(path.join(fixtureRoot, settings.runtimeFile), 'utf8')
      : settings.runtime;
    const executable = write(runtime, 'runtime.ts', true);
    const output = path.join(temporary, 'emitted');

    compile(
      [executable],
      { noEmit: false, noEmitOnError: true, outDir: output, target: ts.ScriptTarget.ES2017 },
      'Emitted CommonJS'
    );
    for (const runtime of runtimes)
      process.stdout.write(
        execFileSync(runtime, [path.join(output, 'runtime.js')], {
          cwd: temporary,
          encoding: 'utf8',
          windowsHide: true
        })
      );
    console.log('Emitted CommonJS consumer executed');
    require('./test-transformer-types')(directory, ts);
    require('./test-output-consumer')(directory, ts, runtimes);
    if (directory !== root) require('./documentation-types')(directory, ts, runtimes);
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}

function cli() {
  const options = { runtimes: [process.execPath] };
  const args = process.argv.slice(2);

  while (args.length) {
    const option = args.shift();

    if (!['--compiler', '--package', '--node'].includes(option) || !args.length)
      throw new Error('Usage: npm run test:types -- --compiler path/to/tsc [--package package] [--node runtime]');
    if (option === '--node') options.runtimes.push(path.resolve(args.shift()));
    else options[option === '--compiler' ? 'compiler' : 'directory'] = args.shift();
  }

  check(options);
}

module.exports = { check, cli };
if (require.main === module) cli();
