import Logs, {
  Logger,
  LogRequest,
  LogHandler,
  LoggingRequest,
  HandlerOptions,
  createHandler,
  createMemoryHandler
} from '../../index';
import HandlerEntry = require('../../src/createHandler');

const record = new LogRequest({ level: 'info', params: [] });
const logger = new Logger();
const memory = createMemoryHandler();

function ordinary(request: LoggingRequest) {
  memory(request);
}

const arrow = (request: LoggingRequest) => {
  memory(request);
};

const freeFilter = (request: LoggingRequest) => request.level.value > 0;
const freeFormatter = (request: LoggingRequest) => request.message;
const bound = function (this: Logger, request: LoggingRequest) {
  this.info(request.message);
}.bind(logger);

for (const make of [createHandler, Logs.createHandler, HandlerEntry]) {
  for (const handler of [memory, ordinary, arrow, bound]) {
    const wrapped = make(handler);
    const result: void = wrapped(record);

    wrapped.call(logger, record);
    const method = { wrapped };

    method.wrapped(record);
    logger.addHandler(wrapped);
    void result;
    // @ts-expect-error Request validation must survive removal of an unnecessary receiver.
    wrapped('not a record');
    // @ts-expect-error A controlled handler returns void, not any.
    wrapped(record).then(() => {});
  }

  make(memory, null)(record);
  make(memory, undefined)(record);
  make(memory, {})(record);
  make(memory, { level: 'warn' })(record);
  make(memory, { filter: null, formatter: undefined })(record);
  make(memory, { filter: freeFilter, formatter: freeFormatter })(record);
  make(function (this: void, request) {
    memory(request);
  })(record);
  make(function (this: unknown, request) {
    memory(request);
  })(record);

  // Inline contextual callbacks retain their existing Logger receiver.
  const contextual = make(function (request) {
    const owner: Logger = this;
    const entry: LoggingRequest = request;

    void [owner, entry];
    // @ts-expect-error Contextual this is still a Logger, not any.
    this.missingLoggerMethod();
  });

  contextual.call(logger, record);
  // @ts-expect-error A contextually logger-dependent callback still needs its owner.
  contextual(record);
  // @ts-expect-error An arbitrary object cannot satisfy a Logger receiver.
  contextual.call({}, record);
  const ownerFilter = make(memory, {
    filter: function (request) {
      return this.isLevelEnabled(request.level);
    }
  });
  const ownerFormatter = make(memory, {
    formatter: function (request) {
      return this.getName() + String(request.message);
    }
  });

  ownerFilter.call(logger, record);
  ownerFormatter.call(logger, record);
  // @ts-expect-error The filter's receiver must be preserved even for a receiver-free handler.
  ownerFilter(record);
  // @ts-expect-error The formatter's receiver must be preserved even for a receiver-free handler.
  ownerFormatter(record);

  const dependent: LogHandler = function (request) {
    this.info(request.message);
  };

  const handlerUnion = Math.random() ? dependent : memory;
  const unionWrapped = make(handlerUnion);

  // @ts-expect-error One possible callback requires a Logger.
  unionWrapped(record);
  unionWrapped.call(logger, record);
  const optionalOptions: HandlerOptions | undefined = Math.random() ? { filter: freeFilter } : undefined;
  const optionalWrapped = make(memory, optionalOptions);

  // @ts-expect-error Widened options can contain receiver-dependent callbacks.
  optionalWrapped(record);
  const unionOptions = Math.random()
    ? {
        filter: function (this: Logger) {
          return !!this.getName();
        }
      }
    : { level: 'warn' };
  const optionUnionWrapped = make(memory, unionOptions);

  // @ts-expect-error A callback in only one option branch still requires its receiver.
  optionUnionWrapped(record);
  optionUnionWrapped.call(logger, record);

  const custom = make(function (this: { count: number }, request) {
    this.count += request.params.length;
    // @ts-expect-error Explicit custom receivers must not become any.
    this.missingCounterField();
  });
  const counter = { count: 0, receive: custom };

  counter.receive(record);
  custom.call(counter, record);
  // @ts-expect-error A custom receiver-dependent wrapper cannot be detached.
  custom(record);
  // @ts-expect-error A Logger does not satisfy this custom receiver.
  logger.addHandler(custom);
  const customFilter = make(memory, {
    filter: function (this: { enabled: boolean }, request) {
      return this.enabled && request.level.value > 0;
    }
  });

  customFilter.call({ enabled: true }, record);
  // @ts-expect-error The custom filter receiver is required.
  customFilter(record);
  // @ts-expect-error The custom filter's receiver shape must remain checked.
  customFilter.call({ count: 1 }, record);
  const undefinedReceiver = make(function (this: undefined, request) {
    memory(request);
  });

  undefinedReceiver.call(undefined, record);
  // @ts-expect-error An explicitly undefined receiver cannot be replaced by a Logger.
  undefinedReceiver.call(logger, record);
  // @ts-expect-error Wrong callback request types remain invalid through every overload.
  make((request: string) => request.toUpperCase());
  // @ts-expect-error Filters must still return booleans.
  make(memory, { filter: () => 'truthy' });
}

// Exported wrappers must be nameable during declaration emission.
export const receiverFree = createHandler(memory);
export const withReceiver = createHandler(function (this: { count: number }, request) {
  this.count += request.params.length;
});

// Utility-type extraction and legacy assignments keep the original Logger contract.
const dependentHandler: LogHandler = function (request) {
  this.info(request.message);
};

const reflectedHandler: ReturnType<typeof createHandler> = dependentHandler;
const legacyFactory: (handler: LogHandler, options?: HandlerOptions | null) => LogHandler = createHandler;
const reflectedArguments: Parameters<typeof createHandler> = [dependentHandler, { level: 'warn' }];

void [reflectedHandler, legacyFactory, reflectedArguments];

declare module '../../index' {
  interface HandlerOptions {
    applicationLabel?: string;
  }
}
const augmentedOptions: HandlerOptions = { applicationLabel: 'consumer' };

createHandler(memory, augmentedOptions);
