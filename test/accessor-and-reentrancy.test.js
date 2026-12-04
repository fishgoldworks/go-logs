'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const contract = require('./helpers/accessor-and-reentrancy-contract');
const root = path.resolve(__dirname, '..');

contract('source accessor and reentrancy contract', () => {
  for (const file of Object.keys(require.cache))
    if (file === path.join(root, 'index.js') || file.startsWith(path.join(root, 'src') + path.sep))
      delete require.cache[file];

  return { api: require('..'), environment: globalThis };
});
for (const file of ['go-logs.js', 'go-logs.min.js']) {
  contract(file + ' accessor and reentrancy contract', () => {
    const environment = { console: {} };

    vm.runInNewContext(
      fs.readFileSync(path.join(require('./helpers/package-root'), 'dist', file), 'utf8'),
      environment,
      { filename: file, timeout: 1000 }
    );

    return { api: environment.goLogs, environment };
  });
}
