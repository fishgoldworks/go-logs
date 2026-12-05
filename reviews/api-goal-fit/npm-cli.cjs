'use strict';

const fs = require('node:fs');
const path = require('node:path');

module.exports = function resolveNpm({
  explicit,
  execPath = process.execPath,
  env = process.env,
  resolvePackage = () => require.resolve('npm/package.json')
} = {}) {
  function isFile(file) {
    try {
      return fs.statSync(file).isFile();
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false;
      throw error;
    }
  }

  const override = explicit || env.npm_execpath;

  if (override) {
    const file = path.resolve(override);

    if (!isFile(file)) throw new Error('npm CLI override must be an existing JavaScript CLI file: ' + file);

    return file;
  }

  const directory = path.dirname(execPath);
  const candidates = [
    path.join(directory, 'node_modules/npm/bin/npm-cli.js'),
    path.resolve(directory, '../lib/node_modules/npm/bin/npm-cli.js')
  ];

  for (const file of candidates) if (isFile(file)) return file;
  let manifest;

  try {
    manifest = resolvePackage();
  } catch (error) {
    if (error.code && error.code !== 'MODULE_NOT_FOUND') throw error;
  }

  if (manifest) {
    const metadata = JSON.parse(fs.readFileSync(manifest, 'utf8'));
    const bin = typeof metadata.bin === 'string' ? metadata.bin : metadata.bin && metadata.bin.npm;

    if (typeof bin === 'string') {
      const file = path.resolve(path.dirname(manifest), bin);

      if (isFile(file)) return file;
    }
  }

  throw new Error('Cannot find the npm JavaScript CLI. Pass --npm /path/to/npm-cli.js or set npm_execpath.');
};
