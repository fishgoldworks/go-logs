import {
  defaultLogger,
  Logger,
  LogLevel,
  LogRequest,
  LogRequestData,
  LoggerOptions,
  HandlerOptions,
  MemoryHandlerOptions,
  LazyLogEntry,
  createHandler,
  createMemoryHandler
} from '../../index';

// omission and an explicit undefined have the same runtime defaults.
const requestData: LogRequestData<string, number[]> = {
  message: undefined,
  level: undefined,
  params: undefined,
  timestamp: undefined,
  loggerName: undefined,
  context: undefined
};

new LogRequest(requestData);
const partial = new LogRequest<string, number[]>({ message: 'partial' });
const copied = new LogRequest(partial);
const reused = LogRequest(partial);
const options: LoggerOptions = {
  name: undefined,
  context: undefined,
  level: undefined,
  filters: undefined,
  handlers: undefined,
  formatter: undefined
};
const logger = new Logger(options);

Logger(options);
const handlerOptions: HandlerOptions = { level: undefined, filter: undefined, formatter: undefined };
const memoryOptions: MemoryHandlerOptions = { capacity: undefined };

logger.addHandler(createHandler(createMemoryHandler(memoryOptions), handlerOptions));
const entry: LazyLogEntry = { message: 'entry', params: undefined };

logger.logLazy('info', () => entry);
const numeric: number[] | undefined = copied.params;
const string: string | undefined = reused.message;

void [numeric, string];

// Null has separate semantics and is not silently widened everywhere.
new LogRequest({ message: null, params: null, level: null, timestamp: null, context: null });
new Logger({ filters: null, handlers: null, formatter: null, context: null });
createHandler(() => {}, { filter: null, formatter: null });
// @ts-expect-error Null is not a valid configured severity.
new Logger({ level: null });
// @ts-expect-error A supplied lazy parameter value must be an array or undefined.
const invalidEntry: LazyLogEntry = { message: 'entry', params: null };

// @ts-expect-error Null is not a numeric capacity/default request.
createMemoryHandler({ capacity: null });
// @ts-expect-error Non-array callback collections remain invalid.
new Logger({ handlers: false });
// @ts-expect-error Timestamp booleans are not accepted.
new LogRequest({ timestamp: false });
new Logger({ level: LogLevel.INFO });

// A defaulted option is not the same contract as the required setter argument.
// @ts-expect-error setLevel still requires a valid severity, not undefined.
logger.setLevel(undefined);
// @ts-expect-error The default instance setter uses the same required argument.
defaultLogger.setLevel(undefined);
