'use strict';

const { performance } = require('node:perf_hooks');

module.exports = function measure(target, offset, settings) {
  const { iterations, samples, warmup, selectedCases } = settings;
  const { Logger, LogLevel, createHandler, createMemoryHandler, createOutputHandler } =
    require('../scripts/lib/load-library')(target);
  let sink = 0;
  const retained = new Array(256);
  let cursor = 0;

  function consume(req) {
    retained[cursor++ & 255] = req;
    sink = (sink + req.level.value + req.params.length) | 0;
  }

  const payload = { id: 42 };
  const plain = new Logger({ handlers: [consume] });
  const disabled = new Logger({ level: 'warn', handlers: [consume] });
  const named = new Logger({ name: 'checkout', handlers: [consume] });
  const context = plain.withContext({ requestId: 'REQ-218', orderId: 'ORD-1042' });
  const both = named.withContext({ requestId: 'REQ-218', orderId: 'ORD-1042' });
  const wrapped = new Logger({ handlers: [createHandler(consume, { level: 'info' })] });
  const rejected = new Logger({ handlers: [createHandler(consume, { level: 'error' })] });
  const formatted = new Logger({ handlers: [createHandler(consume, { formatter: (r) => 'prefix:' + r.message })] });
  const history = createMemoryHandler({ capacity: 256 });
  const memory = new Logger({ handlers: [history] });
  const factory = () => ({ message: 'entry', params: [payload] });
  const writeOnly = createMemoryHandler({ capacity: 256 });
  const refill = createMemoryHandler({ capacity: 256 });
  const retainedRecord = { message: 'existing-record', level: LogLevel.INFO, params: [] };

  // Setup operations have their own workloads. Retaining each result prevents
  // elimination, but these timings also include the small public-result check.
  function retain(value) {
    retained[cursor++ & 255] = value;
    sink ^= cursor;

    return value;
  }

  const snapshots = {};

  for (const capacity of [64, 1024]) {
    for (const state of ['partial', 'aligned', 'wrapped', 'wrapped-middle', 'wrapped-last']) {
      const buffer = createMemoryHandler({ capacity });
      const counts = {
        partial: capacity / 2,
        aligned: capacity,
        wrapped: capacity + 17,
        'wrapped-middle': capacity + capacity / 2,
        'wrapped-last': capacity * 2 - 1
      };
      const count = counts[state];

      for (let i = 0; i < count; i++) buffer({ message: i });
      const expected = Math.min(count, capacity);

      snapshots[`history-snapshot-${state}-${capacity}`] = () => {
        const records = buffer.getRecords();

        // Keep the allocated array alive and inspect its contents.
        retained[cursor++ & 255] = records;
        sink ^= records[0].message;

        return (
          records.length === expected &&
          records[0].message === count - expected &&
          records[expected - 1].message === count - 1
        );
      };
    }
  }

  const allCases = {
    'construct-logger': () => retain(new Logger({ level: 'info', handlers: [consume] })).getLevel() === LogLevel.INFO,
    'copy-logger': () => retain(new Logger(named)).getName() === 'checkout',
    'bind-context': () => retain(context.withContext({ component: 'checkout' })).getName() === null,
    'construct-handler': () => typeof retain(createHandler(consume, { level: 'info' })) === 'function',
    'construct-history': () => typeof retain(createMemoryHandler({ capacity: 256 })) === 'function',
    'history-write-only': () => writeOnly(retainedRecord) === undefined,
    'history-clear-refill': () => {
      refill.clear();
      refill(retainedRecord);
      const records = refill.getRecords();

      retain(records);

      return records.length === 1 && records[0] === retainedRecord;
    },
    direct: () => plain.info('entry', payload),
    'guard-enabled': () => plain.isLevelEnabled(LogLevel.INFO) && plain.info('entry', payload),
    'lazy-enabled-reused-factory': () => plain.logLazy(LogLevel.INFO, factory),
    'lazy-enabled-inline-factory': () => plain.logLazy(LogLevel.INFO, () => ({ message: 'entry', params: [payload] })),
    'guard-disabled': () => disabled.isLevelEnabled(LogLevel.DEBUG) && disabled.debug('entry', payload),
    'lazy-disabled-reused-factory': () => disabled.logLazy(LogLevel.DEBUG, factory),
    'lazy-disabled-inline-factory': () =>
      disabled.logLazy(LogLevel.DEBUG, () => ({ message: 'entry', params: [payload] })),
    'named-record': () => named.info('entry', payload),
    'context-record': () => context.info('entry', payload),
    'named-context-record': () => both.info('entry', payload),
    'local-threshold-forward': () => wrapped.info('entry', payload),
    'local-threshold-reject': () => rejected.info('entry', payload),
    'local-message-format': () => formatted.info('entry', payload),
    'bounded-memory-handler': () => memory.info('entry', payload),
    ...snapshots
  };

  // Keep old-version comparisons usable: only expose new-stage workloads when supported.
  if (typeof createOutputHandler === 'function') {
    const identity = new Logger({ transformers: [(record) => record], handlers: [consume] });
    const projected = new Logger({
      transformers: [(record) => Object.assign({}, record, { message: 'projected' })],
      handlers: [consume]
    });
    const local = new Logger({
      handlers: [
        createOutputHandler((record) => record, {
          transformers: [(record) => record],
          consume: (record) => consume(record)
        })
      ]
    });
    const replacement = new Logger({
      handlers: [
        createOutputHandler((record) => record, {
          transformers: [(record) => Object.assign({}, record, { message: 'projected' })],
          consume: (record) => consume(record)
        })
      ]
    });

    allCases['construct-output-handler'] = () =>
      typeof retain(createOutputHandler((record) => record, { consume })) === 'function';
    allCases['global-identity-transformer'] = () => identity.info('entry', payload);
    allCases['global-replacement-transformer'] = () => projected.info('entry', payload);
    allCases['local-identity-output'] = () => local.info('entry', payload);
    allCases['local-replacement-output'] = () => replacement.info('entry', payload);
  }

  const names = selectedCases === null ? Object.keys(allCases) : selectedCases.split(',');

  if (new Set(names).size !== names.length) throw Error('Duplicate benchmark case');
  for (const name of names)
    if (!Object.prototype.hasOwnProperty.call(allCases, name)) throw Error(`Unknown benchmark case: ${name}`);
  const cases = Object.fromEntries(names.map((name) => [name, allCases[name]]));
  const times = Object.fromEntries(Object.keys(cases).map((name) => [name, []]));
  const checksums = Object.fromEntries(Object.keys(cases).map((name) => [name, []]));

  // Alternate sweep direction to reduce a consistent case-order bias.
  for (let round = 0; round < samples; round++) {
    const entries = Object.entries(cases);

    if ((round + offset) % 2) entries.reverse();
    for (const [name, fn] of entries) {
      for (let i = 0; i < warmup; i++) sink ^= fn(i) ? 1 : 0;
      let count = 0;
      const start = performance.now();

      for (let i = 0; i < iterations; i++) if (fn(i)) count++;
      const elapsed = performance.now() - start;

      times[name].push((elapsed * 1e6) / iterations);
      checksums[name].push(count);
      sink ^= count;
    }
  }

  for (const values of Object.values(checksums))
    if (values.some((v) => v !== values[0])) throw Error('Inconsistent scenario result');
  if (names.includes('history-write-only')) {
    const records = writeOnly.getRecords();
    const expected = Math.min(256, (warmup + iterations) * samples);

    if (records.length !== expected || records.some((record) => record !== retainedRecord))
      throw Error('Write-only history did not retain the expected records');
  }

  return {
    target,
    node: process.version,
    v8: process.versions.v8,
    iterations,
    samples,
    warmup,
    times,
    checksums,
    sink,
    lastMessage: retained[(cursor - 1) & 255]?.message,
    historyCount: history.getRecords().length
  };
};
