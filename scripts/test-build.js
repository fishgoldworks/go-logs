'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

for (const failure of ['generation', 'replace', 'restore', null])
  test(`staged build ${failure || 'success'} preserves complete output`, async () => {
    const owner = path.join(__dirname, 'lib/build-output.js');

    assert.ok(fs.existsSync(owner), 'A staged build owner is required');
    const publish = require(owner);
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'library-build-'));

    try {
      for (const name of ['dist', 'es']) {
        fs.mkdirSync(path.join(root, name));
        fs.writeFileSync(path.join(root, name, 'value'), 'old-' + name);
      }

      fs.writeFileSync(path.join(root, 'dist/stale-entry.js'), 'obsolete');
      const generate = async (stage) => {
        for (const name of ['dist', 'es']) {
          fs.mkdirSync(path.join(stage, name));
          fs.writeFileSync(path.join(stage, name, 'value'), 'new-' + name);
        }

        await new Promise((resolve) => setTimeout(resolve, 5));
        assert.equal(fs.readFileSync(path.join(root, 'dist/value'), 'utf8'), 'old-dist');
        if (failure === 'generation') throw Error('generation failed');
      };

      let replacementFailed = false;
      const rename = (from, to) => {
        if (failure && failure !== 'generation' && from.includes('.build-stage-') && to === path.join(root, 'es')) {
          replacementFailed = true;
          throw Error('replace failed');
        }

        if (
          failure === 'restore' &&
          replacementFailed &&
          from.includes('.build-backup-') &&
          to === path.join(root, 'dist')
        )
          throw Error('restore failed');
        fs.renameSync(from, to);
      };

      if (failure)
        await assert.rejects(
          publish(root, ['dist', 'es'], generate, rename),
          failure === 'restore'
            ? /backup retained/
            : new RegExp(failure === 'replace' ? 'replace failed' : 'generation failed')
        );
      else await publish(root, ['dist', 'es'], generate, rename);
      if (failure === 'restore') {
        const backup = fs.readdirSync(root).find((name) => name.startsWith('.build-backup-'));

        assert.ok(backup);
        assert.equal(fs.readFileSync(path.join(root, backup, 'dist/value'), 'utf8'), 'old-dist');
      } else {
        for (const name of ['dist', 'es'])
          assert.equal(fs.readFileSync(path.join(root, name, 'value'), 'utf8'), (failure ? 'old-' : 'new-') + name);
        assert.deepEqual(fs.readdirSync(root).sort(), ['dist', 'es']);
        assert.equal(fs.existsSync(path.join(root, 'dist/stale-entry.js')), Boolean(failure));
      }
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

// Exercise the real transaction with temporary files. Settlement is recorded
// separately from its value so rejection with undefined cannot look successful.
function settlement(promise) {
  return promise.then(
    (value) => ({ rejected: false, value }),
    (value) => ({ rejected: true, value })
  );
}

function put(directory, file, contents) {
  const filename = path.join(directory, file);

  fs.mkdirSync(path.dirname(filename), { recursive: true });
  fs.writeFileSync(filename, contents);
}

function loadWith(filename, replacements) {
  const localRequire = require('node:module').createRequire(filename);
  const scopedRequire = (name) => (Object.hasOwn(replacements, name) ? replacements[name] : localRequire(name));
  const loaded = { exports: {} };
  const wrapper = require('node:vm').runInThisContext(
    '(function (require, module) {\n' + fs.readFileSync(filename, 'utf8') + '\n})',
    { filename }
  );

  wrapper(scopedRequire, loaded);

  return loaded.exports;
}

for (const phase of ['generation', 'replacement']) {
  for (const reason of [undefined, null, false, 0, '', NaN, 'failure', new Error('failure')]) {
    const label =
      reason instanceof Error
        ? 'Error'
        : typeof reason === 'number'
          ? String(reason)
          : (JSON.stringify(reason) ?? 'undefined');

    test(`transaction preserves ${phase} rejection (${typeof reason}: ${label})`, async () => {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-build-rejection-'));

      try {
        put(root, 'package/value', 'old');
        const result = await settlement(
          require('./lib/build-output')(
            root,
            ['package'],
            async (stage) => {
              put(stage, 'package/value', 'new');
              if (phase === 'generation') throw reason;
            },
            (from, to) => {
              if (from.includes('.build-stage-')) throw reason;
              fs.renameSync(from, to);
            }
          )
        );

        assert.equal(result.rejected, true, 'A rejected build must not report completion');
        assert.equal(result.value, reason, 'The original rejection value must survive cleanup and recovery');
        assert.equal(fs.readFileSync(path.join(root, 'package/value'), 'utf8'), 'old');
        assert.deepEqual(fs.readdirSync(root), ['package']);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    });
  }
}

for (const phase of ['generation', 'replacement']) {
  test(`retains a nullish ${phase} rejection when stage cleanup also fails`, async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-build-cleanup-'));
    const cleanupError = new Error('stage cleanup denied');
    const publish = loadWith(path.join(__dirname, 'lib/build-output.js'), {
      'node:fs': {
        ...fs,
        rmSync(filename, options) {
          if (path.basename(filename).startsWith('.build-stage-')) throw cleanupError;
          fs.rmSync(filename, options);
        }
      }
    });

    try {
      put(root, 'package/value', 'old');
      const result = await settlement(
        publish(
          root,
          ['package'],
          async (stage) => {
            put(stage, 'package/value', 'new');
            if (phase === 'generation') throw undefined;
          },
          (from, to) => {
            if (from.includes('.build-stage-')) throw undefined;
            fs.renameSync(from, to);
          }
        )
      );

      assert.equal(result.rejected, true);
      assert(result.value instanceof AggregateError, 'Cleanup must not replace or erase the generation failure');
      assert.deepEqual(result.value.errors, [undefined, cleanupError]);
      assert.match(result.value.message, /stage cleanup failed at/);
      assert.equal(fs.readFileSync(path.join(root, 'package/value'), 'utf8'), 'old');
      assert.equal(fs.readdirSync(root).filter((name) => name.startsWith('.build-stage-')).length, 1);
      assert.equal(fs.readdirSync(root).filter((name) => name.startsWith('.build-backup-')).length, 0);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
}

for (const absent of ['missing', 'file']) {
  test(`validates a ${absent} staged output before moving any published output`, async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-build-incomplete-'));

    try {
      put(root, 'package/value', 'old');
      await assert.rejects(
        require('./lib/build-output')(root, ['package'], async (stage) => {
          if (absent === 'file') put(stage, 'package', 'not a directory');
        })
      );
      assert.equal(fs.readFileSync(path.join(root, 'package/value'), 'utf8'), 'old');
      assert.deepEqual(fs.readdirSync(root), ['package']);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
}

test('first build accepts normal undefined completion and repeat build replaces all output', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-first-build-'));

  try {
    const publish = require('./lib/build-output');

    for (const revision of ['first', 'second']) {
      const result = await publish(root, ['package'], async (stage) => {
        put(stage, 'package/value', revision);
        if (revision === 'first') put(stage, 'package/obsolete', 'first only');
      });

      assert.equal(result, undefined);
      assert.equal(fs.readFileSync(path.join(root, 'package/value'), 'utf8'), revision);
      assert.equal(fs.existsSync(path.join(root, 'package/obsolete')), revision === 'first');
      assert.deepEqual(fs.readdirSync(root), ['package']);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

for (const failureAt of ['compile', 'stats', 'close', 'minify', 'validate', null]) {
  test(`generation pipeline ${failureAt || 'success'} closes, minifies and validates in order`, async () => {
    // Compiler doubles make orchestration testable without installing tools.
    // They do not compile JavaScript and are never used by the release build.
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-pipeline-'));
    const events = [];
    const failure = new Error('pipeline ' + failureAt);
    const manifest = { name: 'go-logs', version: '2.0.0', main: 'index.js' };
    const authored = ['index.js', 'index.d.ts', 'src/value.js', 'LICENSE.md'];
    let readable, output;
    const previousStillPublished = () => {
      assert.equal(fs.readFileSync(path.join(root, 'package/previous'), 'utf8'), 'old output');
      assert.equal(fs.existsSync(path.join(root, 'package/index.js')), false);
    };

    try {
      for (const file of authored) put(root, file, 'authored ' + file + '\n');
      put(root, 'package/previous', 'old output');
      const webpack = (config) => {
        events.push('compile');
        output = config.output.path;
        assert.equal(config.context, path.dirname(output));
        assert.equal(config.entry, path.join(path.dirname(output), 'index.js'));
        assert.equal(config.resolve.modules[0], path.join(root, 'node_modules'));
        assert.deepEqual(config.target, ['web', 'es2017']);
        assert.equal(config.devtool, 'source-map');
        assert.equal(config.output.library.type, 'umd');
        const banner = config.plugins[0].options.banner;

        assert.match(banner, /go-logs 2\.0\.0/);
        assert(banner.includes(fs.readFileSync(path.join(root, 'LICENSE.md'), 'utf8').trim()));
        readable = banner + '\nreadable compiler fixture';

        return {
          run(callback) {
            setImmediate(() => {
              previousStillPublished();
              put(output, 'go-logs.js', readable);
              put(output, 'go-logs.js.map', 'readable source map fixture');
              callback(failureAt === 'compile' ? failure : null, {
                hasErrors: () => failureAt === 'stats',
                toString: () => 'compilation diagnostics'
              });
            });
          },
          close(callback) {
            events.push('close');
            setImmediate(() => {
              previousStillPublished();
              callback(failureAt === 'close' ? failure : null);
            });
          }
        };
      };

      webpack.BannerPlugin = class {
        constructor(options) {
          this.options = options;
        }
      };
      const build = loadWith(path.join(__dirname, 'build.js'), {
        webpack,
        terser: {
          async minify(input, options) {
            events.push('minify');
            previousStillPublished();
            assert.equal(input['go-logs.js'], readable);
            assert.equal(options.ecma, 2017);
            assert.equal(options.compress.pure_getters, false);
            assert.equal(options.mangle.properties, false);
            assert.equal(options.keep_fnames, true);
            assert.equal(options.keep_classnames, true);
            assert.equal(options.sourceMap.includeSources, true);
            assert.equal(options.sourceMap.content, 'readable source map fixture');
            if (failureAt === 'minify') throw failure;

            return { code: 'compact compiler fixture', map: 'source map fixture' };
          }
        },
        './package-layout': {
          root,
          sourceFiles: () => authored,
          consumerManifest: () => manifest,
          generatedEntries: () => ({})
        },
        './validate-package': (directory) => {
          events.push('validate');
          previousStillPublished();
          for (const file of authored) {
            assert.deepEqual(fs.readFileSync(path.join(directory, file)), fs.readFileSync(path.join(root, file)));
          }

          assert.deepEqual(JSON.parse(fs.readFileSync(path.join(directory, 'package.json'))), manifest);
          assert.equal(fs.readFileSync(path.join(output, 'go-logs.min.js'), 'utf8'), 'compact compiler fixture\n');
          assert.equal(fs.readFileSync(path.join(output, 'go-logs.min.js.map'), 'utf8'), 'source map fixture\n');
          if (failureAt === 'validate') throw failure;
        }
      });
      const result = await settlement(
        require('./lib/build-output')(root, ['package'], (stage) => build(path.join(stage, 'package')))
      );

      assert.equal(result.rejected, failureAt !== null);
      if (failureAt) {
        if (failureAt === 'stats') assert.match(result.value.message, /compilation diagnostics/);
        else assert.equal(result.value, failure);
        previousStillPublished();
      } else {
        assert.equal(fs.existsSync(path.join(root, 'package/previous')), false);
        assert.equal(
          fs.readFileSync(path.join(root, 'package/dist/go-logs.min.js'), 'utf8'),
          'compact compiler fixture\n'
        );
      }

      const expected = ['compile', 'close'];

      if (!['compile', 'stats', 'close'].includes(failureAt)) expected.push('minify');
      if (!['compile', 'stats', 'close', 'minify'].includes(failureAt)) expected.push('validate');
      assert.deepEqual(events, expected);
      assert.deepEqual(
        fs.readdirSync(root).filter((name) => name.startsWith('.build-')),
        []
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
}

for (const phase of ['stage', 'backup']) {
  test(`reports ${phase} cleanup failure after successful installation without discarding backups`, async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-post-build-'));
    const cleanupError = new Error(phase + ' cleanup denied');
    const publish = loadWith(path.join(__dirname, 'lib/build-output.js'), {
      'node:fs': {
        ...fs,
        rmSync(filename, options) {
          if (path.basename(filename).startsWith('.build-' + phase + '-')) throw cleanupError;
          fs.rmSync(filename, options);
        }
      }
    });

    try {
      put(root, 'package/value', 'old');
      const result = await settlement(publish(root, ['package'], async (stage) => put(stage, 'package/value', 'new')));

      assert.equal(result.rejected, true);
      assert.equal(result.value, cleanupError);
      assert.equal(fs.readFileSync(path.join(root, 'package/value'), 'utf8'), 'new');
      const backups = fs.readdirSync(root).filter((name) => name.startsWith('.build-backup-'));

      assert.equal(backups.length, 1);
      assert.equal(fs.readFileSync(path.join(root, backups[0], 'package/value'), 'utf8'), 'old');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
}

test('rollback keeps an unrestorable backup and reports original and recovery errors', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-retained-backup-'));
  const original = new Error('second replacement failed');
  const removal = new Error('cannot remove first replacement');
  const restoration = new Error('cannot restore first output');
  let recovering = false;
  const publish = loadWith(path.join(__dirname, 'lib/build-output.js'), {
    'node:fs': {
      ...fs,
      rmSync(filename, options) {
        if (recovering && filename === path.join(root, 'first')) throw removal;
        fs.rmSync(filename, options);
      }
    }
  });

  try {
    for (const name of ['first', 'second']) put(root, name + '/value', 'old-' + name);
    const result = await settlement(
      publish(
        root,
        ['first', 'second'],
        async (stage) => {
          for (const name of ['first', 'second']) put(stage, name + '/value', 'new-' + name);
        },
        (from, to) => {
          if (from.includes('.build-stage-') && to === path.join(root, 'second')) {
            recovering = true;
            throw original;
          }

          if (from.includes('.build-backup-') && to === path.join(root, 'first')) throw restoration;
          fs.renameSync(from, to);
        }
      )
    );

    assert.equal(result.rejected, true);
    assert(result.value instanceof AggregateError);
    assert.deepEqual(result.value.errors, [original, removal, restoration]);
    const backups = fs.readdirSync(root).filter((name) => name.startsWith('.build-backup-'));

    assert.equal(backups.length, 1);
    assert(result.value.message.includes(path.join(root, backups[0])));
    assert.equal(fs.readFileSync(path.join(root, backups[0], 'first/value'), 'utf8'), 'old-first');
    assert.equal(fs.readFileSync(path.join(root, 'first/value'), 'utf8'), 'new-first');
    assert.equal(fs.readFileSync(path.join(root, 'second/value'), 'utf8'), 'old-second');
    assert.equal(
      fs.readdirSync(root).some((name) => name.startsWith('.build-stage-')),
      false
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('package validation rejects inventory, authored-copy, notice and source-map drift', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-validator-'));
  const layout = require('./package-layout');
  const supplied = process.env.GO_LOGS_PACKAGE_ROOT || layout.packageRoot;
  const directory = path.join(root, 'candidate-fixture');

  try {
    fs.cpSync(supplied, directory, { recursive: true });
    for (const file of layout.sourceFiles()) {
      put(directory, file, fs.readFileSync(path.join(layout.root, file)));
    }

    put(directory, 'package.json', JSON.stringify(layout.consumerManifest()));
    // Only the export-name inventory is substituted: the validator's copies,
    // loaders, smoke calls, notices, compression and map checks run unchanged.
    // The supplied bundle is a fixture, not evidence of a fresh compilation.
    const publicApi = require(path.join(supplied, 'dist/go-logs.js'));
    const validator = (api) => loadWith(path.join(__dirname, 'validate-package.js'), { '../index.js': api });
    const validate = validator(publicApi);

    validate(directory);
    const withoutHandler = { ...publicApi };

    delete withoutHandler.createMemoryHandler;
    assert.throws(() => validator(withoutHandler)(directory), /Focused subpaths differ from root exports/);
    const withNewExport = { ...publicApi, futureExport() {} };

    assert.throws(() => validator(withNewExport)(directory), /Focused subpaths differ from root exports/);
    const withoutInstance = { ...publicApi };

    delete withoutInstance.defaultLogger;
    assert.throws(() => validator(withoutInstance)(directory), /Focused subpaths differ from root exports/);
    const changes = [
      ['package.json', () => '{"name":"wrong"}', /Consumer metadata differs/],
      ['index.d.ts', (text) => text + '\n// stale copy\n', /Stale packaged source: index\.d\.ts/],
      ['src/Logger.js', (text) => text + '\n// stale copy\n', /Stale packaged source: src\/Logger\.js/],
      ['dist/go-logs.js', (text) => text.replace('MIT License', 'Missing notice'), /Missing own MIT licence/],
      ['dist/go-logs.min.js', (text) => text.replace('MIT License', 'Missing notice'), /Missing own MIT licence/],
      [
        'dist/go-logs.min.js.map',
        (text) => {
          const map = JSON.parse(text);

          map.sourcesContent[map.sources.findIndex((file) => file.endsWith('/src/Logger.js'))] +=
            '\n// corrupt source map\n';

          return JSON.stringify(map);
        },
        /Stale embedded source-map content/
      ]
    ];

    for (const [relative, corrupt, expected] of changes) {
      const file = path.join(directory, relative);
      const original = fs.readFileSync(file, 'utf8');

      fs.writeFileSync(file, corrupt(original));
      assert.throws(() => validate(directory), expected, relative);
      fs.writeFileSync(file, original);
    }

    const declaration = path.join(directory, 'src/Logger.d.ts');
    const original = fs.readFileSync(declaration);

    fs.unlinkSync(declaration);
    assert.throws(() => validate(directory), /Unexpected package inventory/);
    fs.writeFileSync(declaration, original);
    put(directory, 'unexpected.js', 'unowned output');
    assert.throws(() => validate(directory), /Unexpected package inventory/);
    fs.unlinkSync(path.join(directory, 'unexpected.js'));
    const entry = path.join(directory, 'index.js');

    fs.writeFileSync(entry, fs.readFileSync(entry, 'utf8').replace(/\r?\n/g, '\r\n'));
    const mapFile = path.join(directory, 'dist/go-logs.min.js.map');
    const map = JSON.parse(fs.readFileSync(mapFile, 'utf8'));

    map.sourcesContent[map.sources.findIndex((file) => file.endsWith('/src/Logger.js'))] = map.sourcesContent[
      map.sources.findIndex((file) => file.endsWith('/src/Logger.js'))
    ].replace(/\r?\n/g, '\r\n');
    fs.writeFileSync(mapFile, JSON.stringify(map));
    validate(directory);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('consumer layout includes source subpaths and excludes development metadata', () => {
  const { consumerManifest, sourceFiles } = require('./package-layout');
  const source = require('../package.json');
  const consumer = consumerManifest();

  for (const name of ['name', 'version', 'license', 'dependencies', 'main', 'types']) {
    assert.deepEqual(consumer[name], source[name]);
  }

  assert.deepEqual(consumer.engines, { node: '>=8.0.0' });
  for (const name of ['private', 'scripts', 'devDependencies']) assert.equal(Object.hasOwn(consumer, name), false);
  assert(consumer.files.includes('dist'));
  assert(consumer.files.includes('docs/API.md'));
  const files = sourceFiles();

  assert(consumer.files.includes('docs/migration.md'));
  assert.equal(consumer.exports['./docs/migration.md'], './docs/migration.md');
  assert(files.includes('docs/migration.md'));
  assert(!consumer.files.includes('migration.md'));
  assert(!Object.hasOwn(consumer.exports, './migration.md'));
  assert(!files.includes('migration.md'));

  for (const name of ['logger-pipeline', 'output-handler-pipeline']) {
    assert(consumer.files.includes('docs/' + name + '.png'), 'Ship images linked from the README');
    assert(files.includes('docs/' + name + '.png'));
    assert(!files.includes('docs/' + name + '.mmd'), 'Editable diagram sources stay in the repository');
  }

  assert.equal(new Set(files).size, files.length);
  for (const name of ['Logger', 'LogLevel', 'LogRequest', 'consoleHandler', 'createHandler', 'createMemoryHandler']) {
    assert(files.includes('src/' + name + '.js'));
    assert(files.includes('src/' + name + '.d.ts'));
  }

  assert.equal(
    files.some((name) => /^(?:test|scripts|reviews|node_modules|dist)\//.test(name)),
    false
  );
});

test('package validation rejects binary image drift even when decoded text is unchanged', () => {
  const selected = require('../test/helpers/package-root');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-image-drift-'));

  try {
    fs.cpSync(selected, temp, { recursive: true });
    const filename = path.join(temp, 'docs/logger-pipeline.png');
    const original = fs.readFileSync(filename);
    const changed = Buffer.from(original);

    assert.equal(changed[0], 137, 'Use the actual packaged PNG');
    changed[0] = 136;
    assert.equal(changed.toString('utf8'), original.toString('utf8'), 'Text decoding conceals this byte change');
    fs.writeFileSync(filename, changed);
    assert.throws(() => require('./validate-package')(temp), /Stale packaged source: docs\/logger-pipeline\.png/);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

for (const phase of ['stage', 'backup']) {
  test(`does not swallow a falsy ${phase} cleanup rejection`, async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-falsy-cleanup-'));
    const publish = loadWith(path.join(__dirname, 'lib/build-output.js'), {
      'node:fs': {
        ...fs,
        rmSync(filename, options) {
          if (path.basename(filename).startsWith('.build-' + phase + '-')) throw null;
          fs.rmSync(filename, options);
        }
      }
    });

    try {
      put(root, 'package/value', 'old');
      const result = await settlement(publish(root, ['package'], async (stage) => put(stage, 'package/value', 'new')));

      assert.equal(result.rejected, true, 'Cleanup rejection must fail the gate even after valid output was installed');
      assert.equal(result.value, null);
      assert.equal(fs.readFileSync(path.join(root, 'package/value'), 'utf8'), 'new');
      const backups = fs.readdirSync(root).filter((name) => name.startsWith('.build-backup-'));

      assert.equal(backups.length, 1);
      assert.equal(fs.readFileSync(path.join(root, backups[0], 'package/value'), 'utf8'), 'old');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
}

test('retains a nullish replacement rejection when backup cleanup also fails', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-backup-cleanup-'));
  const cleanupError = new Error('backup cleanup denied');
  const publish = loadWith(path.join(__dirname, 'lib/build-output.js'), {
    'node:fs': {
      ...fs,
      rmSync(filename, options) {
        if (path.basename(filename).startsWith('.build-backup-')) throw cleanupError;
        fs.rmSync(filename, options);
      }
    }
  });

  try {
    put(root, 'package/value', 'old');
    const result = await settlement(
      publish(
        root,
        ['package'],
        async (stage) => put(stage, 'package/value', 'new'),
        (from, to) => {
          if (from.includes('.build-stage-')) throw undefined;
          fs.renameSync(from, to);
        }
      )
    );

    assert.equal(result.rejected, true);
    assert(result.value instanceof AggregateError);
    assert.deepEqual(result.value.errors, [undefined, cleanupError]);
    assert.match(result.value.message, /backup cleanup failed at/);
    assert.equal(fs.readFileSync(path.join(root, 'package/value'), 'utf8'), 'old');
    assert.equal(
      fs.readdirSync(root).some((name) => name.startsWith('.build-stage-')),
      false
    );
    const backups = fs.readdirSync(root).filter((name) => name.startsWith('.build-backup-'));

    assert.equal(backups.length, 1);
    assert.deepEqual(fs.readdirSync(path.join(root, backups[0])), []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('source packaging excludes nested experiments without deleting them or hiding package drift', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-source-inventory-'));

  try {
    put(temp, 'scripts/package-layout.js', fs.readFileSync(path.join(__dirname, 'package-layout.js')));
    const experiments = [
      'src/temp/probe.js',
      'src/.tmp/probe.js',
      'src/internal/temp/probe.js',
      'src/internal/.tmp/probe.js'
    ];
    const maintained = ['src/temperature.js', 'src/internal/keep.js'];

    for (const file of [...experiments, ...maintained]) put(temp, file, 'throw new Error("probe must not execute");');
    const layout = require(path.join(temp, 'scripts/package-layout.js'));

    assert.deepEqual(
      layout.sourceFiles().filter((file) => file.startsWith('src/')),
      maintained.sort()
    );
    for (const file of experiments)
      assert.equal(fs.readFileSync(path.join(temp, file), 'utf8'), 'throw new Error("probe must not execute");');
    assert.deepEqual(
      layout.inventory(path.join(temp, 'src'), 'src/'),
      [...experiments, ...maintained].sort(),
      'Validation must still see unexpected files in an assembled package'
    );
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
