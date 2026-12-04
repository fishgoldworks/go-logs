'use strict';

const { performance } = require('node:perf_hooks');

module.exports = function measure(target, offset, settings) {
  const { iterations, samples, warmup, selectedCases } = settings;
  const api = require('../scripts/lib/load-library')(target);
  const { Logger, LogLevel, LogRequest, info } = api;
  let sink = 0;
  // Keep a bounded ring of actual records alive so record creation cannot be
  // optimised away. All candidates use the same consumer and live-set size.
  const retained = new Array(256);
  let cursor = 0;

  function consume(req) {
    retained[cursor++ & 255] = req;
    sink = (sink + req.level.value + req.params.length + (typeof req.message === 'number' ? req.message : 1)) | 0;
  }

  const logger = new Logger({ handlers: [consume] });
  const disabled = new Logger({ level: LogLevel.OFF, handlers: [consume] });
  const warn = new Logger({ level: LogLevel.WARN, handlers: [consume] });
  const empty = new Logger();
  const reject = new Logger({ filters: [() => false], handlers: [consume] });
  const filtered = new Logger({ filters: [() => true, (req) => req.level === LogLevel.INFO], handlers: [consume] });
  const identity = new Logger({ formatter: (req) => req.message, handlers: [consume] });
  const formatted = new Logger({ formatter: (req) => 'message:' + req.message, handlers: [consume] });
  const multiple = new Logger({ filters: [() => true], handlers: [consume, consume, consume] });
  const pair = [{ id: 42 }, 'detail'],
    many = Array.from({ length: 16 }, (_, i) => i);
  const custom = LogLevel(350, 'notice');
  // Prior-release baselines expose the same instance through the former accessor.
  const defaultLogger =
    api.defaultLogger || (typeof api.getDefaultLogger === 'function' ? api.getDefaultLogger() : Logger.getDefault());

  defaultLogger.clearHandlers().clearFilters().setFormatter(null).setLevel(LogLevel.ALL).addHandler(consume);
  const timestampKey = Object.prototype.hasOwnProperty.call(new LogRequest({}), 'timestamp')
    ? 'timestamp'
    : 'timeStamp';
  const allCases = {
    off: (i) => disabled.info(i),
    'below-threshold': (i) => warn.info(i),
    'below-custom-number': (i) => warn.log(350, i),
    'below-custom-string': (i) => warn.log('350', i),
    'no-handlers': (i) => empty.info(i),
    'rejected-filter': (i) => reject.info(i),
    'one-handler': (i) => logger.info(i),
    'two-params': (i) => logger.info(i, ...pair),
    'sixteen-params': (i) => logger.info(i, ...many),
    'two-filters': (i) => filtered.info(i),
    'identity-formatter': (i) => identity.info(i),
    'changed-formatter': (i) => formatted.info(i),
    'three-handlers': (i) => multiple.info(i),
    'string-level': (i) => logger.log('info', i),
    'numeric-string-level': (i) => logger.log('300', i),
    'numeric-level': (i) => logger.log(300, i),
    'custom-number': (i) => logger.log(350, i),
    'custom-string': (i) => logger.log('350', i),
    'custom-instance': (i) => logger.log(custom, i),
    'top-level': (i) => info(i),
    'enabled-builtin': () => logger.isLevelEnabled(LogLevel.INFO),
    'enabled-custom-number': () => logger.isLevelEnabled(350),
    'enabled-custom-string': () => logger.isLevelEnabled('350'),
    'lookup-name': () => LogLevel.get('warn') === LogLevel.WARN,
    'lookup-number': () => LogLevel.get(400) === LogLevel.WARN,
    'lookup-numeric-string': () => LogLevel.get('400') === LogLevel.WARN,
    'lookup-unknown': () => LogLevel.get('unknown') === undefined,
    'construct-record': (i) => {
      consume(new LogRequest({ message: i, level: LogLevel.INFO, params: pair, [timestampKey]: 1000 }));

      return true;
    }
  };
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
    lastMessage: retained[(cursor - 1) & 255]?.message
  };
};
