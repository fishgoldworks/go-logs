'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

test('the complete README_V2 walkthrough executes the implemented global/local API', () => {
  const root = path.resolve(__dirname, '..');

  require('./consumer/walkthrough')(
    require((process.env.GO_LOGS_PACKAGE_ROOT || root) + '/'),
    fs.readFileSync(path.join(root, 'README_V2.md'), 'utf8')
  );
});
