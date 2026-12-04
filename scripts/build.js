'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const webpack = require('webpack');
const { minify } = require('terser');
const publish = require('./lib/build-output');
const validate = require('./validate-package');
const { root, sourceFiles, consumerManifest, generatedEntries } = require('./package-layout');

async function build(output, sources = root) {
  fs.mkdirSync(path.join(output, 'dist'), { recursive: true });
  for (const file of sourceFiles()) {
    fs.mkdirSync(path.dirname(path.join(output, file)), { recursive: true });
    fs.copyFileSync(path.join(sources, file), path.join(output, file));
  }

  for (const [file, source] of Object.entries(generatedEntries())) fs.writeFileSync(path.join(output, file), source);
  fs.writeFileSync(path.join(output, 'package.json'), JSON.stringify(consumerManifest(), null, 2) + '\n');
  const banner =
    '/*! go-logs ' +
    consumerManifest().version +
    '\n' +
    fs.readFileSync(path.join(output, 'LICENSE.md'), 'utf8').trim() +
    '\n*/';
  const compiler = webpack({
    context: output,
    mode: 'none',
    devtool: 'source-map',
    target: ['web', 'es2017'],
    entry: path.join(output, 'index.js'),
    resolve: { modules: [path.join(root, 'node_modules')] },
    output: {
      path: path.join(output, 'dist'),
      filename: 'go-logs.js',
      library: { name: 'goLogs', type: 'umd' },
      globalObject: "typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this"
    },
    plugins: [new webpack.BannerPlugin({ raw: true, banner })]
  });

  await new Promise((resolve, reject) => {
    compiler.run((error, stats) =>
      compiler.close((closeError) => {
        if (error || closeError) return reject(error || closeError);
        if (stats.hasErrors()) return reject(Error(stats.toString({ all: false, errors: true })));
        resolve();
      })
    );
  });
  const readable = fs.readFileSync(path.join(output, 'dist/go-logs.js'), 'utf8');
  const result = await minify(
    { 'go-logs.js': readable },
    {
      ecma: 2017,
      compress: { pure_getters: false, comparisons: false, typeofs: false },
      mangle: { properties: false },
      keep_fnames: true,
      keep_classnames: true,
      format: { comments: /^!|Copyright/ },
      sourceMap: {
        content: fs.readFileSync(path.join(output, 'dist/go-logs.js.map'), 'utf8'),
        filename: 'go-logs.min.js',
        url: 'go-logs.min.js.map',
        includeSources: true
      }
    }
  );

  fs.writeFileSync(path.join(output, 'dist/go-logs.min.js'), result.code + '\n');
  fs.writeFileSync(path.join(output, 'dist/go-logs.min.js.map'), result.map + '\n');
  validate(output);
}

module.exports = build;
module.exports.assertBundlesMatch = async function assertBundlesMatch(installed) {
  // Validation ties the authored files to this checkout. Reproduce the installed
  // line endings, which affect Webpack's source-map mappings and content.
  validate(installed);
  const temporary = fs.mkdtempSync(path.join(root, '.build-stage-'));

  try {
    await build(temporary, installed);
    for (const bundle of ['go-logs.js', 'go-logs.min.js']) {
      for (const file of [bundle, bundle + '.map']) {
        const relative = 'dist/' + file;

        assert.ok(
          fs.readFileSync(path.join(temporary, relative)).equals(fs.readFileSync(path.join(installed, relative))),
          'Retained artefact differs from a fresh build: ' + relative
        );
      }
    }
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
};

if (require.main === module) {
  assert.equal(process.argv.length, 2, 'Build accepts no partial-build options');
  require('./release-tools').run(process.execPath, ['scripts/docs.js'], { stdio: 'inherit' });
  publish(root, ['package'], (stage) => build(path.join(stage, 'package')))
    .then(() => console.log('Built and validated the complete consumer package.'))
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
}
