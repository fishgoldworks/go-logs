'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');

for (const scenario of ['complete', 'uncovered-branch', 'unloaded-module', 'missing-report', 'unfinished-worker']) {
  test('coverage gate checks ' + scenario + ' fixture beneath a .tmp ancestor', () => {
    const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-coverage-'));
    const fixture = path.join(parent, '.tmp', 'checkout');
    const put = (file, content) => {
      const target = path.join(fixture, file);

      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
    };

    try {
      let coverage = require('../package.json').scripts.coverage;

      if (scenario === 'missing-report') coverage = coverage.replace('--experimental-test-coverage', '');
      put('package.json', JSON.stringify({ private: true, scripts: { test: 'node scripts/test.js', coverage } }));
      put('scripts/test.js', fs.readFileSync(path.join(root, 'scripts/test.js')));
      put('scripts/test-completion.cjs', fs.readFileSync(path.join(root, 'scripts/test-completion.cjs')));
      const reporter = path.join(root, 'scripts/coverage-reporter.js');

      if (fs.existsSync(reporter)) put('scripts/coverage-reporter.js', fs.readFileSync(reporter));
      put('index.js', "module.exports = require('./src/value');\n");
      put(
        'src/value.js',
        scenario === 'uncovered-branch'
          ? 'module.exports = function value(flag) {\n if (flag) return 1;\n return 2;\n};\n'
          : 'module.exports = function value() { return 1; };\n'
      );
      put('src/.tmp/unowned.js', 'module.exports = (flag) => flag ? 1 : 2;\n');
      if (scenario === 'unloaded-module') put('src/unloaded.js', 'module.exports = 42;\n');
      put(
        'test/owned.test.js',
        "require('node:test')('source',()=>require('node:assert/strict').equal(require('../index')(true),1)); require('../src/.tmp/unowned')(true);\n"
      );
      if (scenario === 'unfinished-worker') {
        put('test/unfinished.test.js', "require('node:test')('unfinished', () => process.exit(0));\n");
      }

      const npm =
        process.env.npm_execpath || path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
      const env = { ...process.env };

      delete env.NODE_TEST_CONTEXT;
      const result = spawnSync(process.execPath, [npm, 'run', 'coverage'], {
        cwd: fixture,
        env,
        encoding: 'utf8',
        timeout: 15000,
        windowsHide: true
      });

      assert.equal(result.error, undefined);
      const output = result.stdout + result.stderr;

      if (scenario === 'complete') {
        assert.equal(result.status, 0, output);
        assert.match(output, /Coverage inventory verified: 2 runtime modules/);
      } else {
        assert.notEqual(result.status, 0, output);
        assert.match(
          output,
          scenario === 'unloaded-module'
            ? /Missing runtime coverage: src\/unloaded\.js/
            : scenario === 'missing-report'
              ? /Missing runtime coverage report/
              : scenario === 'unfinished-worker'
                ? /test file exited without completing/i
                : /coverage|Coverage/
        );
      }
    } finally {
      assert(path.resolve(parent).startsWith(path.resolve(os.tmpdir()) + path.sep));
      fs.rmSync(parent, { recursive: true, force: true });
    }
  });
}
