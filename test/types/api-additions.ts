import {
  defaultLogger,
  Logger,
  LogRequest,
  LoggingRequest,
  LogContext,
  LogFactory,
  logLazy,
  consoleHandler,
  createHandler,
  createMemoryHandler,
  MemoryHandler
} from '../../index';
import ConsoleSubpath = require('../../src/consoleHandler');
import HandlerSubpath = require('../../src/createHandler');
import MemorySubpath = require('../../src/createMemoryHandler');
interface Operation {
  operationId: string;
  component: string;
}
const operation: Operation = { operationId: 'OP-1042', component: 'imports' };
const history: MemoryHandler = createMemoryHandler({ capacity: 100 });
const logger = new Logger({ name: 'orders', context: operation, handlers: [consoleHandler, history] });
const contextual: Logger = logger.withContext(operation);
const factory: LogFactory = function () {
  const owner: Logger = this;

  void owner;

  return { message: 'data', params: [42] };
};

const result: boolean = contextual.logLazy('debug', factory);

defaultLogger.logLazy('info', () => ({ message: [1, 2] }));
logLazy('info', () => ({ message: () => 42 }));
const defaultContext: Logger = defaultLogger.withContext({ source: 'default' });

logger.addHandler(
  createHandler(
    function (request) {
      const owner: Logger = this;
      const context: LogContext | undefined = request.context;
      const name: string | undefined = request.loggerName;

      void [owner, context, name];
    },
    {
      level: 'warn',
      filter: (request) => request.message !== null,
      formatter: (request) => `${String(request.context?.operationId)}:${String(request.message)}`
    }
  )
);
const records: LoggingRequest[] = history.getRecords();

history.clear();
const direct = new LogRequest({ context: operation, loggerName: 42 });
const directContext: LogContext | undefined = direct.context;

if (direct.context) {
  // @ts-expect-error Bound context is shallow readonly.
  direct.context.operationId = 'changed';
}

// @ts-expect-error Event metadata cannot be replaced.
direct.loggerName = 'changed';
// @ts-expect-error Event context cannot be replaced.
direct.context = {};
// @ts-expect-error Lazy factories must return the explicit envelope.
logger.logLazy('info', () => 'message');
// @ts-expect-error A message property is required even for undefined messages.
logger.logLazy('info', () => ({ params: [] }));
// @ts-expect-error Factory parameters must be an array.
logger.logLazy('info', () => ({ message: 'x', params: 'bad' }));
// @ts-expect-error Async factories are not supported.
logger.logLazy('info', async () => ({ message: 'x' }));
// @ts-expect-error Capacity is numeric, not a numeric string.
createMemoryHandler({ capacity: '10' });
// @ts-expect-error Context must be an object, not a primitive.
logger.withContext('request-42');
// @ts-expect-error clone() was deliberately not added.
logger.clone();
// @ts-expect-error Destination filters receive requests, not string messages.
createHandler(consoleHandler, { filter: (message: string) => message.length > 0 });
const subHistory = MemorySubpath();

new Logger({ handlers: [ConsoleSubpath, HandlerSubpath(subHistory, { level: 'error' })] });
void [defaultContext, result, records, directContext];

// inference must work inside inline factories, not only explicitly typed LogFactory values.
for (const invoke of [logger.logLazy.bind(logger), defaultLogger.logLazy.bind(defaultLogger), logLazy]) {
  const accepted = invoke('info', function () {
    const owner: Logger = this;

    owner.setName('inferred receiver');
    // @ts-expect-error An inferred logger receiver is not any.
    this.missingLoggerMethod();

    return { message: { id: 42 }, params: [owner.getName()] };
  });
  const outcome: boolean = accepted;

  void outcome;
  // @ts-expect-error Lazy logging is synchronous, not a Promise-returning operation.
  accepted.then(() => {});
}

// destination callbacks and the returned handler retain contextual types.
for (const makeHandler of [createHandler, HandlerSubpath]) {
  const wrapped = makeHandler(
    function (request) {
      const owner: Logger = this;
      const entry: LoggingRequest = request;

      void [owner, entry];
      // @ts-expect-error Inline handler receiver must not be inferred as any.
      this.missingLoggerMethod();
      // @ts-expect-error Wrapped handlers receive records, not string messages.
      request.toUpperCase();
    },
    {
      filter: function (request) {
        const owner: Logger = this;

        void owner;
        // @ts-expect-error Inline filter receiver must not be inferred as any.
        this.missingLoggerMethod();

        return request.level.value >= 400;
      },
      formatter: function (request) {
        const owner: Logger = this;

        void owner;
        // @ts-expect-error Inline formatter receiver must not be inferred as any.
        this.missingLoggerMethod();

        return request.message;
      }
    }
  );

  logger.addHandler(wrapped);
  // @ts-expect-error Returned handlers require a logging record.
  wrapped.call(logger, 'not a record');
  if (records[0]) {
    const outcome = wrapped.call(logger, records[0]);
    const ignored: void = outcome;

    void ignored;
    // @ts-expect-error A controlled handler does not return a Promise or a delivery boolean.
    outcome.then(() => {});
  }
}

// history calls and detached operations retain their inferred signatures.
for (const makeMemory of [createMemoryHandler, MemorySubpath]) {
  const memory = makeMemory({ capacity: 2 });
  const { getRecords, clear } = memory;

  logger.addHandler(function (request) {
    const stored = memory(request);
    const ignored: void = stored;

    void ignored;
    // @ts-expect-error Storage is synchronous and returns no result, not any.
    stored.then(() => {});
  });
  const snapshot = getRecords();
  const entries: LoggingRequest[] = snapshot;
  const cleared = clear();
  const ignored: void = cleared;

  void [entries, ignored];
  // @ts-expect-error A snapshot is an array, not any or a Promise.
  snapshot.then(() => {});
  // @ts-expect-error An arbitrary primitive is not a logging record.
  memory('not a record');
  // @ts-expect-error Clearing does not return a Promise or any.
  cleared.then(() => {});
}
