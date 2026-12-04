'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

module.exports = function outputConsumer(directory, ts, runtimes = [process.execPath]) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-output-consumer-'));

  try {
    fs.writeFileSync(path.join(temp, 'package.json'), '{"private":true,"type":"commonjs"}');
    fs.mkdirSync(path.join(temp, 'node_modules'));
    fs.symlinkSync(
      directory,
      path.join(temp, 'node_modules/go-logs'),
      process.platform === 'win32' ? 'junction' : 'dir'
    );
    let source = fs.readFileSync(path.join(root, 'test/types/consumer/output-pipeline.ts'), 'utf8');

    if (directory === root)
      source = source.replace("'go-logs/createOutputHandler'", "'go-logs/src/createOutputHandler.js'");
    const [major, minor] = ts.version.split('.').map(Number);
    const modern = major > 4 || (major === 4 && minor >= 7);
    const modes = [
      [
        'CommonJS',
        ts.native ? ts.ModuleKind.Node16 : ts.ModuleKind.CommonJS,
        ts.native ? ts.ModuleResolutionKind.Node16 : ts.ModuleResolutionKind.NodeJs,
        '.ts',
        '.js'
      ]
    ];

    if (modern) modes.push(['Node16', ts.ModuleKind.Node16, ts.ModuleResolutionKind.Node16, '.mts', '.mjs']);
    for (const [name, module, moduleResolution, extension, emitted] of modes) {
      const file = path.join(temp, 'output-pipeline' + extension);

      fs.writeFileSync(file, source);
      const program = ts.createProgram([file], {
        strict: true,
        types: [],
        lib: ['lib.es2017.d.ts'],
        noUncheckedIndexedAccess: true,
        exactOptionalPropertyTypes: major > 4 || minor >= 4,
        skipLibCheck: false,
        noEmitOnError: true,
        target: ts.ScriptTarget.ES2017,
        module,
        moduleResolution,
        esModuleInterop: true,
        outDir: path.join(temp, name)
      });
      const errors = ts.getPreEmitDiagnostics(program);

      assert.equal(errors.length, 0, errors.map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' ')).join('\n'));
      assert.equal(program.emit().emitSkipped, false);
      for (const runtime of runtimes) {
        const version = execFileSync(runtime, ['--version'], { encoding: 'utf8' }).trim();

        if (name === 'Node16' && !require('./runtime-support')(version)) continue;
        const executable = path.join(temp, name, 'output-pipeline' + emitted);
        const monitor = "process.on('unhandledRejection',function(error){throw error;});";
        const args =
          name === 'CommonJS'
            ? ['-e', monitor + 'require(process.argv[1]);', executable]
            : [
                '--input-type=module',
                '-e',
                monitor + 'import(process.argv[1]).catch(function(error){throw error;});',
                require('node:url').pathToFileURL(executable).href
              ];

        execFileSync(runtime, args, { cwd: temp, stdio: 'pipe', timeout: 30000 });
        console.log('Combined typed output extension executed: TS ' + ts.version + ' ' + name + ' ' + version);
      }
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
};
