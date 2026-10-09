// Native ESM source entries expose their primary value through a default import.
import LoggerEntry from 'go-logs/src/Logger.js';
import LevelEntry from 'go-logs/src/Level.js';
import RequestEntry from 'go-logs/src/LogRequest.js';
import ConsoleEntry from 'go-logs/src/consoleHandler.js';
import HandlerEntry from 'go-logs/src/createHandler.js';
import MemoryEntry from 'go-logs/src/createMemoryHandler.js';
import Logs, { Logger, Level, LogRequest } from 'go-logs';

if (LoggerEntry !== Logger || LevelEntry !== Level || RequestEntry !== LogRequest) throw new Error('Entry identity');
if (
  ConsoleEntry !== Logs.consoleHandler ||
  HandlerEntry !== Logs.createHandler ||
  MemoryEntry !== Logs.createMemoryHandler
)
  throw new Error('Handler identity');
const mapped: LogRequest<string, number[]>[] = [{ message: 'mapped', params: [1] }].map((data) => RequestEntry(data));
if (mapped[0]?.message !== 'mapped' || mapped[0]?.params?.[0] !== 1) throw new Error('Focused mapped payload');
const { Level: FocusedLevel, info } = LoggerEntry;
const memory = MemoryEntry();
LoggerEntry.clearHandlers().clearFilters().setFormatter(null).setLevel(FocusedLevel.INFO).addHandler(memory);
if (!info('focused default')) throw new Error('Detached static dispatch');
if (memory.getRecords()[0]?.message !== 'focused default') throw new Error('Focused message');
LoggerEntry.clearHandlers();

// Focused ESM wrappers retain the same receiver-free contract.
const directDestination = HandlerEntry(memory);
const directRecord = new RequestEntry({ level: 'info', message: 'direct focused', params: [] });
directDestination(directRecord);
if (memory.getRecords()[1] !== directRecord) throw new Error('Focused direct wrapper');
