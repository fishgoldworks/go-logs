import Logs, { Logger, LogLevel, defaultLogger, info, isLevelEnabled } from '../../index';
import DefaultEntry = require('../../src/defaultLogger');

const instance: Logger = defaultLogger;
const focusedInstance: Logger = DefaultEntry;
const namespaceInstance: Logger = Logs.defaultLogger;
const level: typeof LogLevel = Logs.LogLevel;
const same: Logger = Logger(instance);
const copy: Logger = new Logger(instance);

instance.setLevel(LogLevel.INFO);
const accepted: boolean = info('named');
const enabled: boolean = isLevelEnabled(LogLevel.INFO);

// @ts-expect-error The severity query has been renamed; there is no root alias.
void Logs.isEnabled;
// @ts-expect-error The severity query has been renamed; there is no instance alias.
void defaultLogger.isEnabled;
// @ts-expect-error OFF remains the switch; no separate boolean setter is provided.
void defaultLogger.setEnabled;
// @ts-expect-error The retired focused query entry is not exported.
import RetiredQuery = require('go-logs/isEnabled');
void RetiredQuery;

void [focusedInstance, namespaceInstance, level, same, copy, accepted, enabled];

// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.getName;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.setName;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.withContext;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.getLevel;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.setLevel;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.isLevelEnabled;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.getAllTransformers;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.addTransformer;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.removeTransformer;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.clearTransformers;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.getAllFilters;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.addFilter;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.removeFilter;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.clearFilters;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.getAllHandlers;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.addHandler;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.removeHandler;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.clearHandlers;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.getFormatter;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.setFormatter;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.log;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.logLazy;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.trace;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.debug;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.info;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.warn;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.error;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.fatal;
// @ts-expect-error Removed constructor access; use named logging or defaultLogger.
void Logger.getDefault;

// @ts-expect-error Removed constructor alias; import LogLevel directly.
void Logger.Level;
// @ts-expect-error The constructor exposes no replacement static alias.
void Logger.LogLevel;
// @ts-expect-error Removed root export; use LogLevel.
void Logs.Level;
// @ts-expect-error Removed instance type; use LogLevel.
type RetiredLevel = import('../../index').Level;
// @ts-expect-error Removed input type; use LogLevelInput.
type RetiredLevelInput = import('../../index').LevelInput;
// @ts-expect-error Removed constructor type; use LogLevelConstructor.
type RetiredLevelConstructor = import('../../index').LevelConstructor;
// @ts-expect-error Removed focused entry; use go-logs/LogLevel.
import RetiredFocusedLevel = require('go-logs/Level');
// @ts-expect-error Removed source entry; use src/LogLevel.
import RetiredSourceLevel = require('../../src/Level');
void (undefined as unknown as RetiredLevel);
void (undefined as unknown as RetiredLevelInput);
void (undefined as unknown as RetiredLevelConstructor);
void RetiredFocusedLevel;
void RetiredSourceLevel;

// @ts-expect-error The exported instance is not callable.
defaultLogger();
// @ts-expect-error The public accessor has been removed.
void Logs.getDefaultLogger;
// @ts-expect-error The retired source accessor is not a public module.
import RetiredAccessor = require('../../src/getDefaultLogger');
// @ts-expect-error The retired focused accessor has been removed.
import RetiredFocusedAccessor = require('go-logs/getDefaultLogger');
void RetiredAccessor;
void RetiredFocusedAccessor;
