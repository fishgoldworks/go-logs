'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { packageRoot } = require('./package-layout');
const { npm, parseArgs, candidate } = require('./release-tools');

function pack(destination) {
  const output = destination || fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-release-'));

  fs.mkdirSync(output, { recursive: true });
  npm(['run', 'build'], { stdio: 'inherit' });
  const [packed] = JSON.parse(
    npm(['pack', '--ignore-scripts', '--dry-run=false', '--json', '--pack-destination', output], { cwd: packageRoot })
  );
  const tarball = path.join(output, packed.filename);
  // An old digest belongs to an earlier candidate at this destination.
  const { digest } = require('./release-tools');

  fs.writeFileSync(tarball + '.sha256', digest(tarball) + '  ' + packed.filename + '\n');
  const release = candidate(tarball);

  console.log(JSON.stringify(release));

  return release;
}

module.exports = pack;
if (require.main === module) pack(parseArgs(process.argv.slice(2), ['destination']).destination);
