import {
  Logger,
  Level,
  LogRequest,
  LoggingRequest,
  info,
  log,
  isEnabled,
  trace,
  debug,
  warn,
  error,
  fatal
} from '../../index';
import LoggerSubpath = require('../../src/Logger');
import LevelSubpath = require('../../src/Level');
import RequestSubpath = require('../../src/LogRequest');

const custom: Level = Level(350, 'notice');
const another: Level = new Level('350', 'notice');
const preserved: Level = Level(custom);
const builtIn: Level | undefined = Level.get('info');
const neighbor: Level | undefined = Level.above(custom);
Level.below(another);
const value: number = custom.valueOf();
const values: readonly Level[] = Level.values;
const logger: Logger = new Logger({
  level: custom,
  filters: [(req) => req.message !== undefined],
  formatter(req) {
    return `${this.getName()}:${req.level.name}:${String(req.message)}`;
  },
  handlers: [
    function (req) {
      const owner: Logger = this;
      const time: number = req.timeStamp;
      const params: unknown[] = req.params;
      void [owner, time, params];
    }
  ]
});
const same: Logger = Logger(logger);
const copy: Logger = new Logger(logger);
logger
  .setName(1)
  .setLevel(Level.WARN)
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
const enabled: boolean = logger.isEnabled('info');
const delivered: boolean = logger.log('info', { id: 1 }, 'parameter');
for (const fn of [info, trace, debug, warn, error, fatal]) {
  const result: boolean = fn('hello', 1);
  void result;
}
log(Level.INFO, 'hello');
isEnabled('debug');
const result: Logger = Logger.setName('default').setLevel('info');
const defaultLogger: Logger = Logger.getDefault();
const changedDefault: Logger = Logger.addHandler(() => {});
Logger.removeHandler(null);
Logger.clearHandlers();
Logger.setFormatter((req) => req.message);
Logger.getAllHandlers();
Logger.getAllFilters();
Logger.getFormatter();
Logger.getName();
Logger.getLevel();
const req = new LogRequest({ message: 'text', params: [1], level: 'warn', timeStamp: new Date() });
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
logger.addFilter((level: Level, message: string) => message.length > 0);
// @ts-expect-error Async predicates are not synchronous boolean predicates.
logger.addFilter(async () => false);
// @ts-expect-error Directly constructed requests can omit level.
const requiredLevel: Level = new LogRequest().level;
// @ts-expect-error Request fields are readonly.
req.message = 'changed';
// @ts-expect-error Level values are readonly.
custom.value = 0;
// @ts-expect-error Built-in enumeration is readonly.
Level.values.push(custom);
// @ts-expect-error Constructor requires a number or numeric string, not a level copy.
new Level(custom);
// @ts-expect-error Formatter gets a request, not a string.
logger.setFormatter((message: string) => message.toUpperCase());
