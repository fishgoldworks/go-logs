'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

function parseDiagnostics(output, cwd) {
  const diagnostics = [];

  for (const line of output.replace(/\r\n/g, '\n').split('\n')) {
    if (!line.trim()) continue;
    const located = /^(.*)\((\d+),(\d+)\): error TS(\d+): (.*)$/.exec(line);
    const global = /^error TS(\d+): (.*)$/.exec(line);

    if (located) {
      const fileName = path.resolve(cwd, located[1]);
      const text = fs.readFileSync(fileName, 'utf8');
      const starts = [0];

      for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
      const lineIndex = Number(located[2]) - 1;
      const character = Number(located[3]) - 1;

      if (starts[lineIndex] === undefined) throw new Error('Invalid compiler diagnostic position: ' + line);
      const lineText = text.slice(starts[lineIndex], starts[lineIndex + 1] ?? text.length).replace(/\r?\n$/, '');

      if (character < 0 || character > lineText.length)
        throw new Error('Invalid compiler diagnostic position: ' + line);
      diagnostics.push({
        code: Number(located[4]),
        category: 1,
        messageText: located[5],
        start: starts[lineIndex] + character,
        file: {
          fileName,
          getLineAndCharacterOfPosition(position) {
            let index = starts.length - 1;

            while (starts[index] > position) index--;

            return { line: index, character: position - starts[index] };
          }
        }
      });
    } else if (global) {
      diagnostics.push({ code: Number(global[1]), category: 1, messageText: global[2] });
    } else if (/^\s/.test(line) && diagnostics.length) {
      diagnostics.at(-1).messageText += '\n' + line;
    } else {
      throw new Error('Unrecognized compiler output: ' + line);
    }
  }

  return diagnostics;
}

function nativeDriver(compiler, version, execute) {
  const run =
    execute ||
    ((args) =>
      spawnSync(process.execPath, args, {
        encoding: 'utf8',
        windowsHide: true,
        maxBuffer: 32 * 1024 * 1024
      }));
  const format = (diagnostics) =>
    diagnostics.map((d) => (d.file ? d.file.fileName + ': ' : '') + 'TS' + d.code + ': ' + d.messageText).join('\n');

  function compile(files, options) {
    const args = [compiler, '--ignoreConfig', '--pretty', 'false', '--locale', 'en', '--noErrorTruncation'];

    for (const [key, raw] of Object.entries(options)) {
      if (raw === undefined) continue;
      const value = key === 'lib' ? raw.map((name) => name.replace(/^lib\.(.+)\.d\.ts$/, '$1')) : raw;

      args.push('--' + key, Array.isArray(value) ? value.join(',') : String(value));
    }

    const result = run(args.concat(files));

    if (result.error) throw result.error;
    if (![0, 1, 2].includes(result.status)) throw new Error('Selected compiler failed unexpectedly: ' + result.status);
    const diagnostics = parseDiagnostics((result.stdout || '') + (result.stderr || ''), process.cwd());

    if (result.status !== 0 && !diagnostics.length)
      throw new Error('Selected compiler exited without diagnostics: ' + result.status);
    if (result.status === 0 && diagnostics.length)
      throw new Error('Selected compiler reported errors with a successful exit: ' + format(diagnostics));

    return diagnostics;
  }

  return {
    version,
    native: true,
    ModuleKind: {
      CommonJS: 'CommonJS',
      ESNext: 'ESNext',
      Node16: 'Node16',
      NodeNext: 'NodeNext',
      Preserve: 'Preserve',
      None: 'None'
    },
    ModuleResolutionKind: { NodeJs: 'Node10', Node16: 'Node16', NodeNext: 'NodeNext', Bundler: 'Bundler' },
    ScriptTarget: { ES2017: 'ES2017', ES2020: 'ES2020', ESNext: 'ESNext' },
    DiagnosticCategory: { Error: 1 },
    createProgram(files, options, host) {
      if (host) throw new Error('Native compiler mutations require an isolated physical package');
      const diagnostics = compile(files, { ...options, noEmit: true });

      return {
        diagnostics,
        emit() {
          if (options.noEmit) throw new Error('Emission requested for a noEmit program');
          const errors = compile(files, options);

          return { emitSkipped: errors.length > 0, diagnostics: errors };
        }
      };
    },
    getPreEmitDiagnostics: (program) => program.diagnostics,
    flattenDiagnosticMessageText: (message) => message,
    formatDiagnostics: format,
    formatDiagnosticsWithColorAndContext: format
  };
}

function load(compiler) {
  compiler = path.resolve(compiler);
  if (path.basename(compiler) === 'typescript.js') compiler = path.join(path.dirname(compiler), 'tsc.js');
  const versionOutput = execFileSync(process.execPath, [compiler, '--version'], {
    encoding: 'utf8',
    windowsHide: true,
    stdio: 'pipe'
  });
  const match = /^Version (\d+\.\d+\.\d+(?:-[\w.-]+)?)\s*$/.exec(versionOutput);

  if (!match) throw new Error('Unrecognized selected compiler version: ' + versionOutput);
  const version = match[1];
  const major = Number(version.split('.')[0]);

  if (major >= 7) return nativeDriver(compiler, version);
  const api = path.join(
    path.dirname(compiler),
    path.basename(path.dirname(compiler)) === 'bin' ? '../lib/typescript.js' : 'typescript.js'
  );
  const ts = require(api);

  if (ts.version !== version) throw new Error('Selected compiler CLI and API versions differ');

  return {
    ...ts,
    native: false,
    createProgram(files, options, host) {
      return ts.createProgram(files, major === 6 ? { ...options, ignoreDeprecations: '6.0' } : options, host);
    }
  };
}

module.exports = load;
module.exports.parseDiagnostics = parseDiagnostics;
module.exports.nativeDriver = nativeDriver;
