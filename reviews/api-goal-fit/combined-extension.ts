import LoggerEntry from 'go-logs/Logger';
import memoryEntry from 'go-logs/createMemoryHandler';
import { Logger, LogLevel, LogLevelInput, LoggingRequest, LogHandler, createHandler } from 'go-logs';

interface ApplicationEvent {
  action: string;
  order: { id: string; state: string; cardNumber?: string };
  token?: string;
}
interface RequestContext {
  requestId: string;
  sessionToken?: string;
}
interface ApplicationLogger {
  log(level: LogLevelInput, event: ApplicationEvent): boolean;
  info(event: ApplicationEvent): boolean;
  error(event: ApplicationEvent): boolean;
  logLazy(level: LogLevelInput, factory: () => ApplicationEvent): boolean;
  withContext(context: RequestContext): ApplicationLogger;
  setLevel(level: LogLevelInput): ApplicationLogger;
}

function expect(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) throw new Error(label);
}

function project(event: ApplicationEvent) {
  return { message: event.action, params: [{ id: event.order.id, state: event.order.state }] };
}

function applicationLogger(core: Logger): ApplicationLogger {
  function log(level: LogLevelInput, event: ApplicationEvent): boolean {
    const safe = project(event);

    return core.log(level, safe.message, ...safe.params);
  }

  const application: ApplicationLogger = {
    log,
    info(event) {
      return log(LogLevel.INFO, event);
    },
    error(event) {
      return log(LogLevel.ERROR, event);
    },
    logLazy(level, factory) {
      if (typeof factory !== 'function') throw new TypeError('Event factory must be a function');

      return core.logLazy(level, () => project(factory()));
    },
    withContext(context) {
      return applicationLogger(core.withContext({ requestId: context.requestId }));
    },
    setLevel(level) {
      core.setLevel(level);

      return application;
    }
  };

  return application;
}

function isolate<Receiver>(
  handler: LogHandler<Receiver>,
  report: (error: unknown, request: LoggingRequest) => void
): LogHandler<Receiver> {
  return function (this: Receiver, request: LoggingRequest): void {
    try {
      return handler.call(this, request);
    } catch (error) {
      report(error, request);
    }
  };
}

const history = memoryEntry({ capacity: 20 });
const written: string[] = [];
const failures: { error: unknown; request: LoggingRequest }[] = [];
const unavailable = new Error('Destination unavailable');
const flaky: LogHandler = function (request) {
  expect(this.getName(), 'checkout', 'destination receiver');
  expect(request.level, LogLevel.ERROR, 'destination admission');
  throw unavailable;
};

function output(request: LoggingRequest): void {
  written.push(
    JSON.stringify({
      severity: request.level.value,
      at: request.timestamp,
      name: request.loggerName,
      requestId: request.context?.requestId,
      event: request.message,
      values: request.params
    })
  );
}

function outputFilter(request: LoggingRequest): boolean {
  return request.context?.requestId !== 'silent';
}

function outputFormatter(request: LoggingRequest): string {
  return 'display:' + String(request.message);
}

const structured = createHandler(output, {
  filter: outputFilter,
  formatter: outputFormatter
});
const base = new LoggerEntry({
  name: 'checkout',
  level: LogLevel.INFO,
  handlers: [
    history,
    isolate(createHandler(flaky, { level: LogLevel.ERROR }), (error, request) => failures.push({ error, request })),
    structured
  ]
});
const app = applicationLogger(base);
const a = app.withContext({ requestId: 'REQ-A', sessionToken: 'PRIVATE-SESSION-A' });
const b = app.withContext({ requestId: 'REQ-B', sessionToken: 'PRIVATE-SESSION-B' });

app.setLevel(LogLevel.ERROR);
let factories = 0;
const event: ApplicationEvent = {
  action: 'checkout_started',
  order: { id: 'ORD-42', state: 'pending', cardNumber: 'PRIVATE-CARD' },
  token: 'PRIVATE-TOKEN'
};

function build(): ApplicationEvent {
  factories++;

  return event;
}

const disabled: boolean = app.logLazy(LogLevel.INFO, build);

expect(disabled, false, 'disabled lazy dispatch');
expect(factories, 0, 'disabled factory skipped');
expect(a.info(event), true, 'scoped info retains independent threshold');
expect(a.log(LogLevel.WARN, event), true, 'generic log');
expect(a.logLazy(LogLevel.INFO, build), true, 'scoped lazy dispatch');
expect(factories, 1, 'one accepted lazy factory');
expect(history.getRecords().length, 3, 'three events before mutation');
event.order.state = 'completed';
expect(
  JSON.stringify(history.getRecords()[0]?.params[0]),
  '{"id":"ORD-42","state":"pending"}',
  'projected history snapshot'
);
expect(written[0]?.includes('"state":"pending"'), true, 'projected destination snapshot');
expect(event.order.cardNumber, 'PRIVATE-CARD', 'application input remains intact');

a.setLevel(LogLevel.ERROR);
expect(a.info(event), false, 'scope admission changed');
expect(a.logLazy(LogLevel.INFO, build), false, 'scope lazy admission changed');
expect(factories, 1, 'rejected factory remains skipped');
expect(b.info(event), true, 'other scope threshold independent');
expect(a.error(event), true, 'isolated error still completes dispatch');
expect(failures.length, 1, 'one isolated failure');
expect(failures[0]?.error, unavailable, 'original failure preserved');
expect(failures[0]?.request, history.getRecords()[4], 'same original event reported');
expect(written.length, 5, 'later destination still runs');
expect(history.getRecords()[3]?.context?.requestId, 'REQ-B', 'other scope metadata');
expect(history.getRecords()[4]?.context?.requestId, 'REQ-A', 'error scope metadata');

const silent = b.withContext({ requestId: 'silent', sessionToken: 'PRIVATE-SESSION-C' });

expect(silent.info(event), true, 'local rejection is not dispatch rejection');
expect(history.getRecords().length, 6, 'history still receives locally rejected output');
expect(written.length, 5, 'local filter excludes one output');
expect(JSON.stringify(history.getRecords()).includes('PRIVATE'), false, 'history contains no private fields');
expect(
  written.some((value) => value.includes('PRIVATE')),
  false,
  'output contains no private fields'
);
expect(
  written.every((value) => value.includes('display:checkout_started')),
  true,
  'destination formatting'
);
expect(failures[0]?.request.context?.requestId, 'REQ-A', 'failure report has safe context');
expect(JSON.stringify(failures).includes('PRIVATE'), false, 'failure report contains no private fields');
expect(base.getLevel(), LogLevel.ERROR, 'base configuration retained');

if (false) {
  // @ts-expect-error Application factories must return a synchronous domain event.
  a.logLazy(LogLevel.INFO, async () => event);
  // @ts-expect-error Domain state is a string, not arbitrary data.
  a.info({ action: 'invalid', order: { id: 'ORD-42', state: 42 } });
}
