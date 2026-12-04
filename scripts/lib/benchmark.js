'use strict';

// Run outside coverage/profiling. A baseline can be a previous extracted library
// or either self-contained bundle. Each candidate uses a fresh Node process.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

function argument(name, fallback) {
  const i = process.argv.indexOf(name);

  if (i < 0) return fallback;
  if (i + 1 >= process.argv.length || process.argv[i + 1].startsWith('--')) throw Error(`Missing ${name} value`);

  return process.argv[i + 1];
}

function positive(name, fallback) {
  const value = Number(argument(name, fallback));

  if (!Number.isSafeInteger(value) || value < 1) throw Error(`${name} must be a positive integer`);

  return value;
}

module.exports = function run(measure) {
  const iterations = positive('--iterations', 150000);
  const samples = positive('--samples', 7);
  const warmup = positive('--warmup', 30000);
  const rounds = positive('--rounds', 3);
  const timeout = positive('--timeout-ms', 240000);
  const selectedCases = argument('--cases', null);
  // Split long runs into alternating-order batches without losing completed data.
  const roundOffset = Number(argument('--round-offset', 0));

  if (!Number.isSafeInteger(roundOffset) || roundOffset < 0)
    throw Error('--round-offset must be a nonnegative integer');
  function median(values) {
    const a = [...values].sort((a, b) => a - b);
    const i = a.length >> 1;

    return a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2;
  }

  if (process.argv.includes('--worker')) {
    process.stdout.write(
      JSON.stringify(
        measure(argument('--target', '.'), Number(argument('--offset', 0)), {
          iterations,
          samples,
          warmup,
          selectedCases
        })
      )
    );
  } else {
    const target = path.resolve(argument('--target', path.resolve(__dirname, '../..')));
    const baseline = argument('--baseline', null);
    const runs = { candidate: [], baseline: [] };

    for (let round = roundOffset; round < roundOffset + rounds; round++) {
      const entries = baseline
        ? [
            ['baseline', path.resolve(baseline)],
            ['candidate', target]
          ]
        : [['candidate', target]];

      if (round % 2) entries.reverse();
      for (const [label, entry] of entries) {
        const child = spawnSync(
          process.execPath,
          [
            process.argv[1],
            '--worker',
            '--target',
            entry,
            '--samples',
            String(samples),
            '--iterations',
            String(iterations),
            '--warmup',
            String(warmup),
            '--offset',
            String(round),
            ...(selectedCases === null ? [] : ['--cases', selectedCases])
          ],
          { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout, windowsHide: true }
        );

        if (child.error) {
          if (child.error.code === 'ETIMEDOUT')
            throw Error(`Benchmark worker timed out after ${timeout} ms for ${entry}`);
          throw child.error;
        }

        if (child.status !== 0) throw Error(child.stderr || child.stdout || `Worker exit ${child.status}`);
        runs[label].push(JSON.parse(child.stdout));
      }
    }

    const summary = {};

    for (const name of Object.keys(runs.candidate[0].times)) {
      const values = runs.candidate.flatMap((run) => run.times[name]);
      const baseValues = runs.baseline.flatMap((run) => run.times[name]);
      const checksum = runs.candidate[0].checksums[name][0];

      for (const run of [...runs.candidate, ...runs.baseline])
        if (run.checksums[name].some((v) => v !== checksum)) throw Error(`Candidate behavior differs for ${name}`);
      const after = median(values),
        before = baseValues.length ? median(baseValues) : null;

      summary[name] = {
        baselineNs: before,
        candidateNs: after,
        speedup: before === null ? null : before / after,
        candidateMinNs: Math.min(...values),
        candidateMaxNs: Math.max(...values),
        baselineMinNs: baseValues.length ? Math.min(...baseValues) : null,
        baselineMaxNs: baseValues.length ? Math.max(...baseValues) : null
      };
    }

    const result = {
      environment: {
        node: process.version,
        v8: process.versions.v8,
        platform: process.platform,
        arch: process.arch,
        cpu: os.cpus()[0]?.model
      },
      method: {
        rounds,
        roundOffset,
        samples,
        iterations,
        warmup,
        selectedCases,
        statistic:
          'pooled median; fresh process per candidate per round; alternating candidate and scenario order; bounded live record ring; no actual I/O'
      },
      summary,
      runs
    };

    console.log('Scenario'.padEnd(25), 'Baseline ns'.padStart(12), 'Candidate ns'.padStart(13), 'Speedup'.padStart(9));
    for (const [name, r] of Object.entries(summary))
      console.log(
        name.padEnd(25),
        (r.baselineNs === null ? '-' : r.baselineNs.toFixed(1)).padStart(12),
        r.candidateNs.toFixed(1).padStart(13),
        (r.speedup === null ? '-' : r.speedup.toFixed(2) + 'x').padStart(9)
      );
    const out = argument('--output', null);

    if (out) fs.writeFileSync(path.resolve(out), JSON.stringify(result, null, 2) + '\n');
  }
};
