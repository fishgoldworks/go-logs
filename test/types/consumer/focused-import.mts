// Native ESM source entries expose their primary value through a default import.
import LoggerEntry from 'go-logs/src/Logger.js';
import LogLevelEntry from 'go-logs/src/LogLevel.js';
import RequestEntry from 'go-logs/src/LogRequest.js';
import ConsoleEntry from 'go-logs/src/consoleHandler.js';
import HandlerEntry from 'go-logs/src/createHandler.js';
import MemoryEntry from 'go-logs/src/createMemoryHandler.js';
import Logs, { Logger, LogLevel, LogRequest, info } from 'go-logs';
import defaultLogger from 'go-logs/src/defaultLogger.js';

if (LoggerEntry !== Logger || LogLevelEntry !== LogLevel || RequestEntry !== LogRequest)
  throw new Error('Entry identity');
if (
  ConsoleEntry !== Logs.consoleHandler ||
  HandlerEntry !== Logs.createHandler ||
  MemoryEntry !== Logs.createMemoryHandler
)
  throw new Error('Handler identity');
const mapped: LogRequest<string, number[]>[] = [{ message: 'mapped', params: [1] }].map((data) => RequestEntry(data));

if (mapped[0]?.message !== 'mapped' || mapped[0]?.params?.[0] !== 1) throw new Error('Focused mapped payload');
const memory = MemoryEntry();

defaultLogger.clearHandlers().clearFilters().setFormatter(null).setLevel(LogLevelEntry.INFO).addHandler(memory);
if (!info('focused default')) throw new Error('Detached named dispatch');
if (memory.getRecords()[0]?.message !== 'focused default') throw new Error('Focused message');
defaultLogger.clearHandlers();

// Focused ESM wrappers retain the same receiver-free contract.
const directDestination = HandlerEntry(memory);
const directRecord = new RequestEntry({ level: 'info', message: 'direct focused', params: [] });

directDestination(directRecord);
if (memory.getRecords()[1] !== directRecord) throw new Error('Focused direct wrapper');
