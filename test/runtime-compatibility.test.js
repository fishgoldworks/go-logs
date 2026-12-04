'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const api = require('..');
const { checkApi, checkContext } = require('./consumer/commonjs');

test('whole-library default import preserves the CommonJS object and named inventory', function () {
  assert.equal(api.default, api);
  assert.equal(Object.prototype.propertyIsEnumerable.call(api, 'default'), false);
  assert.equal(api.default.Logger, api.Logger);
});

test('context snapshots preserve own enumerable string/symbol copying and proxy ordering', function () {
  checkContext(api);
});

test('minimum-runtime consumer exercises the public source behaviour', async function () {
  await checkApi(api);
});
