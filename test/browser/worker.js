'use strict';

const unexpected = [];

addEventListener('unhandledrejection', (event) => {
  unexpected.push(event.reason);
  event.preventDefault();
});
function describeReason(reason) {
  try {
    return String(reason);
  } catch (error) {
    return '[unprintable rejection reason]';
  }
}

try {
  if (typeof goLogs === 'undefined') {
    const bundle = new URL(self.location.href).searchParams.get('bundle');

    if (!['go-logs.js', 'go-logs.min.js'].includes(bundle)) throw Error('Unknown bundle');
    importScripts('/dist/' + bundle);
  }

  const history = goLogs.createMemoryHandler({ capacity: 2 });
  const logger = new goLogs.Logger({ handlers: [history] }).withContext({ worker: true });

  logger.logLazy('info', () => ({ message: 'worker' }));
  if (history.getRecords()[0].message !== 'worker' || history.getRecords()[0].context.worker !== true)
    throw Error('Wrong worker record');
  // Do not terminate on a synchronous success message before this worker has
  // reported pending unhandled rejections. This is a bounded smoke check, not
  // a guarantee about arbitrary future asynchronous work.
  setTimeout(() => {
    const errors = unexpected.map(describeReason);

    postMessage(errors.length ? { passed: false, error: errors.join('\n'), errors } : { passed: true });
  }, 20);
} catch (error) {
  postMessage({ passed: false, error: String(error.stack || error) });
}
