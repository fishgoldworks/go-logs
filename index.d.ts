export as namespace goLogs;

/** The immutable value and optional display name of a severity. */
export interface LogLevel {
  /**
   * Readonly finite number for the severity. Built-in values appear below.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelvalue
   */
  readonly value: number;

  /**
   * Readonly optional string, null, or undefined display name.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelname
   */
  readonly name: string | null | undefined;

  /**
   * Returns the finite numeric severity of the level.
   * Numeric coercion uses the same value.
   *
   * @returns The number stored in the level's `value` field.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelvalueof
   */
  valueOf(): number;
}
export type LogLevelInput = LogLevel | number | string;
export interface LogLevelConstructor {
  /**
   * Creates a severity value with a finite numeric level and an optional name.
   * Construction requires a finite number or decimal numeric string; an existing level is not a valid copy input.
   * Use `LogLevel.get()` to resolve built-in names; this constructor accepts numbers and decimal numeric strings.
   *
   * @param value A finite number or decimal numeric string; built-in names and existing levels are not accepted.
   * @param [name] Optional display name.
   * @returns A new level storing the finite numeric severity and optional name.
   * @throws {TypeError} The numeric value is not finite or decimal, or the optional name is not a string or nullish.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelvalue-name
   */
  new (value: number | string, name?: string | null): LogLevel;

  /**
   * Creates a severity value with a finite numeric level and an optional name.
   * A factory call with an existing `LogLevel` reuses it. `new LogLevel(existingLevel)` is not supported.
   * Use `LogLevel.get()` to resolve built-in names; this constructor accepts numbers and decimal numeric strings.
   *
   * @param value Numeric severity; an existing `LogLevel` is accepted only by the factory form. Built-in names are resolved by `LogLevel.get`, not this constructor.
   * @param [name] Optional display name.
   * @returns The supplied `LogLevel` unchanged, or a new level with read-only `value` and `name` fields.
   * @throws {TypeError} The numeric value is not finite or decimal, or the optional name is not a string or nullish.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelvalue-name
   */
  (value: number | string, name?: string | null): LogLevel;

  /**
   * Creates a severity value with a finite numeric level and an optional name.
   * Accepts a union of numeric inputs and existing instances. An instance is reused; a numeric input constructs a level.
   *
   * @param value A finite number, decimal numeric string, or existing level to reuse.
   * @param [name] Optional display name when constructing a numeric level; ignored for an existing level.
   * @returns The supplied level unchanged, or a new level for a numeric input.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelvalue-name
   */
  (value: LogLevel | number | string, name?: string | null): LogLevel;

  /**
   * Built-in LogLevel with protected instance fields, numeric value `0` and name `"off"`. OFF disables dispatch.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#leveloff
   */
  readonly OFF: LogLevel;

  /**
   * Built-in LogLevel with protected instance fields, numeric value `1` and name `"all"`.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelall
   */
  readonly ALL: LogLevel;

  /**
   * Built-in LogLevel with protected instance fields, numeric value `100` and name `"trace"`.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#leveltrace
   */
  readonly TRACE: LogLevel;

  /**
   * Built-in LogLevel with protected instance fields, numeric value `200` and name `"debug"`.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#leveldebug
   */
  readonly DEBUG: LogLevel;

  /**
   * Built-in LogLevel with protected instance fields, numeric value `300` and name `"info"`.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelinfo
   */
  readonly INFO: LogLevel;

  /**
   * Built-in LogLevel with protected instance fields, numeric value `400` and name `"warn"`.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelwarn
   */
  readonly WARN: LogLevel;

  /**
   * Built-in LogLevel with protected instance fields, numeric value `500` and name `"error"`.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelerror
   */
  readonly ERROR: LogLevel;

  /**
   * Built-in LogLevel with protected instance fields, numeric value `600` and name `"fatal"`.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelfatal
   */
  readonly FATAL: LogLevel;

  /**
   * Readonly, frozen LogLevel[] ordered from OFF to FATAL. This is not a registry for custom levels.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelvalues
   */
  readonly values: readonly LogLevel[];

  /**
   * Returns the built-in level matching a name, numeric value or built-in instance.
   * Names must match exactly in lowercase. Decimal numeric strings are accepted; custom level instances do not match by identity.
   *
   * @param input LogLevel, built-in name, finite number, or decimal numeric string.
   * @returns The matching built-in level, or `undefined` when no built-in matches.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelgetinput
   */
  get(input: unknown): LogLevel | undefined;

  /**
   * Returns the closest built-in level strictly above the supplied severity.
   * Accepts built-in names and instances, custom level instances, finite numbers and decimal numeric strings.
   *
   * @param input LogLevel, built-in name, finite number, or decimal numeric string.
   * @returns The next higher built-in level, or `undefined` for unrecognised input or the upper boundary.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelaboveinput
   */
  above(input: unknown): LogLevel | undefined;

  /**
   * Returns the closest built-in level strictly below the supplied severity.
   * Accepts built-in names and instances, custom level instances, finite numbers and decimal numeric strings.
   *
   * @param input LogLevel, built-in name, finite number, or decimal numeric string.
   * @returns The next lower built-in level, or `undefined` for unrecognised input or the lower boundary.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelbelowinput
   */
  below(input: unknown): LogLevel | undefined;
}

/**
 * Creates a severity value with a finite numeric level and an optional name.
 * A factory call with an existing `LogLevel` reuses it. `new LogLevel(existingLevel)` is not supported.
 * Use `LogLevel.get()` to resolve built-in names; this constructor accepts numbers and decimal numeric strings.
 *
 * @param value Numeric severity; an existing `LogLevel` is accepted only by the factory form. Built-in names are resolved by `LogLevel.get`, not this constructor.
 * @param [name] Optional display name.
 * @returns The supplied `LogLevel` unchanged, or a new level with read-only `value` and `name` fields.
 * @throws {TypeError} The numeric value is not finite or decimal, or the optional name is not a string or nullish.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelvalue-name
 */
export const LogLevel: LogLevelConstructor;

/** Shallow readonly own metadata; nested application objects remain shared. */
export type LogContext = Readonly<Record<string | symbol, unknown>>;

export interface LogRequestData<Message = unknown, Params = unknown> {
  /**
   * Preserved by reference.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#logrequestdata
   */
  message?: Message | undefined;

  /**
   * Resolved when supplied; explicit null remains null.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#logrequestdata
   */
  level?: LogLevelInput | null | undefined;

  /**
   * Direct construction preserves the original value.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#logrequestdata
   */
  params?: Params | undefined;

  /**
   * Milliseconds since epoch; defaults to `Date.now()`, while `null` stays `null`.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#logrequestdata
   */
  timestamp?: number | Date | string | null | undefined;

  /**
   * String-converted unless nullish.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#logrequestdata
   */
  loggerName?: unknown;

  /**
   * Copied and shallow-frozen.
   * Nested values remain shared; only the copied context container is frozen.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#logrequestdata
   */
  context?: object | null | undefined;
}

/** Readonly fields do not imply deeply immutable application payloads. */
export interface LogRequest<Message = unknown, Params = unknown> {
  /**
   * Readonly, enumerable own message value; `undefined` when omitted from constructor input. Object values remain mutable.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#requestmessage
   */
  readonly message: Message | undefined;

  /**
   * Readonly, enumerable own LogLevel, null, or undefined; logger-created records always hold a LogLevel.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#requestlevel
   */
  readonly level: LogLevel | null | undefined;

  /**
   * Readonly, enumerable own parameter value; logger-created records always hold an array. The array contents remain mutable.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#requestparams
   */
  readonly params: Params | undefined;

  /**
   * Readonly, enumerable own epoch-millisecond number or null; logger-created records always use a number.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#requesttimestamp
   */
  readonly timestamp: number | null;

  /**
   * Optional readonly, enumerable own string captured at event creation.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#requestloggername
   */
  readonly loggerName?: string;

  /**
   * Optional readonly, enumerable own shallow-frozen object; nested values remain shared.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#requestcontext
   */
  readonly context?: LogContext;
}
// Keep one construct signature so existing `class ... extends LogRequest` consumers
// remain supported. Only complete inferred inputs gain the stronger envelope fields.
// Explicit or widened generic inputs retain conservative field types.
// Infer payloads from each input branch instead of choosing one union member.
// The original generic defaults remain available for explicit type arguments.
type LogRequestPayload<Data, Key extends 'message' | 'params', Fallback> = [NonNullable<Data>] extends [never]
  ? Fallback
  : Data extends null | undefined
    ? undefined
    : Key extends keyof Data
      ? Data[Key]
      : undefined;
type CompleteLogRequestData<Message, Params> = LogRequestData<Message, Params> & {
  level: LogLevelInput;
  params: Params & unknown[];
  timestamp?: number | Date | string | undefined;
};
export interface ConstructedLogRequest<Message, Params, Data> extends LogRequest<Message, Params> {
  readonly level: Data extends CompleteLogRequestData<Message, Params> ? LogLevel : LogLevel | null | undefined;
  readonly params: Data extends CompleteLogRequestData<Message, Params> ? Params : Params | undefined;
  readonly timestamp: Data extends CompleteLogRequestData<Message, Params> ? number : number | null;
}
// Materialize fields structurally without changing consumer-merged modifiers.
type LogRequestFields<Request> = { [Key in keyof Request]: Request[Key] };

// Only instances created through the library carry identity through a factory
// call. Private members also keep structural copies and spreads unbranded.
declare class LogInstance<Kind> {
  private readonly instanceKind: Kind;
}
export interface LogRequestInstance<Message, Params, Data>
  extends ConstructedLogRequest<Message, Params, Data>, LogInstance<'request'> {}

export type LogRequestIdentity<Args extends [data?: unknown]> =
  Args[0] extends LogInstance<'request'> ? Args[0] : unknown;

export interface LogRequestConstructor {
  /**
   * Creates a log record with read-only fields while retaining payload references.
   * Construction always creates a fresh record; copying retains payload references.
   * Direct construction allows omitted fields and arbitrary `params`; logger-created records have a `LogLevel`, parameter array and numeric timestamp.
   *
   * @param [data] Optional message, level, params, timestamp, loggerName, and context.
   * @param [data.message] Preserved by reference.
   * @param [data.level] Resolved when supplied; explicit null remains null.
   * @param [data.params] Direct construction preserves the original value.
   * @param [data.timestamp] Milliseconds since epoch; defaults to `Date.now()`, while `null` stays `null`.
   * @param [data.loggerName] String-converted unless nullish.
   * @param [data.context] Copied and shallow-frozen.
   * @returns A new shallow record retaining payload references.
   * @throws {TypeError} The data, level, timestamp type or context is invalid.
   * @throws {RangeError} The timestamp is non-finite or represents an invalid date.
   * @throws {Error} Propagates errors from accessors and name conversion.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#logrequestdata
   */
  new <
    Message = unknown,
    Params = unknown,
    Args extends [data?: LogRequestData<Message, Params> | null | undefined] = [
      data?: LogRequestData<Message, Params> | null | undefined
    ]
  >(
    ...args: Args
  ): LogRequestInstance<
    LogRequestPayload<Args[0], 'message', Message>,
    LogRequestPayload<Args[0], 'params', Params>,
    Args[0]
  >;

  /**
   * Creates a log record with read-only fields while retaining payload references.
   * A factory call with an existing request reuses it; `new` creates a copy. Nested values remain mutable.
   * Direct construction allows omitted fields and arbitrary `params`; logger-created records have a `LogLevel`, parameter array and numeric timestamp.
   *
   * @param [data] Optional message, level, params, timestamp, loggerName, and context.
   * @param [data.message] Preserved by reference.
   * @param [data.level] Resolved when supplied; explicit null remains null.
   * @param [data.params] Direct construction preserves the original value.
   * @param [data.timestamp] Milliseconds since epoch; defaults to `Date.now()`, while `null` stays `null`.
   * @param [data.loggerName] String-converted unless nullish.
   * @param [data.context] Copied and shallow-frozen.
   * @returns The supplied request unchanged, or a new shallow record built from the input.
   * @throws {TypeError} The data, level, timestamp type or context is invalid.
   * @throws {RangeError} The timestamp is non-finite or represents an invalid date.
   * @throws {Error} Propagates errors from accessors and name conversion.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#logrequestdata
   */
  // The data signature validates callback inputs and preserves generic forwarding.
  // The structural view supports callback comparisons; the named interface keeps
  // downstream declaration merging available after declaration emission.
  <
    Message = unknown,
    Params = unknown,
    Args extends [data?: LogRequestData<Message, Params> | null | undefined] = [
      data?: LogRequestData<Message, Params> | null | undefined
    ]
  >(
    ...args: Args
  ): LogRequestInstance<
    LogRequestPayload<Args[0], 'message', Message>,
    LogRequestPayload<Args[0], 'params', Params>,
    Args[0]
  > &
    LogRequestFields<
      ConstructedLogRequest<
        LogRequestPayload<Args[0], 'message', Message>,
        LogRequestPayload<Args[0], 'params', Params>,
        Args[0]
      >
    > &
    LogRequestIdentity<Args>;
}

/**
 * Creates a log record with read-only fields while retaining payload references.
 * A factory call with an existing request reuses it; `new` creates a copy. Nested values remain mutable.
 * Direct construction allows omitted fields and arbitrary `params`; logger-created records have a `LogLevel`, parameter array and numeric timestamp.
 *
 * @param [data] Optional message, level, params, timestamp, loggerName, and context.
 * @param [data.message] Preserved by reference.
 * @param [data.level] Resolved when supplied; explicit null remains null.
 * @param [data.params] Direct construction preserves the original value.
 * @param [data.timestamp] Milliseconds since epoch; defaults to `Date.now()`, while `null` stays `null`.
 * @param [data.loggerName] String-converted unless nullish.
 * @param [data.context] Copied and shallow-frozen.
 * @returns The supplied request unchanged, or a new shallow record built from the input.
 * @throws {TypeError} The data, level, timestamp type or context is invalid.
 * @throws {RangeError} The timestamp is non-finite or represents an invalid date.
 * @throws {Error} Propagates errors from accessors and name conversion.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#logrequestdata
 */
export const LogRequest: LogRequestConstructor;

/** Complete envelope guarantees for logger-created records and fully specified manual records. */
export type LoggingRequest = LogRequest<unknown, unknown[]> & {
  /** The resolved severity of the logger-created event; always a `LogLevel`. */
  readonly level: LogLevel;

  /** The additional event parameters; always an array, whose contents remain mutable. */
  readonly params: unknown[];

  /** The event creation time in milliseconds since epoch; always a number. */
  readonly timestamp: number;
};

/**
 * Determines whether a log request proceeds to formatting and handlers.
 * Called synchronously with one request and the logger as `this`. JavaScript accepts truthy/falsy results; these declarations use `boolean`.
 * @returns `true` to continue, or `false` to reject the event.
 * @throws {TypeError} Returning a promise or thenable is rejected.
 * The receiver defaults to Logger; createHandler can preserve an explicit receiver type.
 */
export type LogFilter<Receiver = Logger> = (this: Receiver, request: LoggingRequest) => boolean;

/**
 * Handles one log request synchronously.
 * Called with the logger as `this`. Ordinary return values are ignored; the callback can perform output or another side effect.
 * @returns No result is used.
 * @throws {TypeError} Returning a promise or thenable is rejected.
 * The receiver defaults to Logger; createHandler can preserve an explicit receiver type.
 */
export type LogHandler<Receiver = Logger> = (this: Receiver, request: LoggingRequest) => void;

/**
 * Converts a log request into a replacement message.
 * Called synchronously with the logger as `this`. Its result replaces only `message`; original parameters and metadata survive.
 * @returns The replacement message, including `undefined` when intended.
 * @throws {TypeError} Returning a promise or thenable is rejected.
 * The receiver defaults to Logger; createHandler can preserve an explicit receiver type.
 */
export type LogFormatter<Receiver = Logger> = (this: Receiver, request: LoggingRequest) => unknown;

/** A lazy factory returns an explicit envelope, never an inferred tuple. */
export interface LazyLogEntry {
  /**
   * The message value returned by the lazy factory. This must be an own property.
   */
  message: unknown;

  /**
   * Optional array of additional parameters; omitted or `undefined` becomes an empty array.
   */
  params?: unknown[] | undefined;
}

/**
 * Creates a message and optional parameters for a lazy logging call.
 * Called synchronously with the logger as `this` at most once, after the initial checks pass.
 * @returns A plain object with its own `message` property and optional `params` array.
 * @throws {TypeError} Invalid envelopes or thenables are rejected.
 */
export type LogFactory = (this: Logger) => LazyLogEntry;

/** Complete raw replacement input; own properties, plain context, LogLevel/time provenance and synchronous results are validated at runtime. */
export interface LogReplacementInput {
  readonly message: unknown;
  readonly level: LogLevel;
  readonly params: unknown[];
  readonly timestamp: number;
  readonly loggerName?: string | null | undefined;
  readonly context?: object | null | undefined;
}

/** Returns the same record or complete replacement data before content filtering. Must not mutate the input. */
export type LogTransformer<Receiver = Logger> = (this: Receiver, request: LoggingRequest) => LogReplacementInput;

/** Produces a destination output value without replacing the record message. Returned thenables are unsupported at runtime. */
export type LogOutputFormatter<Output, Receiver = Logger> = (this: Receiver, request: LoggingRequest) => Output;

/** Terminal synchronous application action with output and final local record. Ordinary returns are ignored; no ownership transfer or delivery acknowledgement. */
export type LogConsumer<Output, Receiver = Logger> = (this: Receiver, output: Output, request: LoggingRequest) => void;
export interface OutputHandlerOptions<Output, Receiver = Logger> {
  level?: LogLevelInput | undefined;
  transformers?: readonly LogTransformer<Receiver>[] | null | undefined;
  filter?: LogFilter<Receiver> | null | undefined;
  consume: LogConsumer<Output, Receiver>;
}

type ReceiverOf<Callback> = (
  Callback extends unknown
    ? (receiver: void extends ThisParameterType<Callback> ? unknown : ThisParameterType<Callback>) => void
    : never
) extends (receiver: infer Receiver) => void
  ? Receiver
  : unknown;
type At<Options, Key extends PropertyKey> = Options extends unknown
  ? Key extends keyof Options
    ? NonNullable<Options[Key]>
    : never
  : never;
type ElementOf<Array> = Array extends readonly (infer Element)[] ? Element : never;
type Callbacks<Options> = At<Options, 'filter' | 'consume'> | ElementOf<At<Options, 'transformers'>>;

/** Creates a synchronous record handler with local controls, output formatting and terminal consumption. */
export declare function createOutputHandler<
  Output,
  Formatter extends LogOutputFormatter<Output>,
  Options extends OutputHandlerOptions<Output>
>(
  formatter: Formatter & LogOutputFormatter<Output>,
  options: Options & OutputHandlerOptions<Output>
): LogHandler<ReceiverOf<Formatter | Callbacks<Options>>>;

/** Creates a synchronous record handler with local controls, output formatting and terminal consumption. */
export declare function createOutputHandler<
  Output,
  Formatter extends LogOutputFormatter<Output, never>,
  Options extends OutputHandlerOptions<Output, never>
>(
  formatter: Formatter & LogOutputFormatter<Output, never>,
  options: Options & OutputHandlerOptions<Output, never>
): LogHandler<ReceiverOf<Formatter | Callbacks<Options>>>;

export interface LoggerOptions {
  /** Ordered global record transformations before filters; copied at construction. */
  transformers?: readonly LogTransformer[] | null | undefined;

  /**
   * String-converted; nullish clears the name.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeroptions
   */
  name?: unknown;

  /**
   * Own enumerable string and symbol keys are copied and shallow-frozen.
   * Nested values remain shared; only the copied context container is frozen.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeroptions
   */
  context?: object | null | undefined;

  /**
   * Minimum severity; defaults to `LogLevel.ALL`. Explicit invalid values including `null` throw.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeroptions
   */
  level?: LogLevelInput | undefined;

  /**
   * Ordered synchronous predicates; defaults to an empty array.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeroptions
   */
  filters?: LogFilter[] | null | undefined;

  /**
   * Ordered synchronous handlers; defaults to an empty array.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeroptions
   */
  handlers?: LogHandler[] | null | undefined;

  /**
   * Synchronous request-to-message formatter.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeroptions
   */
  formatter?: LogFormatter | null | undefined;
}
export interface Logger {
  /** Returns a defensive copy of the global transformer registrations. */
  getAllTransformers(): LogTransformer[];

  /** Appends a synchronous record transformer; changes affect subsequent calls. */
  addTransformer(transformer: LogTransformer): this;

  /** Removes the first identical registration; absent/unmatched input is a no-op. */
  removeTransformer(transformer?: unknown): this;

  /** Clears transformer registrations for subsequent calls. */
  clearTransformers(): this;

  /**
   * Returns the optional logger name.
   *
   * @returns The logger name, or `null` when no name is set.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggergetname
   */
  getName(): string | null;

  /**
   * Sets or clears the logger name.
   * Nullish input clears the name; other values are string-converted.
   *
   * @param [name] String-converted; nullish clears the name.
   * @returns The same logger instance, for chaining.
   * @throws {Error} Propagates errors from string conversion.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggersetnamename
   */
  setName(name?: unknown): this;

  /**
   * Creates an independently configurable logger with merged context.
   * Own enumerable string and symbol keys override existing context keys. Nested values and callback functions remain shared.
   * The new logger does not inherit later configuration changes from the original.
   *
   * @param context Own enumerable string and symbol keys shallow-merge over current context.
   * @returns A new base `Logger` with copied configuration arrays and merged, shallow-frozen context.
   * @throws {TypeError} The supplied context is not a plain object.
   * @throws {Error} Propagates errors from context getters.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerwithcontextcontext
   */
  withContext(context: object): Logger;

  /**
   * Returns the minimum severity accepted by the logger.
   *
   * @returns The resolved threshold as a `LogLevel` instance.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggergetlevel
   */
  getLevel(): LogLevel;

  /**
   * Sets the minimum severity accepted by the logger.
   * `LogLevel.OFF` disables logging. Configuration changes affect subsequent calls.
   *
   * @param level Minimum severity; built-in name, LogLevel, finite number, or decimal numeric string.
   * @returns The same logger instance, for chaining.
   * @throws {TypeError} The level cannot be resolved to a finite severity.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggersetlevellevel
   */
  setLevel(level: LogLevelInput): this;

  /**
   * Determines whether a severity meets the logger's current threshold.
   * This checks severity only; it does not evaluate filters, formatting, handlers or payloads, and does not guarantee dispatch.
   *
   * @param level Candidate severity.
   * @returns `true` if a valid, non-`OFF` severity meets an enabled threshold; otherwise `false`.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerislevelenabledlevel
   */
  isLevelEnabled(level: unknown): boolean;

  /**
   * Returns a snapshot of the registered filters in order.
   * Changing the returned array does not change registrations; callback functions remain shared.
   *
   * @returns A new mutable array containing the registered filter functions.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggergetallfilters
   */
  getAllFilters(): LogFilter[];

  /**
   * Adds a synchronous filter after the existing registrations.
   * Duplicate registrations are allowed. The callback receives one request with the logger as `this`.
   * Changes affect subsequent calls; callbacks already captured by an active call remain in that call.
   *
   * @param filter Predicate receiving one request.
   * @returns The same logger instance, for chaining.
   * @throws {TypeError} The supplied filter is not a function.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeraddfilterfilter
   */
  addFilter(filter: LogFilter): this;

  /**
   * Removes the first registration matching the supplied filter.
   * An absent registration is a no-op. Changes affect subsequent calls.
   *
   * @param [filter] Remove the first identical registration; an absent callback is a no-op.
   * @returns The same logger instance, for chaining.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerremovefilterfilter
   */
  removeFilter(filter?: unknown): this;

  /**
   * Removes all filter registrations for subsequent calls.
   * Callbacks already captured by an active call remain in that call.
   *
   * @returns The same logger instance, for chaining.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerclearfilters
   */
  clearFilters(): this;

  /**
   * Returns a snapshot of the registered handlers in order.
   * Changing the returned array does not change registrations; callback functions remain shared.
   *
   * @returns A new mutable array containing the registered handler functions.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggergetallhandlers
   */
  getAllHandlers(): LogHandler[];

  /**
   * Adds a synchronous handler after the existing registrations.
   * Duplicate registrations are allowed. The callback receives one request with the logger as `this`.
   * Changes affect subsequent calls; callbacks already captured by an active call remain in that call.
   *
   * @param handler Callback receiving one request.
   * @returns The same logger instance, for chaining.
   * @throws {TypeError} The supplied handler is not a function.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeraddhandlerhandler
   */
  addHandler(handler: LogHandler): this;

  /**
   * Removes the first registration matching the supplied handler.
   * An absent registration is a no-op. Changes affect subsequent calls.
   *
   * @param [handler] Remove the first identical registration; an absent callback is a no-op.
   * @returns The same logger instance, for chaining.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerremovehandlerhandler
   */
  removeHandler(handler?: unknown): this;

  /**
   * Removes all handler registrations for subsequent calls.
   * Callbacks already captured by an active call remain in that call.
   *
   * @returns The same logger instance, for chaining.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerclearhandlers
   */
  clearHandlers(): this;

  /**
   * Returns the current message formatter.
   * When called by the logger, the formatter receives one request with the logger as `this` and returns a replacement message.
   *
   * @returns The current formatter, or `null` when none is configured.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggergetformatter
   */
  getFormatter(): LogFormatter | null;

  /**
   * Sets or removes the message formatter.
   * Nullish input removes it. The synchronous callback receives one request with the logger as `this`; its result replaces only the message.
   *
   * @param [formatter] Request-to-message function; nullish removes it.
   * @returns The same logger instance, for chaining.
   * @throws {TypeError} The formatter is neither a function nor nullish.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggersetformatterformatter
   */
  setFormatter(formatter?: LogFormatter | null): this;

  /**
   * Logs a message synchronously through the configured filters, formatter and handlers.
   * Invalid or rejected per-message severities return `false`. Callbacks and the formatter are captured before dispatch.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   *
   * @param level Candidate severity.
   * @param [message] Message, including function values as ordinary data.
   * @param params Additional values retained in the request parameter array.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerloglevel-message-params
   */
  log(level: LogLevelInput, message?: unknown, ...params: unknown[]): boolean;

  /**
   * Logs a message synchronously, creating its payload only after the initial logging checks pass.
   * The factory runs at most once, after severity and empty-pipeline checks but before filters. A configured filter or formatter can cause it to run even without handlers.
   * It receives the logger as `this` and returns a plain object with its own `message` and an optional `params` array. Configuration and metadata are captured before it runs.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   *
   * @param level Candidate severity.
   * @param factory No arguments; called with the logger as `this`; must return a plain object with own `message` and optional params array.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} The factory is not a function (even when disabled), its result is invalid, or any callback returns a thenable.
   * @throws {Error} Propagates factory and callback exceptions unchanged.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerloglazylevel-factory
   */
  logLazy(level: LogLevelInput, factory: LogFactory): boolean;

  /**
   * Logs a message synchronously at `LogLevel.TRACE` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   *
   * @param [message] Message to log.
   * @param params Additional request parameters.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggertracemessage-params
   */
  trace(message?: unknown, ...params: unknown[]): boolean;

  /**
   * Logs a message synchronously at `LogLevel.DEBUG` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   *
   * @param [message] Message to log.
   * @param params Additional request parameters.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerdebugmessage-params
   */
  debug(message?: unknown, ...params: unknown[]): boolean;

  /**
   * Logs a message synchronously at `LogLevel.INFO` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   *
   * @param [message] Message to log.
   * @param params Additional request parameters.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerinfomessage-params
   */
  info(message?: unknown, ...params: unknown[]): boolean;

  /**
   * Logs a message synchronously at `LogLevel.WARN` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   *
   * @param [message] Message to log.
   * @param params Additional request parameters.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerwarnmessage-params
   */
  warn(message?: unknown, ...params: unknown[]): boolean;

  /**
   * Logs a message synchronously at `LogLevel.ERROR` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   *
   * @param [message] Message to log.
   * @param params Additional request parameters.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggererrormessage-params
   */
  error(message?: unknown, ...params: unknown[]): boolean;

  /**
   * Logs a message synchronously at `LogLevel.FATAL` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   * This method does not terminate the process.
   *
   * @param [message] Message to log.
   * @param params Additional request parameters.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerfatalmessage-params
   */
  fatal(message?: unknown, ...params: unknown[]): boolean;
}
// Constructors copy callback collections. Keep LoggerOptions' mutable array
// view for existing callers while accepting readonly configuration inputs.
type LoggerInputOptions = Omit<LoggerOptions, 'filters' | 'handlers'> & {
  filters?: readonly LogFilter[] | null | undefined;
  handlers?: readonly LogHandler[] | null | undefined;
};
export interface LoggerInstance extends Logger, LogInstance<'logger'> {}

/** Callable and constructable Logger; factory calls reuse existing loggers and construction copies them. */
export interface LoggerConstructor {
  /**
   * Creates a synchronous logger with configurable severity, filters, formatting and handlers.
   * Construction always creates a fresh logger; passing an existing logger copies its configuration arrays independently.
   * Other new loggers start without handlers. Callbacks receive one request with the logger as `this`; a formatter replaces only the message.
   *
   * @param [options] Optional name, level, transformers, filters, handlers, formatter, and context. Nullish uses defaults.
   * @param [options.name] String-converted; nullish clears the name.
   * @param [options.level] Minimum severity; defaults to `LogLevel.ALL`. Explicit invalid values including `null` throw.
   * @param [options.transformers] Ordered synchronous record transformations before global filters.
   * @param [options.filters] Ordered synchronous predicates; defaults to an empty array.
   * @param [options.handlers] Ordered synchronous handlers; defaults to an empty array.
   * @param [options.formatter] Synchronous request-to-message formatter.
   * @param [options.context] Own enumerable string and symbol keys are copied and shallow-frozen.
   * @returns A new logger with independent configuration arrays.
   * @throws {TypeError} Invalid options, levels or callback collections.
   * @throws {Error} Propagates errors from user accessors or name conversion.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeroptions
   */
  new (options?: LoggerInputOptions | Logger | null): LoggerInstance;

  /** Returns the original logger instance, including any subclass members. */
  <Instance extends LoggerInstance>(options: Instance): Instance;

  /**
   * Creates a synchronous logger with configurable severity, filters, formatting and handlers.
   * A factory call with an existing logger reuses it. `new Logger(logger)` copies its configuration arrays independently.
   * Other new loggers start without handlers. Callbacks receive one request with the logger as `this`; a formatter replaces only the message.
   *
   * @param [options] Optional name, level, transformers, filters, handlers, formatter, and context. Nullish uses defaults.
   * @param [options.name] String-converted; nullish clears the name.
   * @param [options.level] Minimum severity; defaults to `LogLevel.ALL`. Explicit invalid values including `null` throw.
   * @param [options.transformers] Ordered synchronous record transformations before global filters.
   * @param [options.filters] Ordered synchronous predicates; defaults to an empty array.
   * @param [options.handlers] Ordered synchronous handlers; defaults to an empty array.
   * @param [options.formatter] Synchronous request-to-message formatter.
   * @param [options.context] Own enumerable string and symbol keys are copied and shallow-frozen.
   * @returns The supplied logger unchanged, or a new logger built from the options.
   * @throws {TypeError} Invalid options, levels or callback collections.
   * @throws {Error} Propagates errors from user accessors or name conversion.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeroptions
   */
  (options?: LoggerInputOptions | Logger | null): LoggerInstance;
}

/**
 * Creates a synchronous logger with configurable severity, filters, formatting and handlers.
 * A factory call with an existing logger reuses it. `new Logger(logger)` copies its configuration arrays independently.
 * Other new loggers start without handlers. Callbacks receive one request with the logger as `this`; a formatter replaces only the message.
 *
 * @param [options] Optional name, level, transformers, filters, handlers, formatter, and context. Nullish uses defaults.
 * @param [options.name] String-converted; nullish clears the name.
 * @param [options.level] Minimum severity; defaults to `LogLevel.ALL`. Explicit invalid values including `null` throw.
 * @param [options.transformers] Ordered synchronous record transformations before global filters.
 * @param [options.filters] Ordered synchronous predicates; defaults to an empty array.
 * @param [options.handlers] Ordered synchronous handlers; defaults to an empty array.
 * @param [options.formatter] Synchronous request-to-message formatter.
 * @param [options.context] Own enumerable string and symbol keys are copied and shallow-frozen.
 * @returns The supplied logger unchanged, or a new logger built from the options.
 * @throws {TypeError} Invalid options, levels or callback collections.
 * @throws {Error} Propagates errors from user accessors or name conversion.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeroptions
 */
export const Logger: LoggerConstructor;

/**
 * The shared default logger, initialized when the root or instance entry is loaded.
 * Named logging functions use this same live instance; cleared handlers stay cleared.
 * Each separately loaded library copy or bundle owns its own default.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#defaultlogger
 */
export const defaultLogger: Logger;

/**
 * Determines whether a severity meets the logger's current threshold.
 * This checks severity only; it does not evaluate filters, formatting, handlers or payloads, and does not guarantee dispatch.
 * Alias of `logger.isLevelEnabled()` on the default logger; it stays bound when destructured.
 *
 * @param level Candidate severity.
 * @returns `true` if a valid, non-`OFF` severity meets an enabled threshold; otherwise `false`.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerislevelenabledlevel
 */
export const isLevelEnabled: Logger['isLevelEnabled'];

/**
 * Logs a message synchronously through the configured filters, formatter and handlers.
 * Invalid or rejected per-message severities return `false`. Callbacks and the formatter are captured before dispatch.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.log()` on the default logger; it stays bound when destructured.
 *
 * @param level Candidate severity.
 * @param [message] Message, including function values as ordinary data.
 * @param params Additional values retained in the request parameter array.
 * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} A callback returns a promise or thenable.
 * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerloglevel-message-params
 */
export const log: Logger['log'];

/**
 * Logs a message synchronously at `LogLevel.TRACE` severity.
 * Uses the same filters, formatter and handlers as `log()`.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.trace()` on the default logger; it stays bound when destructured.
 *
 * @param [message] Message to log.
 * @param params Additional request parameters.
 * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} A callback returns a promise or thenable.
 * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggertracemessage-params
 */
export const trace: Logger['trace'];

/**
 * Logs a message synchronously at `LogLevel.DEBUG` severity.
 * Uses the same filters, formatter and handlers as `log()`.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.debug()` on the default logger; it stays bound when destructured.
 *
 * @param [message] Message to log.
 * @param params Additional request parameters.
 * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} A callback returns a promise or thenable.
 * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerdebugmessage-params
 */
export const debug: Logger['debug'];

/**
 * Logs a message synchronously at `LogLevel.INFO` severity.
 * Uses the same filters, formatter and handlers as `log()`.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.info()` on the default logger; it stays bound when destructured.
 *
 * @param [message] Message to log.
 * @param params Additional request parameters.
 * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} A callback returns a promise or thenable.
 * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerinfomessage-params
 */
export const info: Logger['info'];

/**
 * Logs a message synchronously at `LogLevel.WARN` severity.
 * Uses the same filters, formatter and handlers as `log()`.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.warn()` on the default logger; it stays bound when destructured.
 *
 * @param [message] Message to log.
 * @param params Additional request parameters.
 * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} A callback returns a promise or thenable.
 * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerwarnmessage-params
 */
export const warn: Logger['warn'];

/**
 * Logs a message synchronously at `LogLevel.ERROR` severity.
 * Uses the same filters, formatter and handlers as `log()`.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.error()` on the default logger; it stays bound when destructured.
 *
 * @param [message] Message to log.
 * @param params Additional request parameters.
 * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} A callback returns a promise or thenable.
 * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggererrormessage-params
 */
export const error: Logger['error'];

/**
 * Logs a message synchronously at `LogLevel.FATAL` severity.
 * Uses the same filters, formatter and handlers as `log()`.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * This method does not terminate the process.
 * Alias of `logger.fatal()` on the default logger; it stays bound when destructured.
 *
 * @param [message] Message to log.
 * @param params Additional request parameters.
 * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} A callback returns a promise or thenable.
 * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerfatalmessage-params
 */
export const fatal: Logger['fatal'];

/**
 * Logs a message synchronously, creating its payload only after the initial logging checks pass.
 * The factory runs at most once, after severity and empty-pipeline checks but before filters. A configured filter or formatter can cause it to run even without handlers.
 * It receives the logger as `this` and returns a plain object with its own `message` and an optional `params` array. Configuration and metadata are captured before it runs.
 * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
 * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
 * Alias of `logger.logLazy()` on the default logger; it stays bound when destructured.
 *
 * @param level Candidate severity.
 * @param factory No arguments; called with the logger as `this`; must return a plain object with own `message` and optional params array.
 * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
 * @throws {TypeError} The factory is not a function (even when disabled), its result is invalid, or any callback returns a thenable.
 * @throws {Error} Propagates factory and callback exceptions unchanged.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerloglazylevel-factory
 */
export const logLazy: Logger['logLazy'];

/**
 * Writes the message and parameters to the console method for the request's level.
 * It falls back to `console.log` when the selected method is unavailable; `fatal` uses `console.error`.
 * No logger-name or context prefix is added. If no usable console method exists, it does nothing.
 *
 * @param request Resolved logger-created record.
 * @returns No result (`undefined`); the console method's return value is ignored.
 * @throws {Error} Propagates console access and method exceptions.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#consolehandlerrequest
 */
export function consoleHandler(request: LoggingRequest): void;

/** Destination callback receivers default to Logger; explicit receivers support direct method use. */
export interface HandlerOptions<Receiver = Logger> {
  /**
   * Local minimum; omitted forwards all globally accepted severities, and `LogLevel.OFF` disables this destination.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#createhandlerhandler-options
   */
  level?: LogLevelInput | undefined;

  /**
   * Predicate after local severity.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#createhandlerhandler-options
   */
  filter?: LogFilter<Receiver> | null | undefined;

  /**
   * Request-to-message formatter after local filter.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#createhandlerhandler-options
   */
  formatter?: LogFormatter<Receiver> | null | undefined;
}

/**
 * Creates a handler that applies destination-local severity, filtering and formatting.
 * Options are captured at creation. The returned function applies local severity, then the filter, then the formatter.
 * Callbacks use the caller's `this`. A replacement message affects only this destination; other request fields remain unchanged.
 * A registered wrapper counts as an invoked handler even when it rejects the event locally. Global rejection cannot be recovered here.
 *
 * @param handler Underlying request handler.
 * @param [options] Optional `level`, `filter`, and `formatter`; captured at creation.
 * @param [options.level] Local minimum; omitted forwards all globally accepted severities, and `LogLevel.OFF` disables this destination.
 * @param [options.filter] Predicate after local severity.
 * @param [options.formatter] Request-to-message formatter after local filter.
 * @returns A synchronous handler that forwards accepted requests to the supplied callback.
 * @throws {TypeError} The handler or options are invalid; when the returned function runs, thenable callback results also throw.
 * @throws {Error} Propagates option-accessor errors and, when invoked, callback exceptions.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#createhandlerhandler-options
 */
export function createHandler<Handler extends LogHandler>(
  handler: Handler,
  options?: null | undefined
): LogHandler<HandlerReceiver<Handler>>;
export function createHandler<Handler extends LogHandler, Options extends HandlerOptions | null | undefined>(
  handler: Handler,
  options: Options
): LogHandler<
  HandlerReceiver<Handler> &
    HandlerReceiver<HandlerOptionCallback<Options, 'filter'>> &
    HandlerReceiver<HandlerOptionCallback<Options, 'formatter'>>
>;
export function createHandler<Receiver>(
  handler: LogHandler<Receiver>,
  options?: HandlerOptions<Receiver> | null
): LogHandler<Receiver>;
// Preserve the original contract for Parameters/ReturnType and generic adapters.
export function createHandler(handler: LogHandler, options?: HandlerOptions | null): LogHandler;

// Each possible callback contributes its receiver requirement. Explicit void
// means the callback ignores its receiver; absent callbacks impose no requirement.
type HandlerReceiver<Callback> = (
  Callback extends unknown
    ? (receiver: void extends ThisParameterType<Callback> ? unknown : ThisParameterType<Callback>) => void
    : never
) extends (receiver: infer Receiver) => void
  ? Receiver
  : unknown;
type HandlerOptionCallback<Options, Key extends 'filter' | 'formatter'> = Options extends unknown
  ? Key extends keyof Options
    ? NonNullable<Options[Key]>
    : never
  : never;

export interface MemoryHandlerOptions {
  /**
   * Maximum number of retained records, not bytes: an integer from `1` to `4294967295`, defaulting to `100`.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#creatememoryhandleroptions
   */
  capacity?: number | undefined;
}
export interface MemoryHandler {
  /**
   * Stores a log record in the bounded history.
   * Replaces the oldest record when capacity is reached. Register the function as a handler, or call it directly with a logger-created record.
   *
   * @param request Record to retain.
   * @returns No result (`undefined`); the record is retained by reference.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#memoryrequest
   */
  (request: LoggingRequest): void;

  /**
   * Returns a snapshot of retained log records in insertion order.
   * Changing the array does not change history; record payloads remain shared. Snapshots do not update after later calls, and this method works when destructured.
   *
   * @returns A new mutable array of the retained record references.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#memorygetrecords
   */
  getRecords(): LoggingRequest[];

  /**
   * Removes all records from the retained history.
   * The handler remains registered and can retain later events. Existing snapshots are unchanged; this method works when destructured.
   *
   * @returns No result (`undefined`); buffered record references are released.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#memoryclear
   */
  clear(): void;
}

/**
 * Creates a handler that retains a bounded history of log records.
 * Register it with a logger to retain records by reference; the oldest record is replaced when capacity is reached.
 * Capacity limits record count, not bytes. No deep copy, persistence or asynchronous work is performed.
 *
 * @param [options] Optional capacity.
 * @param [options.capacity] Maximum number of retained records, not bytes: an integer from `1` to `4294967295`, defaulting to `100`.
 * @returns A synchronous handler with `getRecords()` and `clear()` methods.
 * @throws {TypeError} Options are not a plain object or capacity is not a number.
 * @throws {RangeError} Capacity is not an integer from 1 to 4294967295.
 * @throws {Error} Propagates option-accessor errors.
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#creatememoryhandleroptions
 */
export function createMemoryHandler(options?: MemoryHandlerOptions | null): MemoryHandler;

/** Sends one output; its return determines the chosen asynchronous completion boundary. */
export type AsyncDeliverySender<Output> = (this: void, output: Output) => unknown;

export interface AsyncDeliveryOptions {
  /** Outstanding outputs, including the active send; default 100. */
  capacity?: number | undefined;
}

export interface AsyncDeliveryFailure {
  /** One-based acceptance sequence within this adapter. */
  readonly sequence: number;

  /** Original thrown/rejected value, retained by reference. */
  readonly reason: unknown;
}

export interface AsyncDeliveryReport {
  /** Cumulative accepted prefix covered by this report. */
  readonly accepted: number;
  readonly succeeded: number;
  readonly failed: number;

  /** Omitted if that prefix has no failed sends. */
  readonly lastFailure?: AsyncDeliveryFailure | undefined;
}

export type AsyncDeliveryAdmissionErrorCode = 'GO_LOGS_ASYNC_DELIVERY_FULL' | 'GO_LOGS_ASYNC_DELIVERY_CLOSED';

export interface AsyncDeliveryAdmissionError extends Error {
  readonly code: AsyncDeliveryAdmissionErrorCode;
}

export interface AsyncDelivery<Output> {
  /** Synchronous admission; returns undefined, or throws before accepting. */
  readonly consume: (this: unknown, output: Output) => void;

  /** Wait for the captured prefix; fulfill with cumulative counts, including failures. */
  readonly drain: () => Promise<AsyncDeliveryReport>;

  /** Stop shared admission immediately; fulfill with the final report; idempotent. */
  readonly close: () => Promise<AsyncDeliveryReport>;
}

/** No transport ownership, retry, cancellation or durable-delivery guarantee. */
export function createAsyncDelivery<Output = unknown>(
  send: AsyncDeliverySender<Output>,
  options?: AsyncDeliveryOptions | null
): AsyncDelivery<Output>;

/** Complete public API for a whole-library default import. */
declare const goLogs: {
  /** The same shared default logger exposed by the named export. */
  defaultLogger: typeof defaultLogger;

  /**
   * Creates a synchronous logger with configurable severity, filters, formatting and handlers.
   * A factory call with an existing logger reuses it. `new Logger(logger)` copies its configuration arrays independently.
   * Other new loggers start without handlers. Callbacks receive one request with the logger as `this`; a formatter replaces only the message.
   *
   * @param [options] Optional name, level, transformers, filters, handlers, formatter, and context. Nullish uses defaults.
   * @param [options.name] String-converted; nullish clears the name.
   * @param [options.level] Minimum severity; defaults to `LogLevel.ALL`. Explicit invalid values including `null` throw.
   * @param [options.transformers] Ordered synchronous record transformations before global filters.
   * @param [options.filters] Ordered synchronous predicates; defaults to an empty array.
   * @param [options.handlers] Ordered synchronous handlers; defaults to an empty array.
   * @param [options.formatter] Synchronous request-to-message formatter.
   * @param [options.context] Own enumerable string and symbol keys are copied and shallow-frozen.
   * @returns The supplied logger unchanged, or a new logger built from the options.
   * @throws {TypeError} Invalid options, levels or callback collections.
   * @throws {Error} Propagates errors from user accessors or name conversion.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggeroptions
   */
  Logger: typeof Logger;

  /**
   * Creates a severity value with a finite numeric level and an optional name.
   * A factory call with an existing `LogLevel` reuses it. `new LogLevel(existingLevel)` is not supported.
   * Use `LogLevel.get()` to resolve built-in names; this constructor accepts numbers and decimal numeric strings.
   *
   * @param value Numeric severity; an existing `LogLevel` is accepted only by the factory form. Built-in names are resolved by `LogLevel.get`, not this constructor.
   * @param [name] Optional display name.
   * @returns The supplied `LogLevel` unchanged, or a new level with read-only `value` and `name` fields.
   * @throws {TypeError} The numeric value is not finite or decimal, or the optional name is not a string or nullish.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#levelvalue-name
   */
  LogLevel: typeof LogLevel;

  /**
   * Creates a log record with read-only fields while retaining payload references.
   * A factory call with an existing request reuses it; `new` creates a copy. Nested values remain mutable.
   * Direct construction allows omitted fields and arbitrary `params`; logger-created records have a `LogLevel`, parameter array and numeric timestamp.
   *
   * @param [data] Optional message, level, params, timestamp, loggerName, and context.
   * @param [data.message] Preserved by reference.
   * @param [data.level] Resolved when supplied; explicit null remains null.
   * @param [data.params] Direct construction preserves the original value.
   * @param [data.timestamp] Milliseconds since epoch; defaults to `Date.now()`, while `null` stays `null`.
   * @param [data.loggerName] String-converted unless nullish.
   * @param [data.context] Copied and shallow-frozen.
   * @returns The supplied request unchanged, or a new shallow record built from the input.
   * @throws {TypeError} The data, level, timestamp type or context is invalid.
   * @throws {RangeError} The timestamp is non-finite or represents an invalid date.
   * @throws {Error} Propagates errors from accessors and name conversion.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#logrequestdata
   */
  LogRequest: typeof LogRequest;

  /**
   * Determines whether a severity meets the logger's current threshold.
   * This checks severity only; it does not evaluate filters, formatting, handlers or payloads, and does not guarantee dispatch.
   * Alias of `logger.isLevelEnabled()` on the default logger; it stays bound when destructured.
   *
   * @param level Candidate severity.
   * @returns `true` if a valid, non-`OFF` severity meets an enabled threshold; otherwise `false`.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerislevelenabledlevel
   */
  isLevelEnabled: typeof isLevelEnabled;

  /**
   * Logs a message synchronously through the configured filters, formatter and handlers.
   * Invalid or rejected per-message severities return `false`. Callbacks and the formatter are captured before dispatch.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   * Alias of `logger.log()` on the default logger; it stays bound when destructured.
   *
   * @param level Candidate severity.
   * @param [message] Message, including function values as ordinary data.
   * @param params Additional values retained in the request parameter array.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerloglevel-message-params
   */
  log: typeof log;

  /**
   * Logs a message synchronously at `LogLevel.TRACE` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   * Alias of `logger.trace()` on the default logger; it stays bound when destructured.
   *
   * @param [message] Message to log.
   * @param params Additional request parameters.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggertracemessage-params
   */
  trace: typeof trace;

  /**
   * Logs a message synchronously at `LogLevel.DEBUG` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   * Alias of `logger.debug()` on the default logger; it stays bound when destructured.
   *
   * @param [message] Message to log.
   * @param params Additional request parameters.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerdebugmessage-params
   */
  debug: typeof debug;

  /**
   * Logs a message synchronously at `LogLevel.INFO` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   * Alias of `logger.info()` on the default logger; it stays bound when destructured.
   *
   * @param [message] Message to log.
   * @param params Additional request parameters.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerinfomessage-params
   */
  info: typeof info;

  /**
   * Logs a message synchronously at `LogLevel.WARN` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   * Alias of `logger.warn()` on the default logger; it stays bound when destructured.
   *
   * @param [message] Message to log.
   * @param params Additional request parameters.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerwarnmessage-params
   */
  warn: typeof warn;

  /**
   * Logs a message synchronously at `LogLevel.ERROR` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   * Alias of `logger.error()` on the default logger; it stays bound when destructured.
   *
   * @param [message] Message to log.
   * @param params Additional request parameters.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggererrormessage-params
   */
  error: typeof error;

  /**
   * Logs a message synchronously at `LogLevel.FATAL` severity.
   * Uses the same filters, formatter and handlers as `log()`.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   * This method does not terminate the process.
   * Alias of `logger.fatal()` on the default logger; it stays bound when destructured.
   *
   * @param [message] Message to log.
   * @param params Additional request parameters.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} A callback returns a promise or thenable.
   * @throws {Error} Propagates callback exceptions unchanged and stops dispatch.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerfatalmessage-params
   */
  fatal: typeof fatal;

  /**
   * Logs a message synchronously, creating its payload only after the initial logging checks pass.
   * The factory runs at most once, after severity and empty-pipeline checks but before filters. A configured filter or formatter can cause it to run even without handlers.
   * It receives the logger as `this` and returns a plain object with its own `message` and an optional `params` array. Configuration and metadata are captured before it runs.
   * Severity or filter rejection and having no handlers return `false`. A handler return value does not veto dispatch.
   * `true` does not confirm external persistence or that a destination-local wrapper forwarded the event.
   * Alias of `logger.logLazy()` on the default logger; it stays bound when destructured.
   *
   * @param level Candidate severity.
   * @param factory No arguments; called with the logger as `this`; must return a plain object with own `message` and optional params array.
   * @returns `true` if at least one registered handler is invoked and dispatch completes; otherwise `false`.
   * @throws {TypeError} The factory is not a function (even when disabled), its result is invalid, or any callback returns a thenable.
   * @throws {Error} Propagates factory and callback exceptions unchanged.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#loggerloglazylevel-factory
   */
  logLazy: typeof logLazy;

  /**
   * Writes the message and parameters to the console method for the request's level.
   * It falls back to `console.log` when the selected method is unavailable; `fatal` uses `console.error`.
   * No logger-name or context prefix is added. If no usable console method exists, it does nothing.
   *
   * @param request Resolved logger-created record.
   * @returns No result (`undefined`); the console method's return value is ignored.
   * @throws {Error} Propagates console access and method exceptions.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#consolehandlerrequest
   */
  consoleHandler: typeof consoleHandler;

  /**
   * Creates a handler that applies destination-local severity, filtering and formatting.
   * Options are captured at creation. The returned function applies local severity, then the filter, then the formatter.
   * Callbacks use the caller's `this`. A replacement message affects only this destination; other request fields remain unchanged.
   * A registered wrapper counts as an invoked handler even when it rejects the event locally. Global rejection cannot be recovered here.
   *
   * @param handler Underlying request handler.
   * @param [options] Optional `level`, `filter`, and `formatter`; captured at creation.
   * @param [options.level] Local minimum; omitted forwards all globally accepted severities, and `LogLevel.OFF` disables this destination.
   * @param [options.filter] Predicate after local severity.
   * @param [options.formatter] Request-to-message formatter after local filter.
   * @returns A synchronous handler that forwards accepted requests to the supplied callback.
   * @throws {TypeError} The handler or options are invalid; when the returned function runs, thenable callback results also throw.
   * @throws {Error} Propagates option-accessor errors and, when invoked, callback exceptions.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#createhandlerhandler-options
   */
  createHandler: typeof createHandler;

  /**
   * Creates a handler that retains a bounded history of log records.
   * Register it with a logger to retain records by reference; the oldest record is replaced when capacity is reached.
   * Capacity limits record count, not bytes. No deep copy, persistence or asynchronous work is performed.
   *
   * @param [options] Optional capacity.
   * @param [options.capacity] Maximum number of retained records, not bytes: an integer from `1` to `4294967295`, defaulting to `100`.
   * @returns A synchronous handler with `getRecords()` and `clear()` methods.
   * @throws {TypeError} Options are not a plain object or capacity is not a number.
   * @throws {RangeError} Capacity is not an integer from 1 to 4294967295.
   * @throws {Error} Propagates option-accessor errors.
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#creatememoryhandleroptions
   */
  createMemoryHandler: typeof createMemoryHandler;

  /** Creates an output handler; see the named createOutputHandler export. */
  createOutputHandler: typeof createOutputHandler;

  /** Creates an optional bounded asynchronous delivery adapter. */
  createAsyncDelivery: typeof createAsyncDelivery;
};
export default goLogs;
