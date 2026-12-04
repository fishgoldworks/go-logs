import Logs, {
  Logger,
  LogLevel,
  LogRequest,
  isLevelEnabled,
  log,
  trace,
  debug,
  info,
  warn,
  error,
  fatal,
  logLazy,
  consoleHandler,
  createHandler,
  createMemoryHandler
} from 'go-logs';
import type { LoggingRequest, LogFilter, LoggerOptions } from 'go-logs';

function equal(actual: unknown, expected: unknown): void {
  if (actual !== expected) throw new Error('Consumer assertion failed: ' + String(actual) + ' !== ' + String(expected));
}

equal(Logs.Logger, Logger);
equal(Logs.LogLevel, LogLevel);
equal(Logs.LogRequest, LogRequest);
equal(Logs.isLevelEnabled, isLevelEnabled);
equal(Logs.log, log);
equal(Logs.trace, trace);
equal(Logs.debug, debug);
equal(Logs.info, info);
equal(Logs.warn, warn);
equal(Logs.error, error);
equal(Logs.fatal, fatal);
equal(Logs.logLazy, logLazy);
equal(Logs.consoleHandler, consoleHandler);
equal(Logs.createHandler, createHandler);
equal(Logs.createMemoryHandler, createMemoryHandler);

const memory = Logs.createMemoryHandler({ capacity: 2 });
const logger: Logger = new Logs.Logger({ level: Logs.LogLevel.WARN, handlers: [memory], context: { id: 'typed' } });

equal(logger.info('ignored'), false);
equal(
  logger.logLazy('warn', () => ({ message: 'typed', params: [42] })),
  true
);
const record: LoggingRequest | undefined = memory.getRecords()[0];

if (!record) throw new Error('Missing typed record');
equal(record.message, 'typed');
equal(record.params[0], 42);
equal(record.context?.id, 'typed');

Logs.defaultLogger.clearHandlers().clearFilters().setFormatter(null).setLevel('all').addHandler(memory);
equal(Logs.error('default facade'), true);
equal(memory.getRecords()[1]?.message, 'default facade');
Logs.defaultLogger.clearHandlers();

// compile and execute complete manual records, copies, and explicit defaults.
export const manual = new LogRequest({ level: LogLevel.INFO, message: 'manual', params: [42] });
const directMemory = createMemoryHandler({ capacity: undefined });

directMemory(manual);
equal(directMemory.getRecords()[0], manual);
equal(manual.level, LogLevel.INFO);
equal(manual.params[0], 42);
equal(typeof manual.timestamp, 'number');
const manualCopy = new LogRequest(manual);

equal(manualCopy === manual, false);
equal(manualCopy.params, manual.params);
equal(LogRequest(manual) === manual, true);
export function makeRequest() {
  return LogRequest({ message: 'factory export' });
}

const mappedRequests: LogRequest<string, number[]>[] = [{ message: 'callback', params: [1] }].map((data) =>
  LogRequest(data)
);

equal(mappedRequests[0]?.message, 'callback');
equal(mappedRequests[0]?.params?.[0], 1);
const emptyRequest = new LogRequest({ level: undefined, params: undefined, timestamp: undefined });

equal(new LogRequest(emptyRequest).level, undefined);
equal(LogRequest(emptyRequest), emptyRequest);
const optionalLogger = new Logger({ level: undefined, filters: undefined, handlers: undefined, formatter: undefined });
const defaultDestination = createHandler(directMemory, { level: undefined, filter: undefined, formatter: undefined });

optionalLogger.addHandler(defaultDestination);
equal(
  optionalLogger.logLazy('info', () => ({ message: 'defaults', params: undefined })),
  true
);
equal(directMemory.getRecords()[1]?.message, 'defaults');

class RequestSubclass extends LogRequest<string, number[]> {
  label() {
    return this.message;
  }
}
const subclassRequest = new RequestSubclass({ message: 'subclass', params: [1] });

equal(subclassRequest.label(), 'subclass');

// CommonJS source-subpath identities, also from a native ESM consumer via createRequire.
import LoggerEntry = require('go-logs/src/Logger');
import LevelEntry = require('go-logs/src/LogLevel');
import RequestEntry = require('go-logs/src/LogRequest');
import ConsoleEntry = require('go-logs/src/consoleHandler');
import HandlerEntry = require('go-logs/src/createHandler');
import MemoryEntry = require('go-logs/src/createMemoryHandler');
equal(LoggerEntry, Logger);
equal(LevelEntry, LogLevel);
equal(RequestEntry, LogRequest);
equal(ConsoleEntry, consoleHandler);
equal(HandlerEntry, createHandler);
equal(MemoryEntry, createMemoryHandler);
const entryMemory = MemoryEntry();
const entryRequest = new RequestEntry({ level: LevelEntry.INFO, message: 'subpath', params: [] });

entryMemory(entryRequest);
equal(entryMemory.getRecords()[0], entryRequest);

for (const severity of [300, '300', LogLevel.INFO]) {
  equal(LogLevel(severity).value, 300);
  equal(LevelEntry(severity).value, 300);
}

equal(LogLevel(LogLevel.INFO), LogLevel.INFO);

// Heterogeneous data unions compile through every constructor/factory entry point.
const unionMemory = createMemoryHandler();

for (const data of [
  { level: 'info', message: 'union', params: [1] },
  { level: 300, message: 42, params: ['parameter'] }
]) {
  const constructed = new LogRequest(data);
  const made = Logs.LogRequest(data);
  const sourceConstructed = new RequestEntry(data);
  const message: string | number | undefined = constructed.message;
  const parameters: number[] | string[] = made.params;

  unionMemory(constructed);
  equal(unionMemory.getRecords()[unionMemory.getRecords().length - 1], constructed);
  equal(message, data.message);
  equal(parameters, data.params);
  equal(sourceConstructed.message, data.message);
}

// Receiver-free wrappers can run directly; dependent callbacks retain their owner.
for (const makeHandler of [createHandler, Logs.createHandler, HandlerEntry]) {
  const saved = createMemoryHandler();
  const receive = (entry: LoggingRequest) => {
    saved(entry);
  };

  const select = (entry: LoggingRequest) => entry.level.value >= LogLevel.INFO.value;
  const format = (entry: LoggingRequest) => entry.message;
  const direct = makeHandler(receive, { filter: select, formatter: format });

  equal(direct(manual), undefined);
  equal(saved.getRecords()[0], manual);
  const method = { direct };

  method.direct(manual);
  equal(saved.getRecords()[1], manual);
  const boundReceiver = { count: 0 };
  const boundHandler = function (this: { count: number }, entry: LoggingRequest) {
    this.count += entry.params.length;
  }.bind(boundReceiver);

  makeHandler(boundHandler)(manual);
  equal(boundReceiver.count, 1);
  makeHandler(function (this: void, entry) {
    saved(entry);
  })(manual);
  makeHandler(function (this: undefined, entry) {
    equal(this, undefined);
    saved(entry);
  }).call(undefined, manual);
  const custom = makeHandler(
    function (this: { count: number; enabled: boolean }, entry) {
      this.count += entry.params.length;
    },
    {
      filter: function (this: { count: number; enabled: boolean }) {
        return this.enabled;
      },
      formatter: function (this: { count: number; enabled: boolean }, entry) {
        equal(this.enabled, true);

        return entry.message;
      }
    }
  );
  const customReceiver = { count: 0, enabled: true, receive: custom };

  customReceiver.receive(manual);
  equal(customReceiver.count, 1);
  customReceiver.enabled = false;
  custom.call(customReceiver, manual);
  equal(customReceiver.count, 1);
  const contextual = makeHandler(function (entry) {
    equal(this, logger);
    equal(entry, manual);
  });

  contextual.call(logger, manual);
}

// Frozen inputs exercise the declaration's readonly constructor contract at runtime.
const readonlyHistory = createMemoryHandler();
const readonlyFilter: LogFilter = function (request) {
  return this.isLevelEnabled(request.level);
};

const readonlyFilters = Object.freeze([readonlyFilter]);
const readonlyHandlers = Object.freeze([readonlyHistory]);
const readonlyLogger = new Logger({ filters: readonlyFilters, handlers: readonlyHandlers });

if (!readonlyLogger.info('readonly callbacks')) throw new Error('Readonly configuration dispatch');
if (readonlyHistory.getRecords()[0]?.message !== 'readonly callbacks') throw new Error('Readonly handler input');
if (readonlyFilters.length !== 1 || readonlyHandlers.length !== 1) throw new Error('Input arrays changed');
const mutableOptions: LoggerOptions = { filters: [], handlers: [] };

mutableOptions.filters!.push(readonlyFilter);
mutableOptions.handlers!.push(readonlyHistory);
if (!Logger(mutableOptions).info('mutable options')) throw new Error('Mutable options compatibility');
