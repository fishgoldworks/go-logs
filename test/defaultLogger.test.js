'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');

for (const order of ['root-first', 'instance-first', 'function-first', 'query-first']) {
  test(`${order} preserves default identity, configuration and console-free initialization`, () => {
    const result = spawnSync(
      process.execPath,
      [path.join(__dirname, 'helpers/default-instance-order.cjs'), root, order],
      {
        encoding: 'utf8',
        timeout: 10000
      }
    );

    assert.equal(result.status, 0, result.stderr);
  });
}
