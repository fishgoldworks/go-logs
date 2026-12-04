import Logs, { LogRequest, LogRequestData, LoggingRequest, createMemoryHandler, consoleHandler } from '../../index';
import RequestSubpath = require('../../src/LogRequest');

const messageData = Math.random() ? { message: 'text' } : { message: 42 };
const paramsData = Math.random() ? { params: [1] } : { params: ['text'] };
const objectData = Math.random() ? { message: { text: 'hello' } } : { message: { code: 42 } };
const completeData = Math.random()
  ? { level: 'info', message: 'text', params: [1] }
  : { level: 300, message: 42, params: ['text'] };
const nullableData = Math.random() ? completeData : null;
const partialData = Math.random() ? completeData : { message: false };
const optionalParamsData = Math.random() ? { level: 'info', params: [1] } : { level: 'warn' };

for (const Request of [LogRequest, Logs.LogRequest, RequestSubpath]) {
  const constructed = new Request(messageData);
  const made = Request(messageData);
  const constructedMessage: string | number | undefined = constructed.message;
  const madeMessage: string | number | undefined = made.message;
  // @ts-expect-error A payload union cannot silently become any or one branch.
  const onlyString: string | undefined = constructed.message;

  // @ts-expect-error Payloads remain typed rather than any.
  made.message?.missingPayloadMethod();
  const parameterRecord = new Request(paramsData);
  const parameterFactory = Request(paramsData);
  const parameters: number[] | string[] | undefined = parameterRecord.params;
  const factoryParameters: number[] | string[] | undefined = parameterFactory.params;
  // @ts-expect-error Both parameter-array element types must survive.
  const onlyNumbers: number[] | undefined = parameterRecord.params;
  const objectRecord = new Request(objectData);
  const objectFactory = Request(objectData);
  const objectMessage: { text: string } | { code: number } | undefined = objectRecord.message;
  const factoryMessage: { text: string } | { code: number } | undefined = objectFactory.message;
  const complete = new Request(completeData);
  const factoryComplete = Request(completeData);
  const envelope: LoggingRequest = complete;
  const completeParams: number[] | string[] = complete.params;
  const completeMessage: number | string | undefined = factoryComplete.message;

  createMemoryHandler()(complete);
  consoleHandler(factoryComplete);
  const nullable = new Request(nullableData);
  const partial = Request(partialData);
  const optionalParams = new Request(optionalParamsData);
  const nullableMessage: string | number | undefined = nullable.message;
  const partialMessage: string | number | boolean | undefined = partial.message;
  const optionalParameters: number[] | undefined = optionalParams.params;

  // @ts-expect-error A nullable input can still create an incomplete record.
  createMemoryHandler()(nullable);
  // @ts-expect-error Partial union branches do not guarantee a complete envelope.
  consoleHandler(partial);
  // @ts-expect-error Missing parameters in one branch remain unsafe for handlers.
  createMemoryHandler()(optionalParams);
  const explicit = new Request<string | number, number[] | string[]>({ message: 42 });
  const explicitMessage: string | number | undefined = explicit.message;
  const explicitParams: number[] | string[] | undefined = explicit.params;

  // @ts-expect-error Explicit payload types continue validating their inputs.
  new Request<string, number[]>({ message: 42 });
  const explicitFactory = Request<string | number, number[] | string[]>(messageData);
  const factoryMessageUnion: string | number | undefined = explicitFactory.message;

  // @ts-expect-error Invalid fields in either union branch must remain rejected.
  new Request(Math.random() ? { message: 'valid' } : { level: false });
  // @ts-expect-error Factory validation still rejects invalid timestamp types.
  Request(Math.random() ? { message: 'valid' } : { timestamp: false });
  // @ts-expect-error Complete-envelope refinement preserves readonly fields.
  complete.params = [];
  const widened: LogRequestData<string | number, number[] | string[]> = completeData;

  // @ts-expect-error Widened optional data must not acquire envelope guarantees.
  consoleHandler(new Request(widened));
  void [constructedMessage, madeMessage, parameters, factoryParameters, objectMessage, factoryMessage];
  void [nullableMessage, partialMessage, optionalParameters, factoryMessageUnion];
  void [envelope, completeParams, completeMessage, explicitMessage, explicitParams, onlyString, onlyNumbers];
}

// Public inferred exports must remain nameable during declaration emission.
export const constructedUnion = new LogRequest(completeData);
export const factoryUnion = Logs.LogRequest(messageData);
export function constructSourceUnion() {
  return new RequestSubpath(paramsData);
}

// Constructor refinement must retain one signature usable as a generic base class.
class UnionRequest extends LogRequest<string | number, number[] | string[]> {
  getMessage() {
    const message: string | number | undefined = this.message;

    return message;
  }
}
new UnionRequest(messageData).getMessage();
const mapped: LogRequest[] = [messageData].map(LogRequest);

void mapped;
