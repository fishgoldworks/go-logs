'use strict';

const fs = require('node:fs');
const path = require('node:path');

module.exports = function loadLibrary(target) {
  const resolved = path.resolve(target);

  // Node requires a forward slash, including on Windows, to resolve the directory
  // before a sibling .js/.json file.
  return require(fs.statSync(resolved).isDirectory() ? resolved + '/' : resolved);
};
