'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
// Explicit discovery keeps runtime tests separate from tooling and compiler fixtures.
const files = fs
  .readdirSync(path.join(root, 'test'))
  .filter((name) => name.endsWith('.test.js'))
  .sort();
if (files.length === 0) throw new Error('No runtime test files found in test/*.test.js.');
const result = spawnSync(
  process.execPath,
  ['--test', ...process.argv.slice(2), ...files.map((name) => 'test/' + name)],
  {
    cwd: root,
    stdio: 'inherit'
  }
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
