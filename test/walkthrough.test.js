'use strict';

const path = require('node:path');
const { test } = require('node:test');
const { walkthrough } = require('./consumer/walkthrough');

test('the API walkthrough executes the complete record pipeline', () => {
  const root = process.env.GO_LOGS_PACKAGE_ROOT || path.resolve(__dirname, '..');

  walkthrough(root);
});
