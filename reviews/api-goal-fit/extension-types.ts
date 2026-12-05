import LoggerEntry from 'go-logs/Logger';
import memoryEntry from 'go-logs/createMemoryHandler';
import {
  Logger,
  LogLevel,
  LogRequest,
  LoggingRequest,
  LogHandler,
  LogFormatter,
  createHandler,
  createMemoryHandler
} from 'go-logs';

function check(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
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

const failures: unknown[] = [];
const memory = memoryEntry({ capacity: 3 });
const handler: LogHandler = function (request) {
  const severity: number = request.level.value;
  const milliseconds: number = request.timestamp;
  const params: unknown[] = request.params;
  const name: string | null = this.getName();
  const id: unknown = request.context?.requestId;

  check(severity === 400 && milliseconds > 0 && name === 'typed', 'callback envelope or receiver');
  check(typeof id === 'string' && params.length === 1, 'context or parameters');
  memory(request);
};

const protectedHandler = isolate(handler, function (error) {
  failures.push(error);
});
const routed = createHandler(protectedHandler, {
  level: LogLevel.WARN,
  filter(request) {
    return this.isEnabled(request.level);
  },
  formatter(request) {
    const name: string | null = this.getName();

    return { owner: name, message: request.message };
  }
});
const logger = new LoggerEntry({ name: 'typed', context: { requestId: 'H-1' }, handlers: [routed] });
const accepted: boolean = logger.warn('ready', { orderId: 'ORD-42' });

check(accepted && failures.length === 0, 'typed dispatch');
check(memory.getRecords().length === 1, 'typed wrapper composition');

const request = new LogRequest({
  level: LogLevel.WARN,
  message: 'direct',
  params: [1],
  timestamp: 123,
  context: { requestId: 'H-direct' }
});
const result: void = routed.call(logger, request);

void result;
const receiverFree: LogHandler<void> = function (record) {
  check(record.level.value > 0, 'free callback');
};

const plainFormatter: LogFormatter<void> = function (record) {
  return String(record.message);
};

const free = createHandler(
  isolate(receiverFree, function (error) {
    failures.push(error);
  }),
  { formatter: plainFormatter }
);
const freeResult: void = free(request);

void freeResult;
const ordinary = new Logger({ handlers: [createMemoryHandler()] });
const lazy: boolean = ordinary.logLazy(LogLevel.INFO, function () {
  check(this === ordinary, 'lazy receiver');

  return { message: 'lazy', params: [42] };
});

check(lazy, 'lazy typed return');

function applicationEvent(event: { action: string; order: { id: string; token: string } }): {
  action: string;
  order: { id: string };
} {
  return { action: event.action, order: { id: event.order.id } };
}

const projected = applicationEvent({ action: 'checkout', order: { id: 'ORD-42', token: 'SECRET' } });

ordinary.info(projected.action, projected.order);

if (false) {
  // @ts-expect-error A receiver-dependent wrapper cannot be called as receiver-free.
  routed(request);
  // @ts-expect-error Inferred payload types do not gain arbitrary properties.
  request.message.nonexistent();
  // @ts-expect-error Logger filters require a boolean result.
  ordinary.addFilter(function () {
    return 'yes';
  });
  // @ts-expect-error The contextual receiver is the logger, not a custom sink.
  ordinary.addHandler(function (this: { flush(): void }, record: LoggingRequest) {
    void record;
  });
}

check(failures.length === 0, 'no swallowed assertion errors');
