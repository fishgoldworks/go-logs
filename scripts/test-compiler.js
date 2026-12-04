'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

test('compiler adapter selects the requested backend without falling back to the pinned compiler', () => {
  const load = require('./lib/typescript-compiler');
  const driver = load(require.resolve('typescript/bin/tsc'));

  assert.equal(driver.version, require('typescript').version);
  assert.equal(driver.native, false);
  assert.throws(() => load(path.join(os.tmpdir(), 'missing-go-logs-compiler')), /ENOENT|Cannot find|not found/);
});

test('native diagnostics retain file positions, codes, multiline messages and global errors', () => {
  const { parseDiagnostics } = require('./lib/typescript-compiler');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-compiler-parser-'));

  try {
    const file = path.join(directory, 'space (name).ts');

    fs.writeFileSync(file, '// first\nconst value: number = "wrong";\n');
    const result = parseDiagnostics(
      file + '(2,7): error TS2322: Type mismatch.\n  More information.\nerror TS5108: Removed option.\n',
      directory
    );

    assert.equal(result.length, 2);
    assert.equal(result[0].file.fileName, file);
    assert.equal(result[0].code, 2322);
    assert.equal(result[0].messageText, 'Type mismatch.\n  More information.');
    assert.deepEqual(result[0].file.getLineAndCharacterOfPosition(result[0].start), { line: 1, character: 6 });
    assert.equal(result[1].file, undefined);
    assert.equal(result[1].code, 5108);
    assert.throws(() => parseDiagnostics('Compiler crashed without diagnostics\n', directory), /Unrecognized/);
    assert.throws(() => parseDiagnostics(file + '(99,1): error TS2322: bad location\n', directory), /Invalid/);
    assert.throws(() => parseDiagnostics(file + '(2,99): error TS2322: bad location\n', directory), /Invalid/);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('native compiler checks fail closed and only emit when requested', () => {
  const { nativeDriver } = require('./lib/typescript-compiler');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-compiler-cli-'));

  try {
    const file = path.join(directory, 'fixture.ts');

    fs.writeFileSync(file, 'const value = 1;\n');
    const calls = [];
    const driver = nativeDriver('selected-tsc', '7.0.2', (args) => {
      calls.push(args);

      return { status: 0, stdout: '', stderr: '' };
    });
    const program = driver.createProgram([file], { noEmitOnError: true, types: [], module: driver.ModuleKind.Node16 });

    assert.deepEqual(driver.getPreEmitDiagnostics(program), []);
    assert.ok(calls[0].includes('--noEmit'));
    assert.equal(program.emit().emitSkipped, false);
    assert.equal(calls.length, 2);
    assert.ok(!calls[1].includes('--noEmit'));
    const failed = nativeDriver('selected-tsc', '7.0.2', () => ({ status: 2, stdout: '', stderr: '' }));

    assert.throws(() => failed.createProgram([file], {}), /without diagnostics/);
    const malformed = nativeDriver('selected-tsc', '7.0.2', () => ({ status: 0, stdout: 'unexpected', stderr: '' }));

    assert.throws(() => malformed.createProgram([file], {}), /Unrecognized/);
    const crashed = nativeDriver('selected-tsc', '7.0.2', () => ({
      status: 9,
      stdout: 'error TS2322: prior error\n',
      stderr: ''
    }));

    assert.throws(() => crashed.createProgram([file], {}), /failed unexpectedly/);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
