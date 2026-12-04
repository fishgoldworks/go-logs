import {
  Logger,
  LogLevel,
  LogTransformer,
  LogOutputFormatter,
  OutputHandlerOptions,
  LoggingRequest,
  createOutputHandler,
  createMemoryHandler
} from 'go-logs';
import focusedOutput from 'go-logs/createOutputHandler';

function wrap<Output>(formatter: LogOutputFormatter<Output>, options: OutputHandlerOptions<Output>) {
  return createOutputHandler(formatter, options);
}

const project: LogTransformer = (record) => ({
  message: 'event',
  level: record.level,
  timestamp: record.timestamp,
  params: [{ safe: true }],
  loggerName: 'public',
  context: { requestId: 'R1' }
});
const outputs: string[] = [];
const history = createMemoryHandler();
const output = wrap((record) => String(record.message), {
  transformers: [(record) => ({ ...record, context: null })],
  consume(text, record) {
    const request: LoggingRequest = record;

    outputs.push(text.toUpperCase());
    if (request.context !== undefined) throw new Error('local context was not removed');
    this.getName();
  }
});
const logger = new Logger({ transformers: [project], handlers: [history, output] }).withContext({ private: true });

if (!logger.logLazy(LogLevel.INFO, () => ({ message: 'private', params: ['private'] })))
  throw new Error('dispatch failed');
if (outputs[0] !== 'EVENT' || history.getRecords()[0]!.context!.requestId !== 'R1')
  throw new Error('projection/isolation failed');
if (focusedOutput !== createOutputHandler) throw new Error('focused identity failed');
const timestamp: number = history.getRecords()[0]!.timestamp;

if (!Number.isFinite(timestamp)) throw new Error('timestamp failed');

// Compiler-accepted async consumer signatures still reject at the runtime boundary.
const unsupported = new Logger({
  handlers: [
    focusedOutput((record) => String(record.message), {
      consume: async () => {
        throw new Error('observed async consumer');
      }
    })
  ]
});
let rejected = false;

try {
  unsupported.info('x');
} catch (error) {
  rejected = error instanceof TypeError;
}

if (!rejected) throw new Error('async consumer was accepted');
