# go-logs record transformation and output formatting design proposal

Status: accepted design record, revision 4. Implementation authorized by the owner and present in the working tree. The [implementation plan](../plans/2026-11-08-transformers-output-handler.md), generated [API reference](../../API.md) and current verification evidence describe the implementation. The feasibility results and proposal-time assessments below are retained as historical design rationale; they are not a claim that an isolated declaration experiment executed this implementation. Publication remains unauthorized.

## 1. Recommendation and decision to make

Explore explicit record transformations at both logger and destination scope, with output formatting inside a destination helper. Keep filters as admission predicates, record transformations as structured data operations, and consumers as terminal application callbacks. Consumption need not perform I/O. A formatter produces an output value; it does not replace the event's message.

If this capability is justified, introduce the new pipeline alongside the retained message-formatting APIs, with an intentional breaking timestamp-field cleanup: a `transformers` logger option and registration methods, plus a distinct formatter-first `createOutputHandler(formatter, options)` helper. Preserve existing `setFormatter`, the logger `formatter` option, and `createHandler(handler, options)` with their current message-only semantics. A new helper avoids silently changing the existing `createHandler` API. Revision 2 moved the new output formatter into the first positional argument: the initial all-options-object factory has demonstrated inference/order problems, including on the supported TS 4.3.5 floor.

Revision 3 adopts the reviewed runtime-authoritative typing policy and explicit replacement-envelope own-property rules. The accepted record corrections separate replacement input from canonical downstream records, select full replacements, make logger names projectable with canonical nullish handling, retain the message-formatting compatibility route, and strengthen ownership/type/interaction tests. Revision 4 adopts the owner-selected names and the breaking `timeStamp` to `timestamp` migration in section 12, including a retired-own-field guard. These decisions were subsequently authorized for implementation by the owner; publication is a separate decision. The first review question remains whether the benefit warrants the additions at all. The current API already supports the representative application requirements through public wrappers. Clearer separation could improve ergonomics, but the earlier passing tests do not establish a need for this proposal. Retaining the current API is a valid review outcome.

## 2. Purpose and baseline

The established goal is:

> Provide a lightweight, reliable logging core with consistent records, useful core operations, and clear extension points. Users should be able to supply their own application-specific logic, formatting, filtering, output handling, and policies without modifying the library.

The baseline is the actual go-logs checkout at HEAD `e61de40993c4a65024dec07858c110cece6a388e` plus preserved uncommitted work, not HEAD alone. Its current candidate is version 2.0.0, MIT, with zero runtime dependencies. Candidate SHA256: `451bbdcf25e763d0e773f232b9163fee5ff6a14d1207dbae4a1349cb7b0328d4`. The review ZIP includes a fingerprinted source snapshot and the exact baseline archive.

Current contracts are in [index.d.ts](../../../index.d.ts), the [API reference](../../API.md), [Logger implementation](../../../src/Logger.js) and [createHandler implementation](../../../src/createHandler.js). The maintained [combined typed extension](../../../reviews/api-goal-fit/combined-extension.ts) and [JavaScript design scenarios](../../../reviews/api-goal-fit/extensions.cjs) show what the existing API can already do.

| Existing concept  | Actual current behavior                                                                                                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Global filters    | Ordered synchronous predicates before the global formatter. JavaScript uses truthiness; TypeScript requires boolean results.                                          |
| Global formatter  | Receives the record and replaces only `message`. Parameters, severity, timestamp and metadata survive.                                                                |
| Handler           | Synchronous record consumer. Ordinary return values are ignored; thenables are rejected.                                                                              |
| `createHandler`   | Applies local severity, filter and message formatter before its record consumer.                                                                                      |
| Callback receiver | The invoking logger is `this` during registered dispatch; helper contracts also support explicit receivers.                                                           |
| Logging boolean   | Synchronous dispatch completed and at least one registered handler was invoked. It is not a persistence acknowledgement or a count of destinations that wrote output. |
| Ownership         | Standard record fields are read-only; parameters and nested values are shared. Context containers are copied and shallow-frozen.                                      |

The implemented record and public constructor still use `timeStamp`. Every `timestamp` record shown below belongs to the proposed future schema, including records supplied to retained filters, handlers and message formatters.

The existing pipeline is severity admission, record creation, global filters, global message formatting, then registered handlers. A `createHandler` destination adds local severity, local filtering and local message formatting. Lazy factories run once after initial admission and configuration capture, before content filters.

## 3. Motivation and representative uses

The current formatter name can suggest final output formatting, although its result replaces only the message. Serializing a record into that message leaves original parameters alongside it; a handler that prints both can duplicate data. Message formatting also cannot replace parameters or context for every destination.

Three representative uses motivate a separate structured transformation stage:

1. Project a known application schema before every destination receives it. The application decides which message, parameter and context fields are safe.
2. Normalize a structured error once, then render readable text for console output and structured JSON for a collector.
3. Further restrict one destination's fields while retaining permitted diagnostic detail in another destination's history.

These uses are possible today with application wrappers. The proposal aims to give them a consistent place and ordering, rather than claim they are currently impossible.

Success would mean a thin application projection plus ordinary public callbacks, no copied dispatch loop, understandable data ownership, and a clear distinction between an event and its destination-specific representation.

## 4. Scope and constraints

The proposal covers synchronous global and local record transformations, destination output formatting, callback contracts, configuration, documentation, packaging and verification consequences.

It excludes built-in sanitization rules, arbitrary-object redaction, transport implementations, retries, asynchronous callbacks, queues, flush/close ownership, delivery acknowledgements, middleware continuation functions, configurable stage ordering and a new application event schema. A synchronous consumer may enqueue into an application-owned queue under the existing error policy.

Keep existing consumer runtime, browser and TypeScript support. Do not raise runtime requirements, introduce runtime dependencies, or make an optional native capability mandatory. New source, focused entries and readable/minified bundles must share the same behavior. Development-host requirements remain separate from consumer support.

No implicit JSON serialization, string conversion, deep cloning or deep freezing is added. Application-specific processing remains opt-in. An unconfigured transformation stage must not allocate a replacement record or sample another timestamp.

## 5. Alternatives considered

| Approach                                                                       | Advantages                                                                            | Costs and limitations                                                                            | Assessment                                               |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| Keep current API and executable wrappers                                       | Smallest surface; compatibility and current evidence retained                         | Structural processing has no named shared stage; message formatting terminology still needs care | Valid default if real adoption does not justify more API |
| Global transformations only, with destination output formatting                | Common normalization runs once; fewer ownership rules                                 | Local structural changes move into application wrappers or formatters                            | Reasonable for a deliberately canonical-record model     |
| Global and local transformations, with output formatting                       | Clear shared policy and destination adaptation; same callback contract at both scopes | More options, registration methods and ownership tests                                           | Recommended architecture if additions are accepted       |
| Generic middleware or one processor chain that can transform, drop and deliver | Maximum freedom and extensibility                                                     | Continuation/order/error semantics become harder; more complex types; duplicates roles           | Too broad for the stated lightweight goal                |

Global processing should establish the record available to every destination. Local processing should adapt that record for one destination. Local callbacks receive the globally processed record, never an additional raw-record argument supplied by the library.

## 6. Proposed API surface

The following names are owner-selected. `consume` replaces the earlier proposed `write`; `LogConsumer` replaces `LogWriter`. `transformers`/`LogTransformer` and the matching registration methods replace `transforms`/`LogTransform` and its methods. `timestamp` replaces the implemented `timeStamp` field in the proposed breaking release; no aliases are proposed. The preserved pre-implementation archive uses the earlier record spelling; the current implementation uses the selected names.

| Addition                                  | Meaning                                                                                               |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `LoggerOptions.transformers`              | Ordered array of global record transformations; absent or nullish means none                          |
| `logger.getAllTransformers()`             | Defensive copy of registered transformation functions                                                 |
| `logger.addTransformer(transformer)`      | Append one function; return `this`                                                                    |
| `logger.removeTransformer(transformer?)`  | Remove the first identical registration; absent/unmatched input is a no-op; return `this`             |
| `logger.clearTransformers()`              | Remove registrations for subsequent calls; return `this`                                              |
| Default-logger counterparts               | Match the existing static/default registration model and remain bound when destructured               |
| `createOutputHandler(formatter, options)` | Return an ordinary synchronous record handler with local controls, an output formatter and a consumer |
| New exported types                        | `LogReplacementInput`, `LogTransformer`, `LogOutputFormatter`, `LogConsumer`, `OutputHandlerOptions`  |

There are no new top-level callable transform-registration subpaths: follow the current registration-method convention rather than expose every method as a free function. `createOutputHandler` does receive root, focused CommonJS/ESM and source entries consistent with other owned helpers. All exported function identities must agree across the advertised entry points.

The first argument is the required synchronous output formatter. The second argument contains these options:

| Option         | Contract                                                                                                       |
| -------------- | -------------------------------------------------------------------------------------------------------------- |
| `level`        | Optional destination severity threshold, using the same validation and OFF behavior as current `createHandler` |
| `transformers` | Optional ordered array of local transformations; copied at helper creation                                     |
| `filter`       | Optional synchronous predicate; nullish means none                                                             |
| `consume`      | Required synchronous function receiving the output and the post-local-transformation record                    |

Require the first formatter argument explicitly, including `record => record` for an identity output. Keeping it outside the options object establishes output inference before consumer options are contextualized; changing property order inside options then has no effect on the tested output contract. This avoids an implicit output type and makes text versus structured output visible. Existing record handlers such as `createMemoryHandler()` still register directly without the new helper.

Read and validate helper options at creation, then capture them. Later mutations to the options object or transformers array do not reconfigure the returned function. Unknown options should follow the existing helper's permissive convention; the documentation must not imply that spelling mistakes are detected by JavaScript.

## 7. Pipeline and ordering

```mermaid
flowchart TD
    A[Severity admission] --> B[Capture configuration and create record]
    B --> C[Global transformers in registration order]
    C --> D[Global filters in registration order]
    D -->|accept| E[Existing global message formatter if configured]
    D -->|reject| X[Return false]
    E --> F[Each captured handler in registration order]
    F --> G[Output handler local severity]
    G --> H[Local transformers in configured order]
    H --> I[Local filter]
    I -->|accept| J[Output formatter]
    J --> K[consumer receives output and local record]
```

An ordinary handler consumes the shared record directly at the handler step. An existing `createHandler` keeps its current local message-formatting pipeline. The new output pipeline applies only inside `createOutputHandler`.

Global severity rejection skips payload creation, transformations, filters and output. Local severity rejection skips that destination's transformations, filter, formatter and consumer. Every rejecting filter stops only its applicable scope. A destination cannot recover an event rejected globally.

Global and local transformers run before their respective content filters so filters can inspect normalized fields. This deliberately spends transformation work on events later rejected by those filters. Severity remains the cheap early gate. A separate early-filter stage is not included.

Existing global message formatting occurs after the global filters, as today. Consequently output handlers receive its replacement message when it is configured. New examples should favor structured transformers and destination output formatters; migration must disclose the retained legacy stage. No implicit migration or automatic composition is performed.

### Configuration capture, lazy work and copies

Capture global transformers, filters, handlers, legacy formatter and bound name/context before a lazy factory runs, following the current snapshot model. Factory and callback changes to registration affect subsequent logging calls, including nested calls, but not the captured outer dispatch.

The factory still runs at most once and precedes content transformations and filters. Adding transformers does not make `isEnabled` evaluate them: it remains severity-only.

An entirely empty pipeline with no transformers, filters, legacy formatter or handlers still returns false without constructing a record. A configured transform is an observer like an existing configured filter/formatter: it runs after severity acceptance even if there are no handlers, and the final logging result is false. This choice preserves the established configured-callback model rather than silently skipping callbacks.

Logger copies and `withContext` copy registration arrays independently while sharing callback function objects. A helper's own transform snapshot is fixed at its creation. Stateful callback closures remain application-owned.

## 8. Record transformation contract

Choose one full-replacement protocol. A transform receives a normalized record, returns that same record or replacement input, and the next callback receives a normalized record. Separate the input type from `LoggingRequest`:

```ts
interface LogReplacementInput {
  readonly message: unknown;
  readonly level: Level;
  readonly params: unknown[];
  readonly timestamp: number;
  readonly loggerName?: string | null | undefined;
  readonly context?: object | null | undefined;
}

type LogTransformer<Receiver = Logger> = (this: Receiver, request: LoggingRequest) => LogReplacementInput;
```

`LoggingRequest` already satisfies this replacement-input shape, so identity returns need no separate union. Its existing downstream guarantees remain unchanged: normalized context is never null, the resolved level is a Level and params is an array. A named domain context interface is valid raw context input without needing an index signature; runtime normalization still requires a plain object. TypeScript cannot prove plainness, own properties, finite numbers or object identity.

Severity and timestamp remain core-owned identity because admission has already happened and event creation time must survive processing. `loggerName` is projectable metadata: a transform may retain, remove or replace it. That changes the event record, not `logger.getName()` or future logger configuration.

| Replacement field      | Omission or nullish input                                        | Other accepted input                                                         |
| ---------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `message`              | Own property required; explicit undefined is a valid message     | Any ordinary payload value                                                   |
| `params`               | Own array property required; omission/null/undefined are invalid | Array, retained by reference                                                 |
| `level`                | Own property required                                            | Same Level object as the admitted event                                      |
| `timestamp`            | Own property required                                            | Same epoch-millisecond number, compared with Object.is                       |
| `context`              | Omitted, null or undefined removes context                       | Plain object, including an empty object; copied and shallow-frozen           |
| `loggerName`           | Omitted, null or undefined normalizes to absence                 | String, including an empty string; no implicit coercion in this new protocol |
| Application annotation | Omission removes the annotation                                  | Copy the returned own descriptor; standard fields cannot be overridden       |

The replacement-input name rule is deliberately stricter than the existing public constructor's string conversion. The public constructor retains its current value/default/coercion semantics apart from the breaking timestamp-key migration and retired-own-field guard in section 12. Canonical optional-name semantics replace the first draft's exact-presence invariant: `{ loggerName: undefined }` is not rejected merely because the input had no name.

Runtime rules:

1. Call each transform once in order with the existing receiver convention. Reject thenables with existing synchronous-result handling. Null/undefined, primitive and partial results are TypeErrors; rejection belongs in a filter.
2. Returning the input preserves identity. This is the no-replacement path, not permission to mutate shared payloads or a promise to canonicalize direct structural inputs.
3. A different result must be a complete plain structural replacement or a complete LogRequest satisfying the table above. Capture its own standard and annotation descriptors under the protocol below, read captured standard values once in the specified order, then validate and canonicalize. Missing optional own properties never fall back to prototypes or prior metadata. Accessor/proxy errors propagate unchanged.
4. Compare level and timestamp against the event's captured provenance. A changed value throws TypeError before any later pipeline callback. Do not re-resolve a replacement severity or default/resample a missing timestamp.
5. Build from captured values and returned annotation descriptors. Do not first validate a user object and then pass that same object to a constructor that reads its getters again. Public constructor defaults for partial input are not replacement validation.
6. A different valid result normalizes into a fresh canonical LogRequest with protected standard fields; identity with the callback's returned object is not promised. Preserve unchanged payload references and internally owned context snapshots. Normalize newly supplied context using the existing shallow-copy/freeze policy, without another clock sample.
7. Copy only the application's own annotation descriptors present on the result, including symbols under the existing contract. Never restore omitted input annotations. The current `replaceMessage` helper's annotation preservation is correct for message formatting and must not be reused blindly for full replacement.

Every local pipeline starts from the shared post-global record. A local replacement remains local; later destinations receive the shared record. Full replacement permits allowlist projection and annotation removal without a second patch/removal protocol.

Nested values remain shared unless the application copies/projects them. Transforms must not mutate the input, its params array or nested shared objects. Preserved accessor descriptors can still close over mutable or private state; descriptor preservation is not an inert snapshot or a privacy guarantee. Callbacks are trusted code and can reintroduce values through closures.

### Replacement envelope own-property and read rules

These rules apply to a different replacement result. The existing synchronous-result/thenable check happens first. The same-record identity path does not newly normalize the record. The protocol describes replacement-envelope field reads, not proxy descriptor traps, the earlier then lookup, nested context copying or application payload reads.

1. After the result-kind check and before standard descriptor capture, inspect whether the different replacement has an own `timeStamp` descriptor. If present, throw TypeError without invoking that descriptor's getter, even when `timestamp` is also present. Inherited `timeStamp` is ignored. This reserves the retired top-level envelope key; nested payload/context fields are unaffected. Then capture own standard property descriptors in this fixed order: `message`, `params`, `level`, `timestamp`, `loggerName`, `context`. Capture the returned own string/symbol annotation descriptors before invoking any standard-field getter. Inherited properties and annotations are excluded. Use the existing compatible native helpers; do not add a mandatory native capability.
2. Require own descriptors for message, params, level and timestamp. A missing or inherited required field produces TypeError before invoking any standard-field getter. Nonenumerable own standard fields still count as present.
3. Read the captured standard descriptors in the same fixed order, skipping absent optional fields. For a data descriptor, use its captured value. For an accessor, invoke its captured getter exactly once with the replacement result as `this`; an accessor without a getter yields undefined. Never fetch a standard value through an ordinary lookup that can fall back to a prototype.
4. After capturing all present standard values, validate and normalize them. Optional name/context absence, own undefined or own null all canonicalize to no own metadata field. Empty string name and empty plain context object stay present. These optional values replace rather than inherit/merge prior record metadata.
5. A descriptor trap or getter throw propagates unchanged and stops remaining operations. Definitions added, deleted or replaced after descriptor capture do not substitute fields for this replacement. A getter can still observe external mutable state; data references and nested objects are not deep snapshots.
6. Copy only captured returned own annotation descriptors, without invoking annotation getters or restoring omitted input annotations. Their getters remain live when later application code accesses them. The existing own-enumerable context-container copying policy stays unchanged; this protocol does not redefine nested context copying.

Inherited optional getters must not be invoked just because context/name is absent. Reentrant field/context getters must retain the outer registration snapshot. The review packet includes `feasibility/own-property-contract.json` with 24 specified runtime acceptance cases. At proposal review it was a specification inventory rather than executed normalization tests. The implementation now has a runtime validator and maintained regression suites; the original inventory alone is not execution evidence.

### Direct helper calls

A direct call requires a complete valid LoggingRequest-shaped input. The helper does not silently canonicalize the initial input. Logger-created inputs have protected fields; a user-supplied structural input can have writable fields. Identity returns preserve that input's identity and do not add field protection. New replacement results are normalized under the rules above.

The nonmutation precondition applies equally to structural inputs. A caller wanting canonical input should construct a complete public LogRequest first. The helper does not promise early validation of every malformed structural input before a user filter/formatter accesses it. Test direct structural inputs, canonical inputs, no-change returns and normalized replacements separately.

## 9. Output formatting and consumption

```ts
type LogOutputFormatter<Output, Receiver = Logger> = (this: Receiver, request: LoggingRequest) => Output;

type LogConsumer<Output, Receiver = Logger> = (this: Receiver, output: Output, request: LoggingRequest) => void;
```

A formatter sees the destination's final structured record. Its result is passed unchanged to its consumer; it is never assigned to `record.message`. Text, arrays, structured objects and intentional undefined outputs are valid if the consumer accepts them. Thenables are rejected. There is no automatic string conversion or JSON serialization.

`consume` is the terminal callback: it may store output, count events, notify synchronous application code, deliberately discard a value, or enqueue into an application-owned queue. No external write is required. It is distinct from a transformer, which must return a record for later stages.

The output consumer performs an application-defined action; consumption implies no destruction, removal from history, ownership transfer or delivery acknowledgement. A handler owns the full destination pipeline; its output consumer is the terminal callback.

The consumer's second argument is that same final local record, not a raw pre-transformation record. This supports severity-based console routing and metadata access without embedding metadata into every output representation. A consumer needing only output should use an explicit one-argument adapter, for example `consume: text => { console.log(text); }`. Passing `console.log` directly can consume both arguments, duplicate output, and reveal record fields omitted by the formatter. Omitting a field from rendered output does not remove it from the record passed to the consumer. Use a record transform when the consumer must not receive the field.

Consumer ordinary return values do not affect dispatch and are ignored. Returned thenables are rejected and observed consistently with current callback contracts. Formatter, transformation, filter and consumer exceptions propagate unchanged and stop later callbacks. There is no rollback of earlier writes. Separate destination data pipelines are not independent failure domains: an earlier failure still prevents later handlers unless the complete destination is explicitly isolated. Failure isolation remains an explicit wrapper around the complete destination handler; reporter failures retain the documented propagation behavior.

Registered helper callbacks receive the invoking logger as `this`. Directly invoked helpers preserve an explicitly supplied receiver. Keep the existing distinction between receiver-dependent callbacks and receiver-free or bound callbacks in TypeScript. This is an author choice for consistency; an explicit context argument is a legitimate alternative for review, not a second simultaneous convention in this proposal.

`log()` and `logLazy()` retain their current booleans. Invoking an output-handler wrapper counts as invoking a registered handler even when local rules reject it. True does not acknowledge formatting, an actual consume, persistence, successful enqueue delivery or all destinations accepting the event.

## 10. Worked example of the proposed API

This example illustrates the accepted functions. The current generated API reference owns the maintained executable application examples. The projection handles a deliberately known checkout schema. It is not an arbitrary-object sanitizer.

```js
const { Logger, Level, createOutputHandler, createMemoryHandler } = require('go-logs');

const history = createMemoryHandler({ capacity: 20 });
const structuredLines = [];
const publicLines = [];

function projectCheckout(request) {
  const checkout = request.params[0];
  if (!checkout || typeof checkout !== 'object') {
    throw new TypeError('Expected a checkout payload');
  }
  const orderId = checkout.orderId;
  const reason = checkout.reason;
  if (typeof orderId !== 'string' || typeof reason !== 'string') {
    throw new TypeError('Expected string orderId and reason');
  }
  return {
    level: request.level,
    timestamp: request.timestamp,
    loggerName: 'public-checkout',
    message: 'checkout_failed',
    params: [{ orderId, reason }],
    context: { requestId: request.context.requestId, service: 'checkout' }
  };
}

function omitPublicReason(request) {
  const checkout = request.params[0];
  return Object.assign({}, request, { params: [{ orderId: checkout.orderId }] });
}

const logger = new Logger({
  name: 'checkout',
  level: Level.INFO,
  context: { requestId: 'REQ-42', sessionToken: 'PRIVATE-SESSION' },
  transformers: [projectCheckout],
  filters: [(request) => request.params[0].orderId !== 'TEST-ORDER'],
  handlers: [
    history,
    createOutputHandler((request) => `[${request.level.name}] ${request.message} ${request.params[0].orderId}`, {
      level: Level.WARN,
      transformers: [omitPublicReason],
      filter: (request) => request.context.service === 'checkout',
      consume: (text) => {
        publicLines.push(text);
      }
    }),
    createOutputHandler(
      (request) =>
        JSON.stringify({
          timestamp: request.timestamp,
          severity: request.level.name,
          name: request.loggerName,
          context: request.context,
          message: request.message,
          params: request.params
        }),
      {
        consume: (json) => {
          structuredLines.push(json);
        }
      }
    )
  ]
});

const checkout = { orderId: 'ORD-42', reason: 'declined', cardNumber: 'PRIVATE-CARD' };
logger.error('Private internal message', checkout);
checkout.reason = 'changed later';
```

Expected behavior if implemented:

- Global projection excludes the original message, session token and card number before history or an output handler receives the record.
- The projection carries severity/time, replaces the record name with a public label and omits unlisted annotations. The logger configuration still has name `checkout`.
- History and structured JSON retain the projected reason `declined`, independently of the later input mutation because the projection copied primitive fields into a new object.
- Public output contains `[error] checkout_failed ORD-42`; its local record excludes reason. Other destinations still receive their shared projected record with reason.
- The global filter rejects `TEST-ORDER` for every destination after projection. A local filter can reject only its own destination.
- An identity formatter can forward the whole structured record to a consumer; using the ordinary memory handler directly requires no formatter or new helper.

A later filter cannot protect an earlier transform. This example checks payload shape before projection and intentionally throws on malformed/mixed event shapes. It is configured for a checkout-specific logger with bound request context; a mixed-purpose logger needs a projection covering each admitted shape. No early-filter API is added.

This example avoids a transport so it does not imply a queue, durability or asynchronous consumer contract. A real console consumer can use its second record argument to choose the native console method.

## 11. Accepted typing policy and declaration-only checks

Preserve existing LogFilter, LogHandler and message-only LogFormatter callback semantics. LoggingRequest and the public record-input types adopt `timestamp` in the proposed breaking schema. The raw LogReplacementInput remains separate. The formatter stays the first required argument; the second argument contains:

```ts
interface OutputHandlerOptions<Output, Receiver = Logger> {
  level?: LevelInput | undefined;
  transformers?: readonly LogTransformer<Receiver>[] | null | undefined;
  filter?: LogFilter<Receiver> | null | undefined;
  consume: LogConsumer<Output, Receiver>;
}
```

### Accepted policy

TypeScript checks callback arguments, complete replacement-input shape, formatter-to-consumer output relationships and receiver requirements. Ordinary generic adapters must compose using public types without consumer casts, private proof markers or exposed internal guard conditions. Runtime validation is authoritative for the synchronous-result contract. Universal static rejection of async, overloaded, erased or optional-then callback shapes is not an acceptance requirement.

The declaration prototype removes the Sync intersections and their unused helpers, retaining output coupling, callback constraints, receiver calculation and the two formatter-first overloads. No output type is weakened to any/unknown, no call form or overload family is added, and no compiler floor is raised. Factory internals are still a draft, not shipped declarations.

The following ordinary wrapper is now a required, passing use case, including when Output is unconstrained or the receiver is generic:

```ts
function wrap<Output extends string>(formatter: LogOutputFormatter<Output>, options: OutputHandlerOptions<Output>) {
  return createOutputHandler(formatter, options);
}
```

Directly typed async transformers and filters still fail naturally when their returns cannot satisfy replacement input or boolean contracts. Output formatters and consumers can now accept some async/thenable signatures statically; that does not make asynchronous results supported. Every relevant runtime boundary must reject a returned Promise/thenable, observe unsupported asynchronous results under the existing policy, preserve original errors and avoid passing an invalid result downstream. Already-started asynchronous work cannot be undone by rejection. A Promise nested in ordinary application data is not automatically a stage result.

### Fresh declaration results

The packet contains the exact `feasibility/candidate.d.ts`, portable runners, cases, policy mapping and historical strict artifacts. All checks are noEmit. Each fresh consumer starts from the unchanged exact baseline candidate, then overlays only its isolated `index.d.ts` using `feasibility/proposed-core.d.ts`: an exact, hash-checked `timeStamp` to `timestamp` substitution. `candidate.d.ts` supplies the new helper/types and declaration-only global option/instance/static method augmentation. This models the future record schema without editing shipped declarations or executing proposed functions. It does not test an installed implementation of the new API. Overlay source/hash provenance is included.

| Compiler | Checked module/resolution combinations              |
| -------- | --------------------------------------------------- |
| 4.3.5    | CommonJS + legacy Node; ESNext + legacy Node        |
| 4.7.2    | Both legacy combinations; Node16; NodeNext          |
| 5.0.2    | Both legacy combinations; Node16; NodeNext; Bundler |
| 5.8.3    | Both legacy combinations; Node16; NodeNext; Bundler |

There are 16 combinations. Strict/noUncheckedIndexedAccess/noEmit and skipLibCheck false are used; exact optional properties are enabled where supported.

- 82 required declaration cases produce 1,312 matching observations: the prior 70 cases with the selected identifiers substituted, plus 12 naming/schema cases for timestamp access/input, retired types/options/methods, global transformer configuration and instance/static/destructured registration.
- The four forwarding gates also pass as a separate subset, producing 64 observations. This subset is not added to the unique case total.
- Twelve compiler-accepted runtime-obligation cases produce 192 matching compile observations: ten previous async/thenable cases plus two generic constructor calls containing the retired own `timeStamp` key, alone or alongside `timestamp`. The constructor's structural generic can admit these extra properties; types do not enforce their rejection. This proves compile classification only. Synchronous-result and migration rejection remain unimplemented runtime work. The unique total is 94 cases and 1,504 observations; the forwarding subset is not added again.

The 82 required cases cover raw context/name inputs, unchanged normalized guarantees, precise inferred text/structured/array/falsy output, property order, reused options, deliberate output unions, wrong/narrow consumers, receiver-free/bound/custom receivers, optional/union receiver contributions, explicit generic handler returns, custom/void receiver adapters and typed call-site errors. Negative cases require targeted diagnostic codes; outside-declaration or unexpected diagnostics fail the run. An unrelated failure sharing an allowed code is not automatically distinguishable, so positive counterparts and mutation controls remain important.

### Explicit change from the strict prototype

`POLICY-CHANGES.md` records the inherited async policy changes and the selected naming/schema migration. Historical revision 3 inputs retain their original names and expectations; they are not current contracts. Original strict declarations, cases, six-case gates and unsuccessful/preceding evidence are preserved unchanged under historical paths. The original expectations are not rewritten in that historical record.

The eight moved concrete cases retain their historical IDs: async-formatter, async-writer, async-writer-predeclared, thenable-formatter, thenable-writer, async-return-union, optional-async-writer and known-async-reused-options. Their source bodies now use `consume`. They compile and require runtime checking of any returned thenable. The two overloaded-async cases move from impossible-to-promise static rejection gates to the same runtime obligation. The four generic-forwarding cases remain required usability and now pass.

Static checking still cannot prove own-property presence, finite/preserved time, original Level identity, plain context, descriptor safety or nonmutation. Unknown/object/void/any erasure, optional or union then properties and overload order can conceal an asynchronous value. Runtime checks must handle actual values. Types do not sandbox trusted application code.

`Parameters<typeof createOutputHandler>` does not perfectly preserve output correlation, and a single explicit factory type argument is not supported by this prototype. Use the public formatter/options types and annotate the formatter output when needed; perfect reflection and extra convenience forms are not acceptance gates. No new overload maze, floor change or internal-proof annotation is justified for those conveniences.

This bounded declaration result addresses the previous generic-composition blocker under the accepted policy. It checks selected new logger registration/global-option declarations through module augmentation, but not their runtime integration. It does not validate complete generated public declarations, root/focused packaging, emitted proposed code, runtime normalization/migration guards, actual Node/browser behavior, performance or release readiness. Those remain future implementation acceptance checks.

## 12. Compatibility and migration

This proposal intentionally breaks the record-field spelling. The current baseline uses `timeStamp`; the future public constructor input, canonical records, `LogRequestData`/`LoggingRequest`, callback records, full replacement inputs and canonical JSON envelope use `timestamp`. The value remains epoch milliseconds, with the same constructor value semantics and event-provenance rules. There is no dual field or old-name alias. Migrate direct property access, destructuring, constructor data, projections, serializers, persisted-record readers, fixtures and user declarations together. Retained message formatters, filters and handlers also receive the renamed schema.

| Earlier spelling                                                         | Selected proposed spelling                                                       |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `write` / `LogWriter`                                                    | `consume` / `LogConsumer`                                                        |
| `transforms` / `LogTransform`                                            | `transformers` / `LogTransformer`                                                |
| `getAllTransforms`, `addTransform`, `removeTransform`, `clearTransforms` | `getAllTransformers`, `addTransformer`, `removeTransformer`, `clearTransformers` |
| Implemented `timeStamp` record/input key                                 | `timestamp`                                                                      |

The first three rows replace unimplemented proposal names. The timestamp row changes existing consumer contracts and serialized canonical records. This is not an additive release. No package version is selected or changed by this document task.

At the future public `LogRequest` input boundary and for a different full replacement result, reserve a top-level own `timeStamp`: inspect its descriptor and throw TypeError if present, whether alone or alongside `timestamp`, without invoking its getter. Do this before defaulting the clock or reading standard values. For replacement results, the existing synchronous-result and allowed-kind checks run first; for public construction, the existing object/nullish input-kind check runs first, without adding a synchronous-result check to constructor data. A descriptor/proxy trap error propagates unchanged. Inherited old keys do not supply time and are ignored; omission of both keys retains the constructor's existing clock default. Do not silently reinterpret stale input as a new event. An own `timestamp: undefined` retains the existing constructor clock default. Nested payload/context keys are application data and are not reserved. A same-record return is the non-normalizing identity path for a valid current-schema, nonmutated input; adding retired fields violates that precondition. Direct helpers do not promise eager validation of arbitrary malformed structural inputs.

The new `consume` option is required, so an old `write`-only helper call fails when requested. Unknown helper/logger options otherwise retain the existing permissive policy: a stale `transforms` property is not an alias and may be ignored by JavaScript. Document and test that migration rather than promise universal spelling detection. TypeScript's excess-property checking is helpful but is not a runtime schema validator.

Keep the current `setFormatter`, logger `formatter` and `createHandler` message-only semantics and established ordering, identity, booleans, receivers, errors and callback timing except for the explicit record schema migration and configured new stages. An unrecognized-option audit is necessary because new options change behavior for callers that previously supplied similarly named ignored fields. Do not reinterpret existing message formatting as output rendering or remove these retained APIs in this proposal.

Teach the structured/output distinction before combinations. A legacy formatter can already have serialized or replaced the message before an output formatter sees it; migration is deliberate and never automatic. A future decision to remove legacy message formatting is separate from these selected names.

For Node, browser and TypeScript compatibility, retain the current supported policy and test its actual floors. Adding function entry points means checking root/focused function identity, CommonJS fallback resolution, native ESM default/named bindings, `.d.ts` and `.d.mts`, source entries, browser globals and readable/minified bundles. New imports must remain safe under the documented absence of optional native APIs, before fresh module load. Missing constructors and missing methods require separate cases. The proposal does not require any new native capability.

## 13. Validation plan before accepting an implementation

The existing suite validates the current implementation. It cannot validate any proposed stage until those stages exist. The following are acceptance criteria, not current passing results.

| Area                      | Required meaningful checks                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Timestamp migration       | New public/core input and record keys; canonical JSON only uses `timestamp`; old own key alone/both rejected before clock/default/getter reads; inherited old key ignored; constructor omission/explicit-undefined semantics retained; no aliases; user serializers and retained callbacks migrated across source/root/focused/readable/minified formats                                                    |
| Ordering                  | Trace global/local transformers, filters, retained legacy formatter, rendering and writing; multiple destinations and rejection at each scope                                                                                                                                                                                                                                                               |
| Transformation validation | Same-record identity; complete replacements; partial/null/primitive/thenable rejection; level/timestamp changes; projectable names (absent/undefined/null/empty/string); context removal (absent/undefined/null/empty/object); array validation; getters/proxies; symbol and nonenumerable annotation descriptors; deliberate symbol/nonenumerable annotation removal followed by legacy message formatting |
| Ownership                 | Original input unchanged; no local replacement reaching another destination; unchanged references preserved; changed nested fields explicitly copied; mutation limitations demonstrated                                                                                                                                                                                                                     |
| Admission and lazy work   | Severity skips; lazy factory at most once; transform-before-filter; no-observer clock/allocation behavior; configured-transform/no-handler behavior; `isEnabled` remains severity-only                                                                                                                                                                                                                      |
| Reentrancy                | Add/remove/clear during callbacks and lazy factories; nested logging; stable outer snapshots including replacement/context getters that log reentrantly; independent copied/scoped arrays; shared callback state disclosed                                                                                                                                                                                  |
| Output                    | Text and structured output; identity formatter; false/0/empty string/null/undefined/array outputs; variadic versus explicit output-only consumers; exact output identity; post-local record passed to consumer; original message/params unaffected by rendering                                                                                                                                             |
| Errors                    | Original exception identity at every stage; later handlers stop; earlier writes remain; explicit isolation encloses the whole destination; async result rejection observed exactly once                                                                                                                                                                                                                     |
| TypeScript                | Accepted and rejected examples plus combined typed fixture; output inference and receiver inference with generic adapters, typed call-site controls, reordered callbacks and reused options; compiler-accepted async signatures separately recorded as runtime obligations; supported compiler floors and module modes; emitted code execution                                                              |
| Optional APIs             | Remove independent APIs/methods before fresh imports, then meaningful combinations; source/root/focused/bundle/minified; unrelated calls and native-present behavior                                                                                                                                                                                                                                        |
| Packaging                 | New helper entries, declarations, function identity, native dependency inventory, source maps, exact archive inventory, lifecycle and installed consumers                                                                                                                                                                                                                                                   |
| Runtime/browser           | Actual supported Node floors and modern hosts; actual current required browser engines; required Linux/Windows release platforms                                                                                                                                                                                                                                                                            |
| Performance               | Measure helper construction separately from invocation; compare equivalent work on unchanged empty/disabled paths, normal dispatch without transformers, identity transformers, replacement transformers and multiple local destinations; clock counts and allocation/import footprint; no invented numerical budget                                                                                        |

Negative controls should deliberately remove global projection, share local replacements across destinations, move a filter to the wrong side of transformation, return formatter output as the message, widen a consumer mismatch, remove thenable validation and break snapshot capture, restore omitted annotations, read a required getter twice, treat undefined context as keep, pass the pre-local record to the consumer, spread array output or resample the clock. Relevant tests must fail for the intended reason, with compilable controls where testing runtime behavior.

Compare workloads doing equivalent work; an eager application wrapper versus a severity-gated transform would bias the result. Keep import/bundle size, allocation and retained memory distinct. No cache, pool, dependency or deep cloning is justified by the prototype.

Integrate maintained regressions into ordinary verification and release commands, not only this review packet's diagnostic runner. Re-run the complete required gate against the exact resulting archive. Record line/branch/function coverage separately and explain gaps; neither 100% coverage nor simulated API absence proves historical browser compatibility. Do not claim a particular Safari device or unexecuted hosted job from a modern engine test.

## 14. Delivery sequence and implementation status

The sequence below records the original implementation gates. The owner has now authorized implementation; see the linked implementation plan for execution status.

1. Review revision 4, the selected breaking names, accepted typing policy, retired-own-field rule and bounded declaration evidence. Assign the breaking release version during implementation planning. Confirm the proposed runtime implementation scope before any product changes.
2. Write the implementation plan, public contracts and meaningful failing regressions before product changes.
3. Add record validation/normalization and global registration using existing capture/context helpers.
4. Add the local pipeline and output helper; preserve the current helper's behavior and make no transport additions.
5. Complete declaration inference, emitted consumers, generated entry points, docs/templates and migration examples.
6. Run focused negative controls, the normal full gate, actual supported runtimes/platforms/browsers, and independent code review. Review the exact candidate and publish only under separate explicit authorization.

Each step should preserve unrelated work and remain reviewable. The owner authorized implementation separately; receiving this design record does not authorize publication. The existing release stage does not advance from creating a design document.

## 15. Open questions for the external reviewer

Rank concerns by concrete consequence and provide a realistic example. Challenge the recommendation rather than assume new APIs are desirable.

1. Is there sufficient real benefit over the existing wrappers to add transformers and another helper? Would better terminology/documentation deliver most of it?
2. Is supporting both scopes worth the API and ownership cost? Which realistic destination adaptation is awkward with global-only processing?
3. Does the selected full replacement-input protocol correctly distinguish raw context/name input from normalized records, preserve severity/time, and remove omitted annotations? Challenge it with a concrete counterexample rather than silently adding a second patch protocol.
4. Is transform-before-filter the right fixed order? Does the retained legacy message formatter make the combined design too difficult to teach?
5. Does the selected breaking `timestamp` migration cover constructor inputs, stored records and retained callbacks safely, including structurally accepted old keys? Are the reserved-own-key and clock rules precise enough?
6. Should a consumer receive the structured record as a second argument? Does that preserve useful severity routing without making output ownership misleading?
7. Does the accepted runtime-authoritative typing policy retain useful generic composition and precise output/receiver checking across the supported floors? Challenge the tested call-site controls without demanding universal static async rejection or perfect Parameters reflection.
8. Do configured transformers with no handlers, retained dispatch booleans, same-record identity and shallow ownership give the least surprising behavior?
9. Are the proposed validation, error handling, optional-API tests and negative controls sufficient? What concrete counterexample is missing?
10. Which parts should be removed, deferred or moved into an optional helper to better serve the lightweight goal?

Return one of: keep the current API; accept this direction with specified changes; or propose a smaller alternative. Separate defects, compatibility breaks, usability trade-offs and personal naming preferences. No implementation or publication decision should be inferred from this review request.

## 16. References and evidence boundaries

The source snapshot and current archive are authoritative for baseline behavior. The existing design fixtures demonstrate representative extension uses of that baseline; they do not execute the proposed API. Historical verification evidence in the packet is labeled accordingly. Isolated declaration-only prototypes were compared in revision 2 and checked under the explicitly accepted policy in revision 3 and the owner-selected breaking naming/schema preview in revision 4. No runtime prototype, shipped declaration change or product implementation was produced. Baseline runtime tests do not validate the proposal.

External precedents provide comparison, not a requirement to imitate them. [structlog processors](https://www.structlog.org/en/stable/processors.html) chain event processing and use a final rendering/adaptation step. [Python logging](https://docs.python.org/3/library/logging.html#filter-objects) supports handler-local replacement records to avoid affecting other handlers. The go-logs recommendation is an independent design judgment based on its stated goal and existing contracts.
