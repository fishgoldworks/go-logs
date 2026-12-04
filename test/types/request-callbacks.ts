import Logs, { LogRequest, ConstructedLogRequest, LogLevel, LoggingRequest, createMemoryHandler } from '../../index';
import RequestSubpath = require('../../src/LogRequest');

// A wrapper lets TypeScript infer each ordinary factory call before mapping.
for (const Request of [LogRequest, Logs.LogRequest, RequestSubpath]) {
  const mapped = [{ message: 'ready', params: [1] }].map((data) => Request(data));
  const requests: LogRequest<string, number[]>[] = mapped;
  const message: string | undefined = mapped[0]?.message;
  const params: number[] | undefined = mapped[0]?.params;

  // @ts-expect-error Callback results preserve the parameter element type.
  mapped[0]?.params?.push('wrong');
  // @ts-expect-error Callback results preserve the message type.
  const numberMessage: number | undefined = mapped[0]?.message;
  // @ts-expect-error Missing levels are not complete logging envelopes.
  const complete: LoggingRequest[] = mapped;

  // @ts-expect-error Readonly fields survive callback inference.
  if (mapped[0]) mapped[0].message = 'changed';
  // @ts-expect-error The ordinary factory call validates request fields.
  [{ message: 'invalid', level: false }].map((data) => Request(data));
  // @ts-expect-error A nullable timestamp prevents a complete envelope.
  [{ level: 'info', params: [1], timestamp: null }].map((data) => Request(data)).forEach(createMemoryHandler());

  const union = [
    { level: 'info', message: 'ready', params: [1] },
    { level: 300, message: 42, params: ['text'] }
  ];
  const mappedUnion = union.map((data) => Request(data));
  const unionMessage: string | number | undefined = mappedUnion[0]?.message;
  const unionParams: number[] | string[] | undefined = mappedUnion[0]?.params;

  mappedUnion.forEach(createMemoryHandler());
  // @ts-expect-error Heterogeneous messages cannot be narrowed to one branch.
  const onlyString: string | undefined = mappedUnion[0]?.message;
  const nullable = [union[0], null].map((data) => Request(data));

  // @ts-expect-error Null/undefined branches can produce incomplete envelopes.
  nullable.forEach(createMemoryHandler());
  const optional = [{ message: 'ready' }, { params: [1] }].map((data) => Request(data));
  const optionalMessage: string | undefined = optional[0]?.message;
  const optionalParams: number[] | undefined = optional[0]?.params;

  void [
    requests,
    message,
    params,
    numberMessage,
    complete,
    unionMessage,
    unionParams,
    onlyString,
    optionalMessage,
    optionalParams
  ];

  // A callable/constructable value does not receive contextual generic inference.
  const direct = [{ message: 'ready', params: [1] }].map(Request);
  const conservative: LogRequest<unknown, unknown>[] = direct;

  // @ts-expect-error A direct callback must still reject an invalid level.
  [{ message: 'invalid', level: false }].map(Request);
  // @ts-expect-error Non-payload fields remain constrained in direct callback use.
  [{ message: 'invalid', timestamp: false }].map(Request);
  // @ts-expect-error Direct map use cannot promise the inferred payload type.
  const directMessage: string | undefined = direct[0]?.message;
  // @ts-expect-error Direct map use cannot promise the inferred parameter type.
  const directParams: number[] | undefined = direct[0]?.params;

  void [conservative, directMessage, directParams];
}

// Inferred exports must also remain nameable during downstream declaration emit.
export const mappedRequests = [{ message: 'ready', params: [1] }].map((data) => LogRequest(data));
export const mappedDefaultRequests = [{ message: 'ready', params: [1] }].map((data) => Logs.LogRequest(data));
export const mappedSubpathRequests = [{ message: 'ready', params: [1] }].map((data) => RequestSubpath(data));

// Explicitly named constructed types retain their original completeness checks.
declare const inconsistent: ConstructedLogRequest<string, string, { level: string; params: number[] }>;
// @ts-expect-error Non-array explicit Params cannot form a logging envelope.
const inconsistentEnvelope: LoggingRequest = inconsistent;
// @ts-expect-error Mismatched input/payload types do not refine the level.
const inconsistentLevel: LogLevel = inconsistent.level;
// @ts-expect-error Mismatched input/payload types do not refine the timestamp.
const inconsistentTimestamp: number = inconsistent.timestamp;

// @ts-expect-error The callable form retains its one-argument direct-call arity.
LogRequest({ message: 'value' }, 1);
// @ts-expect-error An explicitly empty argument tuple still accepts no arguments.
LogRequest<unknown, unknown, []>({ message: 'value' });
void [inconsistentEnvelope, inconsistentLevel, inconsistentTimestamp];

// Required, optional, empty and spread tuples retain the factory's public generics.
type CompleteCallbackInput = { level: string; message: string; params: number[] };
const callbackInput: CompleteCallbackInput = { level: 'info', message: 'ready', params: [1] };

LogRequest();
LogRequest(undefined);
LogRequest(null);
LogRequest<string, number[]>();
LogRequest<unknown, unknown, []>();
const optionalArgs: [data?: CompleteCallbackInput] = Math.random() ? [callbackInput] : [];
const requiredArgs: [data: CompleteCallbackInput] = [callbackInput];
const nullableArgs: [data: CompleteCallbackInput | undefined] = [undefined];
const emptyArgs: [] = [];

LogRequest(...emptyArgs);
LogRequest<unknown, unknown, []>(...emptyArgs);
const optionalCall = LogRequest<unknown, number[], [data?: CompleteCallbackInput]>();

LogRequest<unknown, number[], [data?: CompleteCallbackInput]>(callbackInput);
LogRequest<unknown, number[], [data?: CompleteCallbackInput]>(undefined);
LogRequest<unknown, number[], [data?: CompleteCallbackInput]>(...optionalArgs);
const optionalSpread = LogRequest(...optionalArgs);
const requiredSpread: LoggingRequest = LogRequest(...requiredArgs);
const explicitRequired: LoggingRequest = LogRequest<unknown, number[], [data: CompleteCallbackInput]>(...requiredArgs);
const nullableCall = LogRequest<unknown, number[], [data: CompleteCallbackInput | undefined]>(undefined);

LogRequest<unknown, number[], [data: CompleteCallbackInput | undefined]>(...nullableArgs);
// @ts-expect-error A required tuple slot is still required when its value may be undefined.
LogRequest<unknown, number[], [data: CompleteCallbackInput | undefined]>();
// @ts-expect-error An omitted optional tuple cannot guarantee a complete record.
const optionalEnvelope: LoggingRequest = optionalCall;
// @ts-expect-error Optional spreads can omit data and must remain conservative.
const optionalSpreadEnvelope: LoggingRequest = optionalSpread;
// @ts-expect-error A required argument can still hold undefined and yield an incomplete record.
const nullableEnvelope: LoggingRequest = nullableCall;

void [requiredSpread, explicitRequired, optionalEnvelope, optionalSpreadEnvelope, nullableEnvelope];
