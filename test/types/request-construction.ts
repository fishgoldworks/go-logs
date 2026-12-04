import Logs, {
  Logger,
  LogLevel,
  LogRequest,
  LogRequestData,
  LoggingRequest,
  consoleHandler,
  createMemoryHandler
} from '../../index';
import RequestSubpath = require('../../src/LogRequest');

// inferred, complete manual records satisfy the same envelope guarantees as logging records.
for (const Request of [LogRequest, Logs.LogRequest, RequestSubpath]) {
  const memory = createMemoryHandler();
  const built = new Request({ level: LogLevel.INFO, message: 'ready', params: [42] });
  const made = Request({ level: 'info', message: 'ready', params: [42], timestamp: new Date() });

  memory(built);
  memory(made);
  consoleHandler(built);
  const level: LogLevel = built.level;
  const params: number[] = built.params;
  const timestamp: number = built.timestamp;
  const message: string | undefined = built.message;
  const reused: LoggingRequest = Request(built);
  const copied: LoggingRequest = new Request(made);

  void [level, params, timestamp, message, reused, copied];
  // @ts-expect-error The refined result is not any.
  built.missingRecordField();
  // @ts-expect-error Parameter element types survive refinement.
  built.params.push('wrong element');
  // @ts-expect-error Field refinement must not remove readonly protection.
  built.level = LogLevel.WARN;
  // @ts-expect-error Missing level is still unsafe for record consumers.
  memory(new Request({ message: 'partial', params: [] }));
  // @ts-expect-error Missing params is still unsafe for record consumers.
  memory(new Request({ level: 'info', message: 'partial' }));
  // @ts-expect-error Null levels are preserved, not resolved to LogLevel.
  memory(new Request({ level: null, params: [] }));
  // @ts-expect-error Null timestamps are preserved, not converted to a number.
  memory(new Request({ level: 'info', params: [], timestamp: null }));
  // @ts-expect-error Arbitrary direct-construction params are not arrays.
  memory(new Request({ level: 'info', params: 'value' }));
  const uncertain: LogRequestData<string, number[]> = { level: 'info', message: 'x', params: [] };

  // @ts-expect-error Widened optional inputs do not prove a complete envelope.
  memory(new Request(uncertain));
  const nullable = Math.random() ? { level: 'info', params: [1] } : null;

  // @ts-expect-error A union that allows an empty request cannot be narrowed unconditionally.
  memory(new Request(nullable));
  for (const timestamp of [0, new Date(), '2026-01-01T00:00:00Z', undefined]) {
    memory(new Request({ level: 300, message: undefined, params: [], timestamp }));
  }

  const explicit = new Request<string, number[]>({ message: 'explicit', params: [1] });
  const explicitParams: number[] | undefined = explicit.params;

  void explicitParams;
}

// Existing extension and copy forms must continue compiling after constructor refinement.
class TaggedRequest extends LogRequest {
  tag() {
    return 'tagged';
  }
}
class StringRequest extends LogRequest<string, number[]> {
  text() {
    const value: string | undefined = this.message;

    return value;
  }
}
const tagged = new TaggedRequest({ message: 'hello' });
const strings = new StringRequest({ message: 'hello', params: [1] });

tagged.tag();
strings.text();
const sameTagged: TaggedRequest = LogRequest(tagged);
const sameStrings: StringRequest = RequestSubpath(strings);

class TaggedLogger extends Logger {
  tag() {
    return 'tagged';
  }
}

const sameLogger: TaggedLogger = Logs.Logger(new TaggedLogger());

void [sameTagged.tag(), sameStrings.text(), sameLogger.tag()];
const copiedTag = new LogRequest(tagged);
const lookalike = { ...tagged, applicationOnly: 42 };
const fromLookalike = LogRequest(lookalike);

// @ts-expect-error The constructor copies the base record fields.
copiedTag.tag();
// @ts-expect-error Structural lookalikes are normalized instead of reused.
void fromLookalike.applicationOnly;
const empty = new LogRequest();

new LogRequest(empty);
LogRequest(empty);
new LogRequest(null);
LogRequest(undefined);

// Explicit input generics must not claim a complete record when no data is supplied.
type CompleteInput = { level: string; params: number[] };
// @ts-expect-error An explicitly complete input type requires its value.
new LogRequest<unknown, number[], [data: CompleteInput]>();
// @ts-expect-error Undefined is not an explicitly complete input value.
LogRequest<unknown, number[], [data: CompleteInput]>(undefined);
const memory = createMemoryHandler();
const explicitNullable = new LogRequest<unknown, number[], [data: CompleteInput | null]>(null);

// @ts-expect-error Explicit nullable input types still permit incomplete records.
memory(explicitNullable);
const partialTimestamp = new LogRequest({ level: 'info', params: [1], timestamp: Math.random() ? 0 : null });

// @ts-expect-error A potentially null timestamp remains nullable.
memory(partialTimestamp);
const inputWithExtra = new LogRequest({ level: 'info', params: [], applicationOnly: 42 });

// @ts-expect-error Copying recognised fields does not copy arbitrary input fields.
void inputWithExtra.applicationOnly;

// Array callbacks may pass an index and array after the request input.
const mappedRequests = [{ message: 'ready' }].map(LogRequest);
const mappedRequest: LogRequest | undefined = mappedRequests[0];

void mappedRequest;
// @ts-expect-error Callback results retain the request shape.
mappedRequests[0]?.missingRecordField();
for (const Request of [Logs.LogRequest, RequestSubpath]) {
  const requests: LogRequest[] = [{ message: 'ready' }].map(Request);

  void requests;
}

// Preserve assignment to the pre-existing callable/constructable generic contracts.
const legacyFactory: <Message = unknown, Params = unknown>(
  data?: LogRequestData<Message, Params> | null
) => LogRequest<Message, Params> = LogRequest;
const legacyConstructor: new <Message = unknown, Params = unknown>(
  data?: LogRequestData<Message, Params> | null
) => LogRequest<Message, Params> = LogRequest;
const noArguments: ConstructorParameters<typeof LogRequest> = [];
const nullArgument: Parameters<typeof LogRequest> = [null];

legacyFactory({ message: 'compatible', params: [1] });
new legacyConstructor({ message: 'compatible', params: [1] });
void [noArguments, nullArgument];
