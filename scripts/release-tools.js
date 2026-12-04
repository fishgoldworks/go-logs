'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { root } = require('./package-layout');
const npmCli = process.env.npm_execpath || path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');

function run(executable, args, options = {}) {
  const result = spawnSync(executable, args, {
    cwd: root,
    encoding: 'utf8',
    timeout: 180000,
    maxBuffer: 32 * 1024 * 1024,
    windowsHide: true,
    ...options
  });

  if (result.error) throw result.error;
  assert.equal(
    result.status,
    0,
    executable + ' ' + args.join(' ') + '\n' + (result.stdout || '') + (result.stderr || '')
  );

  return (result.stdout || '').trim();
}

function npm(args, options) {
  return run(process.execPath, [npmCli, ...args], options);
}

function parseArgs(args, allowed) {
  const options = { nodes: [] };

  for (let i = 0; i < args.length; i++) {
    const name = args[i].replace(/^--/, '');

    assert(allowed.includes(name) && args[i].startsWith('--'), 'Unknown option: ' + args[i]);
    if (name === 'browser') {
      options.browser = true;
      continue;
    }

    const value = args[++i];

    assert(value && !value.startsWith('--'), 'Missing --' + name + ' value');
    if (name === 'node') options.nodes.push(path.resolve(value));
    else {
      assert.equal(options[name], undefined, 'Duplicate --' + name);
      options[name] = path.resolve(value);
    }
  }

  assert(!(options.tarball && options.destination), 'Use either --tarball or --destination');

  return options;
}

function digest(tarball) {
  return crypto.createHash('sha256').update(fs.readFileSync(tarball)).digest('hex');
}

function candidate(tarball) {
  assert(tarball && fs.existsSync(tarball) && fs.statSync(tarball).isFile(), 'Missing supplied tarball: ' + tarball);
  assert(tarball.endsWith('.tgz'), 'Expected a .tgz release tarball');
  const sha256 = digest(tarball);

  if (fs.existsSync(tarball + '.sha256')) {
    assert.equal(
      fs
        .readFileSync(tarball + '.sha256', 'utf8')
        .trim()
        .split(/\s+/)[0],
      sha256,
      'Tarball SHA-256 mismatch'
    );
  }

  return { tarball: path.resolve(tarball), sha256 };
}

function withTransferredCandidate(directory, check) {
  const { name, version } = require('../package.json');
  const filename = name + '-' + version + '.tgz';
  const tarball = path.resolve(directory, filename);
  const record = tarball + '.sha256';

  assert(
    fs.lstatSync(record, { throwIfNoEntry: false })?.isFile(),
    'Transferred candidate is missing its digest record'
  );
  assert(fs.lstatSync(tarball, { throwIfNoEntry: false })?.isFile(), 'Missing supplied tarball: ' + tarball);
  const entries = fs.readdirSync(directory).filter((file) => /\.tgz(?:\.sha256)?$/i.test(file));

  assert.equal(entries.length, 2, 'Expected exactly one archive and matching digest record');
  const match = /^([a-f0-9]{64}) {2}([^\r\n]+)\r?\n$/.exec(fs.readFileSync(record, 'utf8'));

  assert(match && match[2] === filename, 'Malformed transferred candidate digest record');
  const sha256 = digest(tarball);

  assert.equal(sha256, match[1], 'Tarball SHA-256 mismatch');
  const result = check({ tarball, sha256 });

  assert.equal(digest(tarball), sha256, 'Transferred candidate changed during intake');

  return result;
}

function requireTarball(options) {
  assert(options.tarball, 'Supply --tarball <file.tgz>; create a candidate with npm run pack:package first.');

  return candidate(options.tarball);
}

module.exports = { run, npm, parseArgs, digest, candidate, requireTarball, withTransferredCandidate };
