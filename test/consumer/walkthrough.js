'use strict';

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

module.exports = function walkthrough(api, document) {
  const code = [];
  const expression = /```javascript\r?\n([\s\S]*?)\r?\n```/g;
  let match;

  while ((match = expression.exec(document))) code.push(match[1]);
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
};

if (require.main === module) {
  module.exports(require(process.argv[2] + '/'), fs.readFileSync(process.argv[3], 'utf8'));
  console.log('Linked record-pipeline walkthrough passed on ' + process.version);
}
