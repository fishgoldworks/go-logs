'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const packageRoot = path.join(root, 'package');
const files = [
  'index.js',
  'index.d.ts',
  'src',
  'dist',
  'README.md',
  'docs/API.md',
  'CHANGELOG.md',
  'migration.md',
  'LICENSE.md',
  'THIRD-PARTY-NOTICES.txt'
];
function consumerManifest() {
  const source = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const result = {};
  for (const key of [
    'name',
    'version',
    'description',
    'author',
    'email',
    'license',
    'keywords',
    'homepage',
    'repository',
    'bugs',
    'main',
    'types',
    'engines',
    'dependencies'
  ]) {
    if (source[key] !== undefined) result[key] = source[key];
  }
  result.files = files;
  // Sort only manifest fields; nested export conditions and fallback arrays retain precedence.
  const fields = [
    'name',
    'version',
    'private',
    'description',
    'license',
    'author',
    'contributors',
    'email',
    'keywords',
    'homepage',
    'repository',
    'bugs',
    'funding',
    'type',
    'engines',
    'devEngines',
    'packageManager',
    'main',
    'module',
    'browser',
    'types',
    'typesVersions',
    'exports',
    'imports',
    'bin',
    'unpkg',
    'jsdelivr',
    'files',
    'sideEffects',
    'publishConfig',
    'scripts',
    'dependencies',
    'optionalDependencies',
    'peerDependencies',
    'peerDependenciesMeta',
    'devDependencies',
    'overrides',
    'resolutions'
  ];
  return Object.fromEntries(
    fields.filter((field) => Object.hasOwn(result, field)).map((field) => [field, result[field]])
  );
}
function inventory(directory, prefix = '') {
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const relative = prefix + entry.name;
      return entry.isDirectory() ? inventory(path.join(directory, entry.name), relative + '/') : [relative];
    })
    .sort();
}
function sourceFiles() {
  return files
    .filter((file) => file !== 'src' && file !== 'dist')
    .concat(inventory(path.join(root, 'src'), 'src/'))
    .sort();
}
module.exports = { root, packageRoot, files, consumerManifest, inventory, sourceFiles };
