'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const recordPipelineSection = /^<!-- record-pipeline:start -->\r?\n([\s\S]*?)^<!-- record-pipeline:end -->\r?$/m;

function walkthrough(directory) {
  const root = path.resolve(directory);
  const document = fs.readFileSync(path.join(root, 'docs/API.md'), 'utf8');
  const section = recordPipelineSection.exec(document);

  assert.ok(section, 'Missing linked record-pipeline walkthrough in docs/API.md');
  const api = require(root + '/');
  const code = [];
  const expression = /```javascript\r?\n([\s\S]*?)\r?\n```/g;
  let match;

  while ((match = expression.exec(section[1]))) code.push(match[1]);
  assert.strictEqual(code.length, 6, 'Expected all six linked JavaScript walkthrough examples');
  const context = vm.createContext({
    require: function (name) {
      assert.strictEqual(name, 'go-logs');

      return api;
    },
    console: { log: function () {} }
  });

  vm.runInContext(code.join('\n'), context, { timeout: 2000 });
  assert.strictEqual(
    vm.runInContext(
      'history.getRecords().every(function(record){return typeof record.timestamp === "number";})',
      context
    ),
    true
  );
  assert.strictEqual(vm.runInContext('externalLines.length > 0', context), true);
  assert.strictEqual(
    vm.runInContext(
      'externalLines.every(function(line){return line.indexOf("reason") < 0 && line.indexOf("PRIVATE") < 0;})',
      context
    ),
    true
  );
}

module.exports = { recordPipelineSection, walkthrough };
if (require.main === module) {
  walkthrough(process.argv[2]);
  console.log('Linked record-pipeline walkthrough passed on ' + process.version);
}
