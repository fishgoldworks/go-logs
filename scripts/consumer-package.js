'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { npm, candidate } = require('./release-tools');

module.exports = function install(tarball) {
  const release = candidate(tarball);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-consumer-'));
  const cleanup = () => fs.rmSync(temp, { recursive: true, force: true });

  try {
    fs.writeFileSync(path.join(temp, 'package.json'), '{"name":"go-logs-consumer","private":true}\n');
    npm(
      ['install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=false', release.tarball],
      { cwd: temp }
    );

    return { root: path.join(temp, 'node_modules/go-logs'), temp, cleanup, release };
  } catch (error) {
    cleanup();
    throw error;
  }
};
