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
  devDependencies: { typescript: '5.8.3' }
};
const fixture =
  '# Fixture\n\nVersion {{VERSION}}, {{CALLABLE_COUNT}} functions, {{CONSTANT_COUNT}} constants.\n' +
  'Docs {{DOCS_PERCENTAGE}}% ({{DOCS_DOCUMENTED}}/{{DOCS_TOTAL}}), {{DOCS_COLOUR}}.\n\n## Contents\n{{TOC}}\n\n' +
  '## Usage\n\n```js\n// ## Hidden\n```\n\n## Usage\n\n## API summary\n\n**Package functions**\n\n' +
  '| API | Description | Returns |\n| --- | --- | --- |\n| [`alpha()`](#alpha) | Do something. | `void` |\n| [`BETA`](#beta) | Fixed number. | — |\n' +
  '\n## Package functions\n\n### `alpha()`\nDo something.\n\n### `BETA`\nA fixed value.\n';

test('README architecture uses local PNGs with descriptive alt text and editable Mermaid sources', () => {
  const root = path.resolve(__dirname, '..');
  const overview = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const template = fs.readFileSync(path.join(__dirname, 'README.template.md'), 'utf8');

  for (const document of [overview, template]) {
    assert.equal(/^```mermaid\s*$/m.test(document), false, 'npm must display images rather than Mermaid source');
    for (const name of ['logger-pipeline', 'output-handler-pipeline']) {
      const image = document.match(new RegExp('!\\[([^\\]]+)\\]\\(docs/' + name + '\\.png\\)'));

      assert.ok(image, 'Missing architecture image: ' + name);
      assert.ok(image[1].length > 40, 'Describe the pipeline in image alt text');
    }
  }

  for (const name of ['logger-pipeline', 'output-handler-pipeline']) {
    const source = fs.readFileSync(path.join(root, 'docs', name + '.mmd'), 'utf8');
    const image = fs.readFileSync(path.join(root, 'docs', name + '.png'));

    assert.match(source, /^flowchart TD\s*$/m);
    assert.deepEqual(image.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    assert.equal(image.toString('ascii', 12, 16), 'IHDR');
    assert.ok(image.readUInt32BE(16) >= 300, 'The diagram must be readable');
    assert.ok(image.readUInt32BE(20) >= 300, 'The diagram must be readable');
  }
});

test('property-only summaries describe values without a Returns column and reject callables', () => {
  const { summaryReferences } = require('./documentation-schema');
  const document = [
    '# Values',
    '## API summary',
    '**Package values**',
    '| API | Description |',
    '| --- | --- |',
    '| [`defaultLogger`](#defaultlogger) | Shared Logger instance. |',
    '## Package values',
    '### `defaultLogger`',
    'The shared default instance.'
  ].join('\n');

  assert.equal(summaryReferences(document).entries.get('defaultLogger').targetSignature, 'defaultLogger');
  assert.throws(
    () =>
      summaryReferences(
        document.replace(/Package values/g, 'Package functions').replace(/defaultLogger/g, 'factory()')
      ),
    /callable.*Returns/i
  );
  assert.throws(() =>
    summaryReferences(document.replace('Shared Logger instance. |', 'Shared Logger instance. | — |'))
  );
});

test('docs regenerates metadata and headings; checking stale output never writes', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'library-docs-'));

  try {
    fs.mkdirSync(path.join(root, 'scripts'));
    fs.copyFileSync(path.join(__dirname, 'docs.js'), path.join(root, 'scripts/docs.js'));
    fs.copyFileSync(
      path.join(__dirname, 'documentation-contexts.js'),
      path.join(root, 'scripts/documentation-contexts.js')
    );
    fs.copyFileSync(path.join(__dirname, 'package-layout.js'), path.join(root, 'scripts/package-layout.js'));
    fs.copyFileSync(
      path.join(__dirname, 'documentation-schema.js'),
      path.join(root, 'scripts/documentation-schema.js')
    );
    fs.copyFileSync(
      path.join(__dirname, 'documentation-documents.js'),
      path.join(root, 'scripts/documentation-documents.js')
    );
    fs.copyFileSync(path.join(__dirname, 'readme-api-mentions.js'), path.join(root, 'scripts/readme-api-mentions.js'));
    fs.copyFileSync(path.join(__dirname, 'readme-html.js'), path.join(root, 'scripts/readme-html.js'));
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(metadata));
    fs.writeFileSync(path.join(root, 'index.js'), 'module.exports = {alpha() {}, BETA: 2};\n');
    fs.writeFileSync(path.join(root, 'scripts/API.template.md'), fixture);
    fs.writeFileSync(
      path.join(root, 'scripts/README.template.md'),
      fixture.slice(0, fixture.indexOf('## API summary')) + '## API summary\n\n{{API_SUMMARY}}\n'
    );
    const run = (...args) =>
      spawnSync(process.execPath, [path.join(root, 'scripts/docs.js'), ...args], {
        encoding: 'utf8',
        env: { ...process.env, NODE_PATH: path.resolve(__dirname, '../node_modules') }
      });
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

  assert.ok(inventory.includes('defaultLogger'));
  assert.ok(!inventory.includes('Logger.getDefault'));
  assert.ok(!inventory.includes('Logger.Level'));
  assert.ok(!inventory.includes('Level'));
  assert.ok(inventory.includes('logLazy'));
  assert.ok(!inventory.includes('Logger.logLazy'));
  assert.doesNotMatch(template, /Static aliases return the default/);
  assert.ok(inventory.includes('logger.logLazy'));
  assert.ok(inventory.includes('LogLevel.INFO'));
  assert.ok(inventory.includes('level.valueOf'));
  assert.ok(inventory.includes('request.context'));
  assert.ok(inventory.includes('memory.getRecords'));
  assert.ok(!inventory.includes('LogLevel.newType'));
  assert.ok(!inventory.includes('default'));
  for (const missing of [
    'defaultLogger',
    'logger.logLazy',
    'LogLevel.INFO',
    'level.valueOf',
    'request.context',
    'memory.getRecords'
  ]) {
    const { entries } = require('./documentation-schema').summaryReferences(template);
    const row = [...entries].find(([signature]) => signature.replace(/\(.*$/, '') === missing)[1];
    const stripped = template
      .split('\n')
      .filter((_, index) => index !== row.rowIndex)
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
    '# Sample\n## Contents\n{{TOC}}\n## API summary\n**Package functions**\n' +
    '| API | Description | Returns |\n| --- | --- | --- |\n| [`sample(value)`](#samplevalue) | Read a value. | `unknown` |\n' +
    '## Package functions\n\n### `sample(value)`\nReturns its input.\n\n| Parameter | Type | Description |\n| --- | --- | --- |\n| `value` | `unknown` | Input. |\n';

  assert.equal(summaryReferences(valid).entries.size, 1);
  assert.throws(() => summaryReferences(valid.replace('[`sample(value)`]', '[`sample.value]')), /linked call form/);
  assert.throws(
    () => summaryReferences(valid.replace('[`sample(value)`]', '[`sample.value`]')),
    /Non-callable API rows/
  );
  assert.equal(contents(valid), '- [API summary](#api-summary)\n- [Package functions](#package-functions)');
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
  const { qualifySignature } = require('./documentation-contexts');
  const linked = [];
  let group;
  const summary = documents['README.md'].split('## API summary\n')[1].split('\n## ')[0];

  for (const line of summary.split('\n')) {
    const heading = /^### (.+)$/.exec(line);

    if (heading) group = heading[1];
    const row = /^\| \[`([^`]+)`\]\(docs\/API\.md#([^)]+)\)/.exec(line);

    if (row) linked.push({ signature: qualifySignature(row[1], group), anchor: row[2] });
  }

  assert.deepEqual(linked.map((row) => row.signature).sort(), [...entries.keys()].sort());
  for (const row of linked) assert.equal(row.anchor, entries.get(row.signature).anchor);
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
    ['README.md', 'docs/API.md', 'docs/migration.md', 'CHANGELOG.md'].map((name) => [
      name,
      fs.readFileSync(path.join(root, name), 'utf8')
    ])
  );

  for (const name of ['docs/migration.md', 'CHANGELOG.md']) {
    const text = name === 'CHANGELOG.md' ? documents[name].split('## 1.0.1')[0] : documents[name];
    const readme = path.posix.relative(path.posix.dirname(name), 'README.md');

    assert.ok(text.includes('[Runtime support](' + readme + '#runtime-support)'), name + ': link to support table');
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

const groupedFixture = [
  '# Contextual reference',
  '## API summary',
  '**Logger instance methods**',
  '| API | Description | Returns |',
  '| --- | --- | --- |',
  '| [`getName()`](#loggergetname) | Read the instance name. | `string` |',
  '| [`getLevel()`](#loggergetlevel) | Read the instance level. | `LogLevel` |',
  '**LogLevel static members**',
  '| API | Description | Returns |',
  '| --- | --- | --- |',
  '| [`INFO`](#levelinfo) | Information level. | — |',
  '## Logger instance methods',
  '<a id="loggergetname"></a>',
  '',
  '### `getName()`',
  'Returns the name of the owning logger.',
  '<a id="loggergetlevel"></a>',
  '',
  '### `getLevel()`',
  'Returns the threshold of the owning logger.',
  '## LogLevel static members',
  '<a id="levelinfo"></a>',
  '',
  '### `INFO`',
  'The built-in information level.',
  '## Behaviour',
  'Callbacks are synchronous.'
].join('\n');

test('contextual short labels preserve public identities and reject mismatched groups', () => {
  const { summaryReferences } = require('./documentation-schema');
  const { entries } = summaryReferences(groupedFixture);

  assert.deepEqual([...entries.keys()], ['logger.getName()', 'logger.getLevel()', 'LogLevel.INFO']);
  assert.equal(entries.get('LogLevel.INFO').displaySignature, 'INFO');
  assert.equal(entries.get('LogLevel.INFO').targetSignature, 'LogLevel.INFO');
  assert.equal(entries.get('LogLevel.INFO').anchor, 'levelinfo');
  assert.throws(
    () => summaryReferences(groupedFixture.replace('## LogLevel static members\n', '## LogRequest fields\n')),
    /does not match|mismatched/i
  );
  assert.throws(
    () => summaryReferences(groupedFixture.replace('**LogLevel static members**', '**Logger instance methods**')),
    /Duplicate (?:public API|API context)/
  );
  assert.throws(
    () => summaryReferences(groupedFixture.replace('](#levelinfo) | Information', '](#loggergetlevel) | Information')),
    /does not match|mismatched/i
  );
});

test('explicit legacy anchors remain linkable without hiding automatic headings or allowing duplicate IDs', () => {
  const { headingsIn } = require('./documentation-schema');
  const { validateLinks } = require('./documentation-documents');
  const source =
    '# Reference\n\n## API summary\n\n**Logger instance methods**\n\n' +
    '| API | Description | Returns |\n| --- | --- | --- |\n' +
    '| [`getName()`](#loggergetname) | Read the name. | `string` |\n\n' +
    '<a id="old-section"></a>\n\n## Logger instance methods\n<a id="loggergetname"></a>\n\n### `getName()`\nName.\n';
  const headings = headingsIn(source).headings;

  assert.equal(headings[2].anchor, 'logger-instance-methods');
  assert.deepEqual(headings[2].aliases, ['old-section']);
  assert.equal(headings[3].anchor, 'getname');
  assert.deepEqual(headingsIn(source.replaceAll('<a id=', '<a name=')).headings, headings);
  assert.throws(() => headingsIn(source.replace('</a>\n\n###', '</a>\n###')), /blank line/);
  validateLinks({
    'README.md': '[Old](docs/API.md#old-section) [Method](docs/API.md#loggergetname) [New](docs/API.md#getname)',
    'docs/API.md': source
  });
  assert.throws(() => headingsIn(source + '<a id="loggergetname"></a>\n## Other\n'), /Duplicate.*anchor/i);
  assert.throws(() => headingsIn(source + '<a id="getname"></a>\n## Other\n'), /Duplicate.*anchor/i);
});

test('generated grouped references retain complete inventory, short labels and stable representative targets', () => {
  const root = path.resolve(__dirname, '..');
  const templates = Object.fromEntries(
    ['README', 'API'].map((name) => [name, fs.readFileSync(path.join(__dirname, name + '.template.md'), 'utf8')])
  );
  const api = require('../index.js');

  for (const changed of [
    templates.API.replace('**Package functions**', '**Unrecognised group**'),
    templates.API.replace('**Constructors**\n\n', ''),
    templates.API.replace('## Logger instance methods\n', '## Unrecognised group\n')
  ])
    assert.throws(() => render.documentationCoverage(changed, api), /context/i);
  const documents = render.renderDocuments(templates, require('../package.json'), api);
  const { summaryReferences } = require('./documentation-schema');
  const entries = summaryReferences(documents['docs/API.md']).entries;
  const identities = new Set([...entries.keys()].map((signature) => signature.replace(/\(.*$/, '')));

  assert.deepEqual([...identities].sort(), render.publicReference(api).sort());
  for (const [signature, anchor] of [
    ['logger.getName()', 'loggergetname'],
    ['defaultLogger', 'defaultlogger'],
    ['LogLevel.INFO', 'levelinfo'],
    ['request.timestamp', 'requesttimestamp'],
    ['memory.getRecords()', 'memorygetrecords'],
    ['createAsyncDelivery(send, options?)', 'createasyncdeliverysend-options'],
    ['delivery.consume(output)', 'deliveryconsumeoutput'],
    ['delivery.drain()', 'deliverydrain'],
    ['delivery.close()', 'deliveryclose']
  ]) {
    assert.equal(entries.get(signature).anchor, anchor);
    assert.equal(entries.get(signature).displaySignature.includes('.'), false);
  }

  for (const name of ['README.md', 'docs/API.md']) {
    assert.match(documents[name], /Logger instance methods/);
    assert.doesNotMatch(documents[name], /Logger static members/);
    assert.match(documents[name], /LogLevel instance members/);
    assert.match(documents[name], /LogLevel static members/);
  }

  require('./documentation-documents').validateLinks(documents, root);
});
