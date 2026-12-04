'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const trackTestCompletion = require('./test-completion.cjs');
const root = path.resolve(__dirname, '..');
// Explicit discovery keeps runtime tests separate from tooling and compiler fixtures.
const files = fs
  .readdirSync(path.join(root, 'test'))
  .filter((name) => name.endsWith('.test.js'))
  .sort()
  .map((name) => 'test/' + name);

if (files.length === 0) throw new Error('No runtime test files found in test/*.test.js.');
const args = process.argv.slice(2);
const result = trackTestCompletion(args, process.env, files, (preload, env) =>
  spawnSync(process.execPath, [...preload, '--test', ...args, ...files], { cwd: root, env, stdio: 'inherit' })
);

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
