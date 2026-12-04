'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const { summaryReferences } = require('../scripts/documentation-schema');
const root = process.env.GO_LOGS_PACKAGE_ROOT || path.resolve(__dirname, '..');
const api = require(root + '/');
const source = fs.readFileSync(path.join(root, 'src/Logger.js'), 'utf8');
const reference = fs.readFileSync(path.join(root, 'docs/API.md'), 'utf8');
const { entries, headings } = summaryReferences(reference);
const lines = reference.split(/\r?\n/);

for (const method of ['getAllTransformers', 'addTransformer', 'removeTransformer', 'clearTransformers']) {
  const jsdoc = [...source.matchAll(/\/\*\*([\s\S]*?)\*\//g)]
    .map((match) => match[1])
    .find((block) => block.includes('#logger' + method.toLowerCase()) && block.includes('@example'));

  assert(jsdoc, method + ' source example');
  const sourceExample = jsdoc
    .split('@example')[1]
    .split('@see')[0]
    .split('\n')
    .map((line) => line.replace(/^\s*\* ?/, ''))
    .join('\n');
  const entry = [...entries].find(([signature]) => signature.startsWith('logger.' + method + '('));

  assert(entry, method + ' instance reference');
  const target = entry[1].target;
  const next = headings.find((heading) => heading.index > target.index && heading.level <= target.level);
  const section = lines.slice(target.index + 1, next?.index).join('\n');
  const documented = /```javascript\n([\s\S]*?)\n```/.exec(section);

  assert(documented, method + ' reference example');
  for (const [kind, code] of [
    ['source', sourceExample],
    ['reference', documented[1]]
  ]) {
    test(method + ' ' + kind + ' example registers valid transformers for actual dispatch', () => {
      assert.doesNotThrow(() =>
        vm.runInNewContext(code + '\nlogger.info("example-dispatch");', { Logger: api.Logger }, { timeout: 1000 })
      );
    });
  }
}
