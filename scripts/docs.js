'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { consumerEngines } = require('./package-layout');
const { summaryReferences, contents } = require('./documentation-schema');

function ownMethods(value) {
  return Object.entries(Object.getOwnPropertyDescriptors(value))
    .filter(([name, descriptor]) => name !== 'constructor' && typeof descriptor.value === 'function')
    .map(([name]) => name);
}

function referenceGroups(api) {
  const groups = { 'Package exports': Object.keys(api) };

  for (const name of ['Logger', 'LogLevel', 'LogRequest']) if (api[name]) groups['Package exports'].push('new ' + name);
  if (api.Logger) {
    groups['Logger constructor and methods'] = ownMethods(api.Logger.prototype)
      .map((name) => 'logger.' + name)
      .concat(Object.keys(api.Logger).map((name) => 'Logger.' + name));
  }

  if (api.LogLevel) {
    const level = api.LogLevel(350, 'documentation');

    groups['LogLevel API'] = Object.keys(api.LogLevel)
      .map((name) => 'LogLevel.' + name)
      .concat(Object.keys(level).map((name) => 'level.' + name))
      .concat(ownMethods(api.LogLevel.prototype).map((name) => 'level.' + name));
  }

  if (api.LogRequest) {
    const request = api.LogRequest({ loggerName: 'documentation', context: {} });

    groups['LogRequest fields'] = Object.keys(request).map((name) => 'request.' + name);
  }

  if (api.createMemoryHandler) {
    groups['Memory handler methods'] = ['memory'].concat(
      ownMethods(api.createMemoryHandler()).map((name) => 'memory.' + name)
    );
  }

  if (api.createAsyncDelivery) {
    groups['Async delivery methods'] = ownMethods(api.createAsyncDelivery(() => {})).map((name) => 'delivery.' + name);
  }

  return groups;
}

function publicReference(api) {
  return Object.values(referenceGroups(api)).flat();
}

function documentationCoverage(template, api) {
  const expected = publicReference(api);
  const { entries } = summaryReferences(template);

  for (const entry of entries.values()) {
    const target = entry.targetSignature.replace(/\(.*$/, '');

    assert(expected.includes(target), 'Unmapped public API detail target: ' + target);
  }

  const documented = new Set([...entries.keys()].map((signature) => signature.replace(/\(.*$/, '')));

  for (const name of documented) assert.ok(expected.includes(name), 'Unmapped public API reference: ' + name);
  const missing = expected.filter((name) => !documented.has(name));

  return {
    total: expected.length,
    documented: documented.size,
    percentage: expected.length ? Math.floor((documented.size * 100) / expected.length) : null,
    missing
  };
}

function render(template, metadata, api, reference = template) {
  template = template.replace(/\r\n/g, '\n');
  const coverage = documentationCoverage(reference, api);

  assert.equal(coverage.missing.length, 0, 'Missing public API reference: ' + coverage.missing.join(', '));
  const fields = {
    VERSION: metadata.version,
    NAME: metadata.name,
    LICENSE: metadata.license,
    NODE_RANGE: consumerEngines.node,
    TYPESCRIPT_VERSION: metadata.devDependencies.typescript,
    CALLABLE_COUNT: String(Object.values(api).filter((value) => typeof value === 'function').length),
    CONSTANT_COUNT: String(Object.values(api).filter((value) => typeof value !== 'function').length),
    DOCS_DOCUMENTED: String(coverage.documented),
    DOCS_TOTAL: String(coverage.total),
    DOCS_PERCENTAGE: coverage.percentage === null ? 'n/a' : String(coverage.percentage),
    DOCS_COLOUR: coverage.percentage === null ? 'grey' : coverage.percentage === 100 ? 'brightgreen' : 'yellow',
    TOC: '{{TOC}}'
  };
  const source = template.replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => {
    assert.ok(Object.hasOwn(fields, name), 'Unknown documentation field: ' + name);
    assert.equal(typeof fields[name], 'string', 'Missing documentation field: ' + name);

    return fields[name];
  });

  assert.equal(source.split('{{TOC}}').length, 2, 'Expected one navigation placeholder');

  return source.replace(
    '{{TOC}}',
    contents(source, [
      'Default logger',
      'Lazy logging',
      'Binding context to related messages',
      'Return values and errors'
    ])
  );
}

function renderDocuments(templates, metadata, api) {
  return require('./documentation-documents').renderDocuments(templates, metadata, api, render);
}

module.exports = render;
module.exports.renderDocuments = renderDocuments;
module.exports.publicReference = publicReference;
module.exports.documentationCoverage = documentationCoverage;
if (require.main === module) {
  const flags = process.argv.slice(2);

  assert.ok(
    flags.length === 0 || (flags.length === 1 && flags[0] === '--check'),
    'Usage: node scripts/docs.js [--check]'
  );
  const root = path.resolve(__dirname, '..');
  const templates = Object.fromEntries(
    ['README', 'API'].map((name) => [name, fs.readFileSync(path.join(__dirname, name + '.template.md'), 'utf8')])
  );
  const documents = renderDocuments(templates, require('../package.json'), require('../index.js'));

  require('./documentation-documents').validateLinks(documents, root);
  for (const [name, output] of Object.entries(documents)) {
    const destination = path.join(root, name);

    if (flags.length) {
      assert.ok(fs.existsSync(destination), name + ' is missing; run npm run docs.');
      assert.equal(
        fs.readFileSync(destination, 'utf8').replace(/\r\n/g, '\n'),
        output,
        name + ' is stale; run npm run docs.'
      );
    } else {
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, output);
    }
  }

  console.log(
    flags.length
      ? 'README and API documentation are current.'
      : 'Generated README.md and docs/API.md with a shared API summary.'
  );
}
