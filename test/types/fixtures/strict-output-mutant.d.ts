// Declaration-only design prototype. There is no corresponding runtime module.
import { Logger, LogLevel, LogLevelInput, LoggingRequest, LogFilter, LogHandler } from 'go-logs';

export interface LogReplacementInput {
  readonly message: unknown;
  readonly level: LogLevel;
  readonly params: unknown[];
  readonly timestamp: number;
  readonly loggerName?: string | null | undefined;
  readonly context?: object | null | undefined;
}
export type LogTransformer<Receiver = Logger> = (this: Receiver, request: LoggingRequest) => LogReplacementInput;
export type LogOutputFormatter<Output, Receiver = Logger> = (this: Receiver, request: LoggingRequest) => Output;
export type LogConsumer<Output, Receiver = Logger> = (this: Receiver, output: Output, request: LoggingRequest) => void;
export interface OutputHandlerOptions<Output, Receiver = Logger> {
  level?: LogLevelInput | undefined;
  transformers?: readonly LogTransformer<Receiver>[] | null | undefined;
  filter?: LogFilter<Receiver> | null | undefined;
  consume: LogConsumer<Output, Receiver>;
}

type ReturnOf<Callback> = Callback extends (...args: never[]) => infer Output ? Output : never;
type KnownThenable = { then: (...args: never[]) => unknown };
type Sync<Callback> = [Extract<ReturnOf<Callback>, KnownThenable>] extends [never] ? unknown : never;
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

export declare function createOutputHandler<
  Output,
  Formatter extends LogOutputFormatter<Output>,
  Options extends OutputHandlerOptions<Output>
>(
  formatter: Formatter & LogOutputFormatter<Output> & Sync<Formatter>,
  options: Options & OutputHandlerOptions<Output> & Sync<At<Options, 'consume'>>
): LogHandler<ReceiverOf<Formatter | Callbacks<Options>>>;

export declare function createOutputHandler<
  Output,
  Formatter extends LogOutputFormatter<Output, never>,
  Options extends OutputHandlerOptions<Output, never>
>(
  formatter: Formatter & LogOutputFormatter<Output, never> & Sync<Formatter>,
  options: Options & OutputHandlerOptions<Output, never> & Sync<At<Options, 'consume'>>
): LogHandler<ReceiverOf<Formatter | Callbacks<Options>>>;
