'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { describe, it } = require('node:test');
const contract = require('./helpers/callback-invocation-contract');

describe('source callback invocation', () => {
  contract(require('..'), globalThis, it);
});
for (const file of ['go-logs.js', 'go-logs.min.js']) {
  describe(file + ' callback invocation', () => {
    const environment = { console: {} };

    vm.runInNewContext(
      fs.readFileSync(path.join(require('./helpers/package-root'), 'dist', file), 'utf8'),
      environment
    );
    contract(environment.goLogs, environment, it);
  });
}
