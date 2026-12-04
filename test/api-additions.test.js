'use strict';

const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const contract = require('./helpers/additions-contract');
const root = path.resolve(__dirname, '..');

contract('source API additions', () => {
  for (const file of Object.keys(require.cache)) {
    if (file === path.join(root, 'index.js') || file.startsWith(path.join(root, 'src') + path.sep))
      delete require.cache[file];
  }

  return require('..');
});
for (const file of ['go-logs.js', 'go-logs.min.js']) {
  contract(file + ' API additions', () => {
    const context = { console: {} };

    vm.runInNewContext(fs.readFileSync(path.join(require('./helpers/package-root'), 'dist', file), 'utf8'), context, {
      timeout: 1000
    });

    return context.goLogs;
  });
}
