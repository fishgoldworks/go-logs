'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { describe, it } = require('node:test');
const contract = require('./helpers/async-delivery-contract');

const loaders = [['source', () => require('../index')]];

if (!process.env.GO_LOGS_ASYNC_SOURCE_ONLY) {
  for (const name of ['go-logs.js', 'go-logs.min.js'])
    loaders.push([
      name,
      () => {
        const scope = {};

        vm.runInNewContext(fs.readFileSync(path.join(require('./helpers/package-root'), 'dist', name), 'utf8'), scope);

        return scope.goLogs;
      }
    ]);
}

for (const [name, load] of loaders)
  describe(name + ' async delivery', () => {
    for (const check of contract.cases(load)) it(check.name, { timeout: 5000 }, check.run);
  });
