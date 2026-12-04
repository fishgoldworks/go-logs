import {
  defaultLogger,
  Logger,
  LogLevel,
  LogRequest,
  LoggingRequest,
  info,
  log,
  isLevelEnabled,
  trace,
  debug,
  warn,
  error,
  fatal
} from '../../index';
import LoggerSubpath = require('../../src/Logger');
import LevelSubpath = require('../../src/LogLevel');
import RequestSubpath = require('../../src/LogRequest');

const custom: LogLevel = LogLevel(350, 'notice');
const another: LogLevel = new LogLevel('350', 'notice');
const preserved: LogLevel = LogLevel(custom);
const builtIn: LogLevel | undefined = LogLevel.get('info');
const neighbor: LogLevel | undefined = LogLevel.above(custom);

LogLevel.below(another);
const value: number = custom.valueOf();
const values: readonly LogLevel[] = LogLevel.values;
const logger: Logger = new Logger({
  level: custom,
  filters: [(req) => req.message !== undefined],
  formatter(req) {
    return `${this.getName()}:${req.level.name}:${String(req.message)}`;
  },
  handlers: [
    function (req) {
      const owner: Logger = this;
      const time: number = req.timestamp;
      const params: unknown[] = req.params;

      void [owner, time, params];
    }
  ]
});
const same: Logger = Logger(logger);
const copy: Logger = new Logger(logger);

logger
  .setName(1)
  .setLevel(LogLevel.WARN)
  .addFilter((req) => !!req.message)
  .clearFilters();
logger
  .addHandler(() => {})
  .removeHandler(null)
  .clearHandlers()
  .setFormatter(null);
const requests: LoggingRequest[] = [];

logger.addHandler((req) => {
  requests.push(req);
});
const enabled: boolean = logger.isLevelEnabled('info');
const delivered: boolean = logger.log('info', { id: 1 }, 'parameter');

for (const fn of [info, trace, debug, warn, error, fatal]) {
  const result: boolean = fn('hello', 1);

  void result;
}

log(LogLevel.INFO, 'hello');
isLevelEnabled('debug');
const result: Logger = defaultLogger.setName('default').setLevel('info');
const changedDefault: Logger = defaultLogger.addHandler(() => {});

defaultLogger.removeHandler(null);
defaultLogger.clearHandlers();
defaultLogger.setFormatter((req) => req.message);
defaultLogger.getAllHandlers();
defaultLogger.getAllFilters();
defaultLogger.getFormatter();
defaultLogger.getName();
defaultLogger.getLevel();
const req = new LogRequest({ message: 'text', params: [1], level: 'warn', timestamp: new Date() });
const text: string | undefined = req.message;
const numericParams: number[] | undefined = req.params;
const unknownRequest = LogRequest();
const copiedRequest = new LogRequest(req);
const originalRequest = LogRequest(req);

new LoggerSubpath().info('subpath');
LevelSubpath(350);
new RequestSubpath();
void [
  preserved,
  builtIn,
  neighbor,
  value,
  values,
  same,
  copy,
  enabled,
  delivered,
  result,
  defaultLogger,
  changedDefault,
  text,
  numericParams,
  unknownRequest,
  copiedRequest,
  originalRequest
];
// @ts-expect-error Invalid threshold type.
new Logger({ level: false });
// @ts-expect-error Callbacks must be functions.
logger.addHandler('console');
// @ts-expect-error Filters receive a request, not positional arguments.
logger.addFilter((level: LogLevel, message: string) => message.length > 0);
// @ts-expect-error Async predicates are not synchronous boolean predicates.
logger.addFilter(async () => false);
// @ts-expect-error Directly constructed requests can omit level.
const requiredLevel: LogLevel = new LogRequest().level;

// @ts-expect-error Request fields are readonly.
req.message = 'changed';
// @ts-expect-error LogLevel values are readonly.
custom.value = 0;
// @ts-expect-error Built-in enumeration is readonly.
LogLevel.values.push(custom);
// @ts-expect-error Constructor requires a number or numeric string, not a level copy.
new LogLevel(custom);
// @ts-expect-error Formatter gets a request, not a string.
logger.setFormatter((message: string) => message.toUpperCase());
