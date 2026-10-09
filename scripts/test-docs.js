'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const render = require('./docs');

const metadata = {
  name: 'fixture',
  version: '3.2.1',
  license: 'MIT',
  engines: { node: '>=8.0.0' },
  devDependencies: { typescript: '5.8.3' }
};
const fixture =
  '# Fixture\n\nVersion {{VERSION}}, {{CALLABLE_COUNT}} functions, {{CONSTANT_COUNT}} constants.\n' +
  'Docs {{DOCS_PERCENTAGE}}% ({{DOCS_DOCUMENTED}}/{{DOCS_TOTAL}}), {{DOCS_COLOUR}}.\n\n## Contents\n{{TOC}}\n\n' +
  '## Usage\n\n```js\n// ## Hidden\n```\n\n## Usage\n\n## API summary\n\n' +
  '| API | Description | Returns |\n| --- | --- | --- |\n| [`alpha()`](#alpha) | Do something. | `void` |\n| [`BETA`](#beta) | Fixed number. | — |\n' +
  '\n## Methods\n\n### `alpha()`\nDo something.\n\n### `BETA`\nA fixed value.\n';

test('docs regenerates metadata and headings; checking stale output never writes', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'library-docs-'));
  try {
    fs.mkdirSync(path.join(root, 'scripts'));
    fs.copyFileSync(path.join(__dirname, 'docs.js'), path.join(root, 'scripts/docs.js'));
    fs.copyFileSync(
      path.join(__dirname, 'documentation-schema.js'),
      path.join(root, 'scripts/documentation-schema.js')
    );
    fs.copyFileSync(
      path.join(__dirname, 'documentation-documents.js'),
      path.join(root, 'scripts/documentation-documents.js')
    );
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(metadata));
    fs.writeFileSync(path.join(root, 'index.js'), 'module.exports = {alpha() {}, BETA: 2};\n');
    fs.writeFileSync(path.join(root, 'scripts/API.template.md'), fixture);
    fs.writeFileSync(
      path.join(root, 'scripts/README.template.md'),
      fixture.slice(0, fixture.indexOf('## API summary')) + '## API summary\n\n{{API_SUMMARY}}\n'
    );
    const run = (...args) =>
      spawnSync(process.execPath, [path.join(root, 'scripts/docs.js'), ...args], { encoding: 'utf8' });
    let result = run();
    assert.equal(result.status, 0, result.stderr);
    const generated = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
    assert.match(generated, /Version 3\.2\.1, 1 functions, 1 constants\./);
    assert.match(generated, /Docs 100% \(2\/2\), brightgreen\./);
    assert.match(generated, /\[Usage\]\(#usage\)/);
    assert.match(generated, /\[Usage\]\(#usage-1\)/);
    assert.doesNotMatch(generated, /\[Hidden\]/);
    result = run('--check');
    assert.equal(result.status, 0, result.stderr);
    const apiFile = path.join(root, 'docs/API.md');
    const apiOriginal = fs.readFileSync(apiFile, 'utf8');
    fs.writeFileSync(apiFile, 'stale API\n');
    result = run('--check');
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /docs\/API.md is stale/);
    assert.equal(fs.readFileSync(apiFile, 'utf8'), 'stale API\n');
    fs.writeFileSync(apiFile, apiOriginal);
    fs.writeFileSync(path.join(root, 'README.md'), 'stale\n');
    result = run('--check');
    assert.notEqual(result.status, 0);
    assert.equal(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), 'stale\n');
    result = run('--unknown');
    assert.notEqual(result.status, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('a new export or a missing reference row cannot retain a complete documentation badge', () => {
  assert.throws(
    () => render(fixture, metadata, { alpha() {}, BETA: 2, gamma() {} }),
    /Missing public API reference: gamma/
  );
  const missing = fixture.replace('| [`BETA`](#beta) | Fixed number. | — |\n', '');
  assert.throws(() => render(missing, metadata, { alpha() {}, BETA: 2 }), /Missing public API reference: BETA/);
  const exampleOnly = missing + '\n```md\n| `BETA` | This is an example, not a reference row. |\n```\n';
  assert.throws(() => render(exampleOnly, metadata, { alpha() {}, BETA: 2 }), /Missing public API reference: BETA/);
  const misplaced = fixture.replace('## API summary', '## Usage details');
  assert.throws(() => render(misplaced, metadata, { alpha() {}, BETA: 2 }), /Missing API summary/);
});

test('reference coverage includes attached public members and optional record fields', () => {
  const api = require('../index.js');
  const template = fs.readFileSync(path.join(__dirname, 'API.template.md'), 'utf8');
  const inventory = render.publicReference(api);
  assert.ok(inventory.includes('Logger.getDefault'));
  assert.ok(inventory.includes('Logger.Level'));
  assert.ok(inventory.includes('Logger.logLazy'));
  assert.ok(inventory.includes('logger.logLazy'));
  assert.ok(inventory.includes('Level.INFO'));
  assert.ok(inventory.includes('level.valueOf'));
  assert.ok(inventory.includes('request.context'));
  assert.ok(inventory.includes('memory.getRecords'));
  assert.ok(!inventory.includes('Level.newType'));
  assert.ok(!inventory.includes('default'));
  for (const missing of [
    'Logger.getDefault',
    'Logger.Level',
    'logger.logLazy',
    'Level.INFO',
    'level.valueOf',
    'request.context',
    'memory.getRecords'
  ]) {
    const stripped = template
      .split('\n')
      .filter((line) => !line.startsWith('| [`' + missing + '`') && !line.startsWith('| [`' + missing + '('))
      .join('\n');
    assert.notEqual(stripped, template, 'Expected a reference row for ' + missing);
    assert.throws(
      () => render(stripped, require('../package.json'), api),
      (error) => error.message.includes('Missing public API reference:') && error.message.includes(missing)
    );
  }
  const output = render(template, require('../package.json'), api);
  assert.equal(render.documentationCoverage(output, api).percentage, 100);
  const overview = fs.readFileSync(path.join(path.resolve(__dirname, '..'), 'README.md'), 'utf8');
  assert.match(overview, /docs-100%25-brightgreen\.svg/);
});

test('API summary rejects broken links, duplicate forms, missing returns and invalid parameter tables', () => {
  const { summaryReferences, contents } = require('./documentation-schema');
  const valid =
    '# Sample\n## Contents\n{{TOC}}\n## API summary\n' +
    '| API | Description | Returns |\n| --- | --- | --- |\n| [`sample(value)`](#samplevalue) | Read a value. | `unknown` |\n' +
    '## Methods\n\n### `sample(value)`\nReturns its input.\n\n| Parameter | Type | Description |\n| --- | --- | --- |\n| `value` | `unknown` | Input. |\n';
  assert.equal(summaryReferences(valid).entries.size, 1);
  assert.throws(() => summaryReferences(valid.replace('[`sample(value)`]', '[`sample.value]')), /linked call form/);
  assert.throws(
    () => summaryReferences(valid.replace('[`sample(value)`]', '[`sample.value`]')),
    /Non-callable API rows/
  );
  assert.equal(contents(valid), '- [API summary](#api-summary)\n- [Methods](#methods)');
  assert.throws(() => summaryReferences(valid.replace('(#samplevalue)', '(#missing)')), /Missing API detail target/);
  assert.throws(() => summaryReferences(valid.replace('| `unknown` |\n', '| |\n')), /return type/);
  const row = '| [`sample(value)`](#samplevalue) | Read a value. | `unknown` |\n';
  assert.throws(() => summaryReferences(valid.replace(row, row + row)), /Duplicate public API/);
  assert.throws(
    () => summaryReferences(valid.replace('| API | Description | Returns |', '| API | Returns | Description |')),
    /API summary columns/
  );
  assert.throws(
    () =>
      summaryReferences(
        valid
          .replace('| Parameter | Type | Description |', '| Parameter | Type | Default | Description |')
          .replace('| `value` | `unknown` | Input. |', '| `value` | `unknown` | — | Input. |')
      ),
    /omit Default/
  );
});

test('split documents reuse the complete inventory and validate cross-document fragments', () => {
  const root = path.resolve(__dirname, '..');
  const templates = Object.fromEntries(
    ['README', 'API'].map((name) => [name, fs.readFileSync(path.join(__dirname, name + '.template.md'), 'utf8')])
  );
  const documents = require('./docs').renderDocuments(templates, require('../package.json'), require('../index.js'));
  const { summaryReferences, headingsIn } = require('./documentation-schema');
  const { validateLinks } = require('./documentation-documents');
  const entries = summaryReferences(documents['docs/API.md']).entries;
  const linked = [...documents['README.md'].matchAll(/\[`([^`]+)`\]\(docs\/API\.md#([^)]+)\)/g)];
  assert.deepEqual(linked.map((match) => match[1]).sort(), [...entries.keys()].sort());
  const toc = documents['README.md'].split('## Contents\n')[1].split('\n## ')[0];
  for (const [, target] of toc.matchAll(/\]\(([^)]+)\)/g))
    assert.ok(target.startsWith('#'), 'Contents links stay on the README page');
  assert.ok(documents['README.md'].includes('**[View full API documentation](docs/API.md)**'));
  assert.ok(!headingsIn(documents['README.md']).headings.some((h) => h.title === 'API reference'));
  validateLinks(documents, root);
  const broken = {
    ...documents,
    'README.md': documents['README.md'].replace(/\(docs\/API\.md#[^)]+\)/, '(docs/API.md#missing)')
  };
  assert.throws(() => validateLinks(broken, root), /missing fragment/);
  const missing = { ...documents, 'README.md': documents['README.md'].replace('(docs/API.md)', '(docs/missing.md)') };
  assert.throws(() => validateLinks(missing, root), /missing document/);
});

test('release guidance uses the canonical native ESM support table', () => {
  const root = path.resolve(__dirname, '..');
  const documents = Object.fromEntries(
    ['README.md', 'migration.md', 'CHANGELOG.md'].map((name) => [name, fs.readFileSync(path.join(root, name), 'utf8')])
  );
  for (const name of ['migration.md', 'CHANGELOG.md']) {
    const text = name === 'CHANGELOG.md' ? documents[name].split('## 1.0.1')[0] : documents[name];
    assert.match(
      text,
      /\[Runtime support\]\(README\.md#runtime-support\)/,
      name + ': link to the declared support table'
    );
    assert.doesNotMatch(text, /(?:imports support|imports are verified on) Node\.js 16\.0\.0/);
    assert.doesNotMatch(text, /(?:imports support|imports are verified on) Node 16\.0\.0/);
  }
  require('./documentation-documents').validateLinks(documents, root);
});

test('the measured source-line coverage badge matches the complete-coverage gate', () => {
  const root = path.resolve(__dirname, '..');
  const coverage = require('../package.json').scripts.coverage;
  const target = /--test-coverage-lines=(\d+)/.exec(coverage);
  assert.ok(target, 'An enforced source-line target is configured');
  for (const name of ['scripts/README.template.md', 'README.md']) {
    const text = fs.readFileSync(path.join(root, name), 'utf8');
    assert.match(text, /\[!\[Source line coverage\]\(/, name + ': label measured source-line coverage');
    assert.ok(
      text.includes('/badge/coverage-' + target[1] + '%25-brightgreen.svg'),
      name + ': measured badge must match the enforced complete-coverage gate'
    );
    assert.doesNotMatch(text, /coverage_target-|Source line coverage target/);
  }
});
