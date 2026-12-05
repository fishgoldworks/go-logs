'use strict';

const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const consumerEngines = { node: '>=8.0.0' };
const packageRoot = path.join(root, 'package');
const files = [
  'index.js',
  'index.d.ts',
  'src',
  'dist',
  'README.md',
  'docs/API.md',
  'docs/migration.md',
  'docs/logger-pipeline.png',
  'docs/output-handler-pipeline.png',
  'CHANGELOG.md',
  'LICENSE.md'
];
// Point each public name at the module that owns its implementation.
const focusedSources = [
  'Logger',
  'LogLevel',
  'LogRequest',
  'defaultLogger',
  'consoleHandler',
  'createHandler',
  'createMemoryHandler',
  'createOutputHandler',
  'createAsyncDelivery'
];
const delegates = ['isLevelEnabled', 'log', 'trace', 'debug', 'info', 'warn', 'error', 'fatal', 'logLazy'];
const publicEntries = new Map([
  ...focusedSources.map((name) => [name, "require('./src/" + name + "')"]),
  ...delegates.map((name) => [name, "require('./src/internal/defaultLogging')." + name])
]);

function generatedEntries() {
  return Object.fromEntries(
    [...publicEntries].flatMap(([name, implementation]) => [
      [name + '.js', "'use strict';\nmodule.exports = " + implementation + ';\n'],
      [name + '.mjs', "import entry from './" + name + ".js';\nexport { entry as default, entry as " + name + ' };\n'],
      [name + '.d.ts', 'import { ' + name + " } from './index';\nexport = " + name + ';\n'],
      [name + '.d.mts', 'export { ' + name + ' as default, ' + name + " } from './index.js';\n"]
    ])
  );
}

function packageExports() {
  const exports = { '.': './index.js' };

  for (const name of publicEntries.keys()) {
    exports['./' + name] = {
      import: { types: './' + name + '.d.mts', default: './' + name + '.mjs' },
      require: { types: './' + name + '.d.ts', default: './' + name + '.js' },
      default: './' + name + '.js'
    };
    exports['./' + name + '.js'] = './' + name + '.js';
  }

  for (const name of focusedSources) {
    const base = './src/' + name;

    exports[base] = base + '.js';
    exports[base + '.js'] = base + '.js';
    exports[base + '.d.ts'] = base + '.d.ts';
  }

  for (const file of [
    'index.js',
    'index.d.ts',
    'package.json',
    ...files.filter((file) => file.endsWith('.md') || file.endsWith('.txt'))
  ]) {
    exports['./' + file] = './' + file;
  }

  exports['./index'] = './index.js';
  for (const file of ['go-logs', 'go-logs.min']) {
    exports['./dist/' + file] = './dist/' + file + '.js';
    exports['./dist/' + file + '.js'] = './dist/' + file + '.js';
  }

  exports['./dist/go-logs.js.map'] = './dist/go-logs.js.map';
  exports['./dist/go-logs.min.js.map'] = './dist/go-logs.min.js.map';

  return exports;
}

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
    'dependencies'
  ]) {
    if (source[key] !== undefined) result[key] = source[key];
  }

  result.engines = consumerEngines;
  result.unpkg = 'dist/go-logs.min.js';
  result.jsdelivr = 'dist/go-logs.min.js';
  result.exports = packageExports();
  result.files = [...files, ...Object.keys(generatedEntries())];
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

function inventory(directory, prefix = '', excludeExperiments = false) {
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .filter((entry) => !excludeExperiments || !entry.isDirectory() || !['temp', '.tmp'].includes(entry.name))
    .flatMap((entry) => {
      const relative = prefix + entry.name;

      return entry.isDirectory()
        ? inventory(path.join(directory, entry.name), relative + '/', excludeExperiments)
        : [relative];
    })
    .sort();
}

function sourceFiles() {
  return files
    .filter((file) => file !== 'src' && file !== 'dist')
    .concat(inventory(path.join(root, 'src'), 'src/', true))
    .sort();
}

module.exports = {
  root,
  packageRoot,
  files,
  consumerEngines,
  consumerManifest,
  inventory,
  sourceFiles,
  generatedEntries
};
