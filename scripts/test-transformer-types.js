'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function check(directory, ts) {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-transformer-types-'));

  try {
    fs.writeFileSync(path.join(temporary, 'package.json'), '{"private":true,"type":"commonjs"}');
    fs.mkdirSync(path.join(temporary, 'node_modules'));
    fs.symlinkSync(
      directory,
      path.join(temporary, 'node_modules/go-logs'),
      process.platform === 'win32' ? 'junction' : 'dir'
    );
    const [major, minor] = ts.version.split('.').map(Number);
    const at = (a, b) => major > a || (major === a && minor >= b);
    const modes = ts.native
      ? [['Node16-CommonJS', ts.ModuleKind.Node16, ts.ModuleResolutionKind.Node16, false]]
      : [
          ['CommonJS', ts.ModuleKind.CommonJS, ts.ModuleResolutionKind.NodeJs, false],
          ['ESNext-legacy', ts.ModuleKind.ESNext, ts.ModuleResolutionKind.NodeJs, false]
        ];

    if (at(4, 7))
      modes.push(
        ['Node16', ts.ModuleKind.Node16, ts.ModuleResolutionKind.Node16, true],
        ['NodeNext', ts.ModuleKind.NodeNext, ts.ModuleResolutionKind.NodeNext, true]
      );
    if (at(5, 0)) modes.push(['Bundler', ts.ModuleKind.ESNext, ts.ModuleResolutionKind.Bundler, true]);
    let observations = 0;
    const suites = [];
    const unexpected = [];
    const prefix =
      "import {Logger,defaultLogger,LogLevel,LogRequest,LogRequestData,LoggingRequest,LogFilter,LogHandler,createOutputHandler,LogTransformer,LogReplacementInput,LogOutputFormatter,LogConsumer,OutputHandlerOptions} from 'go-logs';\ndeclare const request:LoggingRequest;declare const logger:Logger;\n";

    for (const suite of ['transformer-cases', 'transformer-runtime-obligations']) {
      const cases = require('../test/types/' + suite + '.cjs');

      for (const modern of [false, true])
        for (const [name, , body] of cases) {
          let source = body.replace(/from '\.\/candidate';/g, "from 'go-logs';");

          if (directory === root)
            source = source.replace(/'go-logs\/createMemoryHandler'/g, "'go-logs/src/createMemoryHandler.js'");
          fs.writeFileSync(path.join(temporary, suite + '-' + name + (modern ? '.mts' : '.ts')), prefix + source);
        }

      for (const [mode, module, moduleResolution, modern] of modes) {
        const files = cases.map(([name]) => path.join(temporary, suite + '-' + name + (modern ? '.mts' : '.ts')));
        const program = ts.createProgram(files, {
          strict: true,
          types: [],
          lib: ['lib.es2017.d.ts'],
          noUncheckedIndexedAccess: true,
          exactOptionalPropertyTypes: at(4, 4),
          noEmit: true,
          skipLibCheck: false,
          esModuleInterop: true,
          target: ts.ScriptTarget.ES2017,
          module,
          moduleResolution
        });
        const diagnostics = ts.getPreEmitDiagnostics(program);
        const own = new Set(files.map((file) => path.resolve(file)));
        const outside = diagnostics.filter((d) => !d.file || !own.has(path.resolve(d.file.fileName)));

        assert.equal(
          outside.length,
          0,
          ts.formatDiagnosticsWithColorAndContext(outside, {
            getCanonicalFileName: (f) => f,
            getCurrentDirectory: () => temporary,
            getNewLine: () => '\n'
          })
        );
        for (let i = 0; i < cases.length; i++) {
          const [name, expected] = cases[i];
          const errors = diagnostics.filter((d) => d.file && path.resolve(d.file.fileName) === files[i]);
          const expectedCodes =
            (ts.native && cases.nativeExpectedDiagnostics?.[name]) || cases.expectedDiagnostics?.[name];

          const description =
            ts.version +
            ' ' +
            mode +
            ' ' +
            name +
            ': ' +
            errors.map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' ')).join('\n');

          if ((errors.length === 0) !== expected) unexpected.push(description);
          if (!expected)
            if (!errors.every((d) => expectedCodes.includes(d.code)))
              unexpected.push(
                name +
                  ': unintended diagnostic ' +
                  errors.map((d) => d.code + ': ' + ts.flattenDiagnosticMessageText(d.messageText, ' ')).join('\n')
              );
          observations++;
        }
      }

      suites.push({ suite, cases: cases.length, modes: modes.length });
    }

    assert.equal(unexpected.length, 0, unexpected.join('\n'));

    const publicFile = path.resolve(directory, 'index.d.ts');
    const publicTypes = fs.readFileSync(publicFile, 'utf8');
    const strictFixture = fs
      .readFileSync(path.join(root, 'test/types/fixtures/strict-output-mutant.d.ts'), 'utf8')
      .replace(/^import .*?from 'go-logs';\r?\n/m, '');
    const begin = publicTypes.indexOf('/** Complete raw replacement input;');
    const end = publicTypes.indexOf('export interface LoggerOptions {', begin);

    assert(begin >= 0 && end > begin);
    const variants = [
      [
        'restore-strict-sync-guards',
        publicTypes.slice(0, begin) + strictFixture + '\n' + publicTypes.slice(end),
        'generic-forwarding',
        false,
        [2769]
      ],
      [
        'loosen-output-coupling',
        publicTypes.replace('consume: LogConsumer<Output, Receiver>;', 'consume: LogConsumer<any, Receiver>;'),
        'wrong-writer',
        true,
        []
      ],
      [
        'erase-receiver',
        publicTypes.replace(
          /LogHandler<ReceiverOf<Formatter \| Callbacks<Options>>>/g,
          '(request: LoggingRequest) => void'
        ),
        'transform-receiver-required',
        true,
        []
      ],
      [
        'revert-raw-input',
        publicTypes.replace('=> LogReplacementInput;', '=> LoggingRequest;'),
        'raw-contexts',
        false,
        [2322, 2375]
      ]
    ];
    const required = require('../test/types/transformer-cases.cjs');
    const nativeRoot = path.join(temporary, 'mutations');

    if (ts.native) {
      const packageCopy = path.join(nativeRoot, 'node_modules/go-logs');
      const copyDeclarations = (source, destination) => {
        fs.mkdirSync(destination, { recursive: true });
        for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
          if (entry.isDirectory() && entry.name === 'src')
            copyDeclarations(path.join(source, entry.name), path.join(destination, entry.name));
          else if (entry.isFile() && (/\.d\.(?:ts|mts|cts)$/.test(entry.name) || entry.name === 'package.json'))
            fs.copyFileSync(path.join(source, entry.name), path.join(destination, entry.name));
        }
      };

      copyDeclarations(directory, packageCopy);
    }

    let mutationsDetected = 0;

    for (const [name, source, target, expected, codes] of variants) {
      assert.notEqual(source, publicTypes, 'Mutation did not apply: ' + name);
      const fixture = required.find((c) => c[0] === target);
      const file = path.join(ts.native ? nativeRoot : temporary, 'mutation-' + name + '.ts');

      fs.writeFileSync(file, prefix + fixture[2]);
      function compile(types) {
        const options = {
          strict: true,
          types: [],
          lib: ['lib.es2017.d.ts'],
          noUncheckedIndexedAccess: true,
          exactOptionalPropertyTypes: at(4, 4),
          noEmit: true,
          skipLibCheck: false,
          target: ts.ScriptTarget.ES2017,
          module: ts.native ? ts.ModuleKind.Node16 : ts.ModuleKind.CommonJS,
          moduleResolution: ts.native ? ts.ModuleResolutionKind.Node16 : ts.ModuleResolutionKind.NodeJs
        };

        if (ts.native) {
          fs.writeFileSync(path.join(nativeRoot, 'node_modules/go-logs/index.d.ts'), types);

          const program = ts.createProgram([file], options);
          const diagnostics = ts.getPreEmitDiagnostics(program);

          assert(
            diagnostics.every((d) => d.file && path.resolve(d.file.fileName) === file),
            'Mutation produced outside diagnostics: ' + name
          );

          return diagnostics;
        }

        const host = ts.createCompilerHost(options);
        const get = host.getSourceFile.bind(host);

        host.getSourceFile = (name, version, ...rest) =>
          path.resolve(name).toLowerCase() === publicFile.toLowerCase()
            ? ts.createSourceFile(name, types, version, true)
            : get(name, version, ...rest);
        const program = ts.createProgram([file], options, host);
        const diagnostics = ts.getPreEmitDiagnostics(program);

        assert(
          diagnostics.every((d) => d.file && path.resolve(d.file.fileName) === file),
          'Mutation produced outside diagnostics: ' + name
        );

        return diagnostics;
      }

      const control = compile(publicTypes);

      assert.equal(control.length === 0, fixture[1], name + ' baseline');
      const errors = compile(source);

      assert.equal(
        errors.length === 0,
        expected,
        name +
          ' mutant: ' +
          errors.map((d) => d.code + ': ' + ts.flattenDiagnosticMessageText(d.messageText, ' ')).join('\n')
      );
      if (!expected)
        assert(
          errors.every((d) => codes.includes(d.code)),
          name + ' unintended mutation diagnostic'
        );
      assert.notEqual(expected, fixture[1]);
      mutationsDetected++;
    }

    const result = { compiler: ts.version, suites, observations, mutationsDetected, proposedOverlayUsed: false };

    console.log('Public transformer declarations: ' + JSON.stringify(result));

    return result;
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}

module.exports = check;
if (require.main === module) {
  const args = process.argv.slice(2);
  const directory = path.resolve(args[0] || root);
  const compiler = path.resolve(args[1] || require.resolve('typescript/bin/tsc'));

  check(directory, require('./lib/typescript-compiler')(compiler));
}
