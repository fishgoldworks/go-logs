'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Generate and validate every output before replacing any published directory.
module.exports = async function buildOutput(root, directories, generate, rename = fs.renameSync) {
  const stage = fs.mkdtempSync(path.join(root, '.build-stage-'));
  let backup, failure;
  // Rejection values may be falsy; completion is independent of their value.
  let failed = false;
  const saved = [],
    installed = [];

  try {
    await generate(stage);
    for (const name of directories)
      if (!fs.statSync(path.join(stage, name)).isDirectory()) throw Error('Missing staged directory: ' + name);
    backup = fs.mkdtempSync(path.join(root, '.build-backup-'));
    try {
      for (const name of directories) {
        const target = path.join(root, name),
          previous = path.join(backup, name);

        if (fs.existsSync(target)) {
          fs.mkdirSync(path.dirname(previous), { recursive: true });
          rename(target, previous);
          saved.push(name);
        }

        fs.mkdirSync(path.dirname(target), { recursive: true });
        rename(path.join(stage, name), target);
        installed.push(name);
      }
    } catch (error) {
      const recovery = [];

      for (const name of [...installed].reverse()) {
        try {
          fs.rmSync(path.join(root, name), { recursive: true, force: true });
        } catch (e) {
          recovery.push(e);
        }
      }

      for (const name of [...saved].reverse()) {
        try {
          rename(path.join(backup, name), path.join(root, name));
        } catch (e) {
          recovery.push(e);
        }
      }

      if (recovery.length)
        // eslint-disable-next-line preserve-caught-error -- AggregateError.errors retains the original and recovery failures.
        throw new AggregateError([error, ...recovery], 'Build replacement failed; backup retained at ' + backup);
      throw error;
    }
  } catch (error) {
    failure = error;
    failed = true;
  }

  try {
    fs.rmSync(stage, { recursive: true, force: true });
  } catch (error) {
    const message = failure instanceof Error ? failure.message : 'Build failed';

    failure = failed ? new AggregateError([failure, error], message + '; stage cleanup failed at ' + stage) : error;
    failed = true;
  }

  // A failed restoration leaves saved files here for manual recovery.
  const hasBackup = backup && directories.some((name) => fs.existsSync(path.join(backup, name)));

  if (backup && (!failed || !hasBackup)) {
    try {
      fs.rmSync(backup, { recursive: true, force: true });
    } catch (error) {
      const message = failure instanceof Error ? failure.message : 'Build failed';

      failure = failed ? new AggregateError([failure, error], message + '; backup cleanup failed at ' + backup) : error;
      failed = true;
    }
  }

  if (failed) throw failure;
};
