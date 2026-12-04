import { Logger, LogLevel, info, LogRequest } from '../../index.js';
const logger: Logger = new Logger({ level: LogLevel.INFO });

logger.info('ESM');
info('default');
const request = new LogRequest({ message: 'message' });

void request;

import { logLazy, consoleHandler, createHandler, createMemoryHandler } from '../../index.js';
const memory = createMemoryHandler({ capacity: 3 });

logger.addHandler(createHandler(consoleHandler, { level: 'warn' })).addHandler(memory);
logger.withContext({ id: 'ESM' }).logLazy('info', () => ({ message: 'context' }));
logLazy('info', () => ({ message: 'facade' }));
memory.clear();

// native ESM default imports from every public CommonJS source entry.
import LoggerEntry from '../../src/Logger.js';
import defaultLogger from '../../src/defaultLogger.js';
import LogLevelEntry from '../../src/LogLevel.js';
import RequestEntry from '../../src/LogRequest.js';
import ConsoleEntry from '../../src/consoleHandler.js';
import HandlerEntry from '../../src/createHandler.js';
import MemoryEntry from '../../src/createMemoryHandler.js';
const focusedInfo = info;

defaultLogger.setLevel(LogLevelEntry.INFO);
focusedInfo('focused named');
const mappedNative: LogRequest<string, number[]>[] = [{ message: 'native', params: [1] }].map((data) =>
  RequestEntry(data)
);

// @ts-expect-error Focused native ESM imports retain their payload element types.
mappedNative[0]?.params?.push('wrong');
const nativeMemory = MemoryEntry();
const nativeRequest = new RequestEntry({ level: LogLevelEntry.INFO, message: 'native', params: [] });

nativeMemory(nativeRequest);
new LoggerEntry({ handlers: [ConsoleEntry, HandlerEntry(nativeMemory)] });
