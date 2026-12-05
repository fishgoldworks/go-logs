import Logs, { Logger, LogLevel, LogRequest, createHandler, createMemoryHandler } from 'go-logs';
import { createHandler as handlerEntry } from 'go-logs/createHandler';
import memoryEntry from 'go-logs/createMemoryHandler';
import fixtures from './extensions.cjs';
if (handlerEntry !== createHandler || memoryEntry !== createMemoryHandler || Logs.Logger !== Logger)
  throw new Error('entry identity');
fixtures.exercise({ Logger, LogLevel, LogRequest, createHandler, createMemoryHandler }, 'installed native ESM').then(
  (result) => console.log(JSON.stringify(result)),
  (error) => {
    console.error(error);
    process.exitCode = 1;
  }
);
