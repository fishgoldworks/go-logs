'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const contract = require('./helpers/default-logger-contract');
const root = path.resolve(__dirname, '..');

contract('source explicit default logger access', () => {
  for (const file of Object.keys(require.cache)) {
    if (file === path.join(root, 'index.js') || file.startsWith(path.join(root, 'src') + path.sep))
      delete require.cache[file];
  }

  return require('../index');
});
for (const name of ['go-logs.js', 'go-logs.min.js']) {
  contract(name + ' explicit default logger access', () => {
    const context = { console: {} };

    vm.runInNewContext(fs.readFileSync(path.join(require('./helpers/package-root'), 'dist', name), 'utf8'), context);

    return context.goLogs;
  });
}
