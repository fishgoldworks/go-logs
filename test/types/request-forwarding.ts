import Logs, { LogRequest, LogRequestData, LoggingRequest } from '../../index';
import RequestSubpath = require('../../src/LogRequest');

// Existing third-generic tuple forwarding must work while Args is unresolved.
export function forward<Message, Params, Args extends [data?: LogRequestData<Message, Params> | null | undefined]>(
  ...args: Args
) {
  return LogRequest<Message, Params, Args>(...args);
}

export function forwardDefault<
  Message,
  Params,
  Args extends [data?: LogRequestData<Message, Params> | null | undefined]
>(...args: Args) {
  return Logs.LogRequest<Message, Params, Args>(...args);
}

export function forwardFocused<
  Message,
  Params,
  Args extends [data?: LogRequestData<Message, Params> | null | undefined]
>(...args: Args) {
  return RequestSubpath<Message, Params, Args>(...args);
}

const input = { level: 'info', message: 'forwarded', params: [1] };
const request: LoggingRequest = forward(input);
const precise = forwardDefault(input);
const payload: string | undefined = precise.message;
const params: number[] = precise.params;
const focused: LoggingRequest = forwardFocused(input);

forward();
forward(undefined);
forward(null);
forward<string, number[], []>();
const optionalArgs: [data?: typeof input] = Math.random() ? [input] : [];
const optional = forward(...optionalArgs);
// @ts-expect-error Forwarding an optional tuple cannot promise a complete record.
const incomplete: LoggingRequest = optional;

// @ts-expect-error Invalid forwarded fields must still be rejected.
forward({ level: false });
void [request, payload, params, focused, incomplete];
