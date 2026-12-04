'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const contract = require('./helpers/performance-contract');
const root = path.resolve(__dirname, '..');

contract('source optimization safety contract', () => {
  for (const file of Object.keys(require.cache))
    if (file === path.join(root, 'index.js') || file.startsWith(path.join(root, 'src') + path.sep))
      delete require.cache[file];

  return require('..');
});
for (const file of ['go-logs.js', 'go-logs.min.js']) {
  const source = fs.readFileSync(path.join(require('./helpers/package-root'), 'dist', file), 'utf8');

  contract(`${file} optimization safety contract`, () => {
    const context = { Date, console: {} };

    vm.runInNewContext(source, context, { filename: file, timeout: 1000 });

    return context.goLogs;
  });
}
