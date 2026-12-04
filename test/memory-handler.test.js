'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const contract = require('./helpers/memory-contract');

contract('source', () => require('../src/createMemoryHandler'));
for (const file of ['go-logs.js', 'go-logs.min.js']) {
  contract(file, () => {
    const environment = { console: {} };

    vm.runInNewContext(
      fs.readFileSync(path.join(require('./helpers/package-root'), 'dist', file), 'utf8'),
      environment,
      { filename: file, timeout: 1000 }
    );

    return environment.goLogs.createMemoryHandler;
  });
}
