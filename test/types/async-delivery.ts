import Logs, { Logger, LogConsumer, createOutputHandler, createAsyncDelivery } from '../../index';
import Focused = require('../../src/createAsyncDelivery');
const focusedNamed = Focused;

import { AsyncDelivery, AsyncDeliveryReport, AsyncDeliverySender, AsyncDeliveryAdmissionError } from '../../index';

async function publishLine(line: string): Promise<void> {
  void line;
}

const inferred = createAsyncDelivery(publishLine, { capacity: 100 });
const explicit = Focused<{ id: string }>(async (value) => {
  void value.id;
});
const ordinaryReturn = focusedNamed((value: number) => value + 1);
const namespace = Logs.createAsyncDelivery(publishLine, null);
const consumer: LogConsumer<string> = inferred.consume;
const output = createOutputHandler((request) => String(request.message), { consume: inferred.consume });
const logger = new Logger({ handlers: [output] });
const dispatched: boolean = logger.info('ready');
const completion: Promise<AsyncDeliveryReport> = inferred.drain();
const { consume, close, drain } = inferred;

consume.call({ unrelated: true }, 'line');
close();
drain();
explicit.consume({ id: '42' });
ordinaryReturn.consume(42);
const assignable: AsyncDelivery<string> = inferred;

createAsyncDelivery(publishLine, { capacity: undefined });
void [namespace, consumer, dispatched, completion, assignable];

// @ts-expect-error An inferred string sender rejects a numeric output.
inferred.consume(123);
// @ts-expect-error Formatter output and delivery input remain coupled.
createOutputHandler(() => 123, { consume: inferred.consume });
// @ts-expect-error The explicit structured sender rejects a wrong shape.
explicit.consume({ id: 123 });
// @ts-expect-error A sender must be callable.
createAsyncDelivery(null);
// @ts-expect-error Numeric strings are not declared capacity inputs.
createAsyncDelivery(publishLine, { capacity: '100' });
// @ts-expect-error No configurable overflow policy is supported.
createAsyncDelivery(publishLine, { overflow: 'throw' });
// @ts-expect-error Ordinary Logger operations remain synchronous booleans.
const loggingPromise: Promise<boolean> = logger.info('ready');
// @ts-expect-error Admission remains synchronous and returns no Promise.
const admissionPromise: Promise<void> = inferred.consume('line');

// @ts-expect-error A sender requiring a Logger receiver needs explicit binding.
createAsyncDelivery(function (this: Logger, value: string) {
  this.info(value);
});
createAsyncDelivery((value) => {
  // @ts-expect-error An unannotated unconstrained sender input stays unknown.
  return value.length;
});
declare const report: AsyncDeliveryReport;
// @ts-expect-error Report snapshots expose readonly counters.
report.failed = 0;
// @ts-expect-error A failure wrapper exposes its original reason readonly.
report.lastFailure!.reason = new Error('replacement');
// @ts-expect-error Stable adapter functions are not replaceable through the type.
inferred.consume = () => {};

void [loggingPromise, admissionPromise];

function forward<Output>(sender: AsyncDeliverySender<Output>): AsyncDelivery<Output> {
  return createAsyncDelivery(sender);
}

const forwarded = forward(publishLine);

forwarded.consume('retained string type');
// @ts-expect-error Generic forwarding retains the sender's input type.
forwarded.consume(42);
const acceptsUnknown = createAsyncDelivery((output: unknown) => {
  void output;
});
const safeNarrowerView: AsyncDelivery<string> = acceptsUnknown;
// @ts-expect-error A string-only consumer cannot safely accept arbitrary unknown outputs.
const unsafeWiderView: AsyncDelivery<unknown> = inferred;
const owner = { prefix: 'application' };

function needsOwner(this: typeof owner, line: string): void {
  void [this.prefix, line];
}

const bound = createAsyncDelivery(needsOwner.bind(owner));

bound.consume('bound receiver');
// @ts-expect-error Binding a sender does not erase its output-input type.
bound.consume(42);
if (report.lastFailure) {
  // @ts-expect-error A reason remains unknown until application code narrows it.
  void report.lastFailure.reason.message;
}

// @ts-expect-error The declared admission-code vocabulary is explicit.
const unsupportedCode: AsyncDeliveryAdmissionError['code'] = 'RETRY_LATER';

void [safeNarrowerView, unsafeWiderView, unsupportedCode];
