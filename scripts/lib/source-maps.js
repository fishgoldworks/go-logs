'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const normalise = (text) => text.replace(/\r\n/g, '\n');

// Both distribution maps must reach the shipped authored modules directly.
module.exports = function validateSourceMaps(directory, authoredFiles) {
  for (const name of ['go-logs.js', 'go-logs.min.js']) {
    const source = fs.readFileSync(path.join(directory, 'dist', name), 'utf8');

    assert.match(source, new RegExp('//# sourceMappingURL=' + name.replaceAll('.', '\\.') + '\\.map\\s*$'));
    const map = JSON.parse(fs.readFileSync(path.join(directory, 'dist', name + '.map'), 'utf8'));

    assert.equal(map.version, 3);
    assert.equal(map.file, name);
    assert(Array.isArray(map.sources) && Array.isArray(map.sourcesContent), 'Missing embedded source-map content');
    assert.equal(map.sources.length, map.sourcesContent.length);
    assert.equal(typeof map.mappings, 'string');
    assert(map.mappings.length > 0, 'Missing source-map mappings');
    assert(
      map.sources.every((file) => !/^(?:[A-Za-z]:[\\/]|\/|file:)/.test(file)),
      'Absolute source-map path'
    );
    for (const file of authoredFiles) {
      const matches = map.sources.flatMap((source, index) => (source.endsWith('/' + file) ? [index] : []));

      assert.equal(matches.length, 1, 'Missing or duplicate authored source-map module: ' + file);
      assert.equal(typeof map.sourcesContent[matches[0]], 'string', 'Missing embedded source-map content: ' + file);
      assert.equal(
        normalise(map.sourcesContent[matches[0]]),
        normalise(fs.readFileSync(path.join(directory, file), 'utf8')),
        'Stale embedded source-map content: ' + name + ': ' + file
      );
    }
  }
};
