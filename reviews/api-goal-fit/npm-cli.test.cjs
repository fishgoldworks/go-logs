'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const resolveNpm = require('./npm-cli.cjs');

function fixture(run) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-npm-path-'));

  function file(name, content = '') {
    const target = path.join(root, name);

    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);

    return target;
  }

  const absentPackage = () => {
    throw new Error('No npm package');
  };

  try {
    run({ root, file, absentPackage });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

test('finds npm beside a Windows-style Node installation', () =>
  fixture(({ file, absentPackage }) => {
    const execPath = file('node/node.exe');
    const npm = file('node/node_modules/npm/bin/npm-cli.js');

    assert.equal(resolveNpm({ execPath, env: {}, resolvePackage: absentPackage }), npm);
  }));

test('finds npm in a Unix or nvm prefix lib directory', () =>
  fixture(({ file, absentPackage }) => {
    const execPath = file('prefix/bin/node');
    const npm = file('prefix/lib/node_modules/npm/bin/npm-cli.js');

    assert.equal(resolveNpm({ execPath, env: {}, resolvePackage: absentPackage }), npm);
  }));

test('explicit npm CLI takes precedence over npm_execpath', () =>
  fixture(({ file }) => {
    const explicit = file('explicit/npm-cli.js');
    const inherited = file('inherited/npm-cli.js');

    assert.equal(resolveNpm({ explicit, env: { npm_execpath: inherited } }), explicit);
  }));

test('honours npm_execpath without relying on the Node layout', () =>
  fixture(({ file }) => {
    const npm = file('arbitrary/npm-cli.js');

    assert.equal(resolveNpm({ execPath: file('runtime/node'), env: { npm_execpath: npm } }), npm);
  }));

test('resolves the npm package bin metadata for other installations', () =>
  fixture(({ file }) => {
    const manifest = file('system/npm/package.json', JSON.stringify({ bin: { npm: 'bin/npm-cli.js' } }));
    const npm = file('system/npm/bin/npm-cli.js');

    assert.equal(resolveNpm({ execPath: file('runtime/node'), env: {}, resolvePackage: () => manifest }), npm);
  }));

test('invalid overrides fail clearly instead of selecting another npm', () =>
  fixture(({ root, file }) => {
    const execPath = file('node/node.exe');

    file('node/node_modules/npm/bin/npm-cli.js');
    assert.throws(
      () => resolveNpm({ execPath, explicit: path.join(root, 'missing'), env: {} }),
      /npm.*override.*file/i
    );
    assert.throws(
      () => resolveNpm({ execPath, env: { npm_execpath: path.join(root, 'missing') } }),
      /npm.*override.*file/i
    );
  }));

test('missing npm gives explicit setup guidance', () =>
  fixture(({ file, absentPackage }) => {
    assert.throws(
      () => resolveNpm({ execPath: file('empty/node'), env: {}, resolvePackage: absentPackage }),
      /--npm.*npm_execpath/
    );
  }));
