'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

// Compile the shipped examples themselves. Only explicitly marked ESM examples
// are excluded from legacy resolution; every other TypeScript fence must work there.
module.exports = function documentationTypes(directory, ts, runtimes = [process.execPath]) {
  const [major, minor] = ts.version.split('.').map(Number);
  const at = (a, b) => major > a || (major === a && minor >= b);
  const examples = ['README.md', 'docs/API.md'].flatMap((document, documentIndex) => {
    const markdown = fs.readFileSync(path.join(directory, document), 'utf8').replace(/\r\n/g, '\n');

    return [...markdown.matchAll(/(?:(<!-- typescript:esm -->)\s*)?```(?:typescript|ts)\n([\s\S]*?)\n```/g)].map(
      (match, index) => ({
        name: 'documentation-' + documentIndex + '-' + index,
        esm: Boolean(match[1]),
        source: match[2]
      })
    );
  });

  assert(examples.length > 0, 'Expected TypeScript documentation examples.');
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-documentation-types-'));

  try {
    fs.writeFileSync(path.join(temporary, 'package.json'), '{"private":true,"type":"commonjs"}');
    fs.mkdirSync(path.join(temporary, 'node_modules'));
    fs.symlinkSync(
      directory,
      path.join(temporary, 'node_modules/go-logs'),
      process.platform === 'win32' ? 'junction' : 'dir'
    );
    const legacy = [];
    const modern = [];

    for (const example of examples) {
      for (const extension of example.esm ? ['mts'] : ['ts', 'mts']) {
        const file = path.join(temporary, example.name + '.' + extension);

        fs.writeFileSync(file, example.source + '\n');
        (extension === 'ts' ? legacy : modern).push(file);
      }
    }

    const common = {
      strict: true,
      skipLibCheck: false,
      types: [],
      esModuleInterop: true,
      noUncheckedIndexedAccess: true,
      target: ts.ScriptTarget.ES2017,
      lib: ['lib.es2017.d.ts'],
      noEmitOnError: true,
      exactOptionalPropertyTypes: at(4, 4)
    };

    function compile(files, label, options, execute = false) {
      const output = path.join(temporary, label);
      const program = ts.createProgram(files, { ...common, outDir: output, ...options });
      const diagnostics = ts.getPreEmitDiagnostics(program);

      assert.equal(
        diagnostics.length,
        0,
        label +
          '\n' +
          ts.formatDiagnostics(diagnostics, {
            getCanonicalFileName: (file) => file,
            getCurrentDirectory: () => temporary,
            getNewLine: () => '\n'
          })
      );
      if (execute) {
        assert.equal(program.emit().emitSkipped, false, 'Expected documentation output.');
        const extension = label === 'commonjs' ? '.js' : '.mjs';

        for (const runtime of runtimes) {
          if (
            extension === '.mjs' &&
            !require('./runtime-support')(execFileSync(runtime, ['--version'], { encoding: 'utf8' }).trim())
          )
            continue;
          for (const file of files)
            execFileSync(runtime, [path.join(output, path.basename(file).replace(/\.(?:mts|ts)$/, extension))], {
              encoding: 'utf8',
              timeout: 10000,
              windowsHide: true
            });
        }
      }

      console.log('TypeScript documentation ' + ts.version + ' ' + label + ': ' + files.length + ' examples passed');
    }

    compile(
      legacy,
      'commonjs',
      {
        module: ts.native ? ts.ModuleKind.Node16 : ts.ModuleKind.CommonJS,
        moduleResolution: ts.native ? ts.ModuleResolutionKind.Node16 : ts.ModuleResolutionKind.NodeJs
      },
      true
    );
    if (!ts.native)
      compile(legacy, 'legacy-esm', {
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.NodeJs,
        noEmit: true
      });
    if (at(4, 7)) {
      for (const mode of ['Node16', 'NodeNext'])
        compile(
          modern,
          mode,
          { module: ts.ModuleKind[mode], moduleResolution: ts.ModuleResolutionKind[mode] },
          mode === 'Node16'
        );
    }

    if (at(5, 0))
      compile(modern, 'Bundler', {
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        noEmit: true
      });
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
};
