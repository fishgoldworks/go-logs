'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function runtimeFiles(directory, prefix = '') {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      return ['temp', '.tmp'].includes(entry.name)
        ? []
        : runtimeFiles(path.join(directory, entry.name), prefix + entry.name + '/');
    }

    return entry.name.endsWith('.js') ? [prefix + entry.name] : [];
  });
}

const identity = (file) => {
  const absolute = path.resolve(file);

  return process.platform === 'win32' ? absolute.toLowerCase() : absolute;
};

// Run beside the native reporter: thresholds alone accept an empty measurement.
module.exports = async function* verifyCoverage(events) {
  let measured = false;

  for await (const event of events) {
    if (event.type !== 'test:coverage') continue;
    const files = event.data.summary.files;
    const expected = ['index.js', ...runtimeFiles(path.join(root, 'src'), 'src/')];
    const covered = new Map(files.map((file) => [identity(file.path), file]));

    for (const relative of expected) {
      const file = covered.get(identity(path.join(root, relative)));

      assert(file && file.totalLineCount > 0, 'Missing runtime coverage: ' + relative);
    }

    measured = true;
    yield 'Coverage inventory verified: ' + expected.length + ' runtime modules\n';
  }

  assert(measured, 'Missing runtime coverage report');
};
