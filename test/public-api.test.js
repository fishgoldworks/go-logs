'use strict';

const path = require('node:path');
const publicContract = require('./helpers/public-contract');
const root = path.resolve(__dirname, '..');

publicContract('public source contract', () => {
  for (const file of Object.keys(require.cache)) {
    if (file === path.join(root, 'index.js') || file.startsWith(path.join(root, 'src') + path.sep))
      delete require.cache[file];
  }

  return require('..');
});
