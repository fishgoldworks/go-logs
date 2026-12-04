'use strict';

const LogRequest = require('../LogRequest');
const initializeRequest = require('./initializeRequest');
const rejectRetiredTimestamp = require('./rejectRetiredTimestamp');
const { isPlainObject, synchronous } = require('./callbacks');

const fields = ['message', 'params', 'level', 'timestamp', 'loggerName', 'context'];

function replacement(result, level, timestamp) {
  if (!(result instanceof LogRequest) && !isPlainObject(result)) {
    throw new TypeError('transformer must return the record or a complete plain replacement.');
  }

  rejectRetiredTimestamp(result);
  const descriptors = Object.create(null);

  for (const key of fields) descriptors[key] = Object.getOwnPropertyDescriptor(result, key);
  const annotations = Object.create(null);

  for (const key of Reflect.ownKeys(result)) {
    if (fields.indexOf(key) < 0 && key !== 'timeStamp') {
      const descriptor = Object.getOwnPropertyDescriptor(result, key);

      if (descriptor !== undefined) annotations[key] = descriptor;
    }
  }

  for (let i = 0; i < 4; i++) {
    if (descriptors[fields[i]] === undefined) {
      throw new TypeError('replacement requires its own ' + fields[i] + ' property.');
    }
  }

  const values = Object.create(null);

  for (const key of fields) {
    const descriptor = descriptors[key];

    if (descriptor !== undefined) {
      values[key] = Object.prototype.hasOwnProperty.call(descriptor, 'value')
        ? descriptor.value
        : descriptor.get === undefined
          ? undefined
          : Reflect.apply(descriptor.get, result, []);
    }
  }

  if (!Array.isArray(values.params)) throw new TypeError('replacement params must be an array.');
  if (values.level !== level) throw new TypeError('replacement must retain the admitted LogLevel object.');
  if (
    typeof values.timestamp !== 'number' ||
    !Number.isFinite(values.timestamp) ||
    !Object.is(values.timestamp, timestamp)
  ) {
    throw new TypeError('replacement must retain the event timestamp.');
  }

  if (values.loggerName != null && typeof values.loggerName !== 'string') {
    throw new TypeError('replacement loggerName must be a string or nullish.');
  }

  // Only captured values enter construction. Application getters are never read twice.
  const request = initializeRequest(Object.create(LogRequest.prototype), values, level);

  return Object.defineProperties(request, annotations);
}

module.exports = function transformRecord(request, transformers, receiver) {
  if (transformers.length === 0) return request;
  const level = request.level;
  const timestamp = request.timestamp;

  for (let i = 0; i < transformers.length; i++) {
    const result = synchronous(Reflect.apply(transformers[i], receiver, [request]), 'transformer');

    if (result !== request) request = replacement(result, level, timestamp);
  }

  return request;
};
