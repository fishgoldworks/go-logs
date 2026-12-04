import Logs, { Logger } from '../../index';
import type { LogFilter, LogHandler, LoggerOptions } from '../../index';
import LoggerEntry = require('../../src/Logger');

const filter: LogFilter = function (request) {
  return this.isLevelEnabled(request.level);
};

const handler: LogHandler = function (request) {
  this.getName();
  void request.message;
};

const filters = Object.freeze([filter]);
const handlers = Object.freeze([handler]);
const wrongFilter = (value: string) => value.length > 0;
const wrongHandler = (value: number) => {
  void value;
};

for (const Make of [Logger, Logs.Logger, LoggerEntry]) {
  new Make({ filters });
  new Make({ handlers });
  new Make({ filters, handlers });
  Make({ filters, handlers });

  // Existing explicitly typed mutable options keep their array operations.
  const options: LoggerOptions = { filters: [], handlers: [] };

  options.filters!.push(filter);
  options.handlers!.push(handler);
  new Make(options);

  // @ts-expect-error Readonly filters must still be predicates over logging records.
  new Make({ filters: Object.freeze([wrongFilter]) });
  // @ts-expect-error Readonly handlers must still accept logging records.
  new Make({ handlers: Object.freeze([wrongHandler]) });
  // @ts-expect-error Widening collection ownership must not widen level validation.
  new Make({ filters, handlers, level: null });
}
