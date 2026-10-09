'use strict';
const copyContext = require('./context');

function timestamp(value) {
  if (value === undefined) return Date.now();
  if (value === null) return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new RangeError('timeStamp must be finite.');
    return value;
  }
  let result;
  if (typeof value === 'string') result = new Date(value).getTime();
  // The built-in method checks the Date's internal value without reading a
  // user-controlled display tag or invoking instance conversion methods.
  else if (typeof value === 'object') result = Date.prototype.getTime.call(value);
  else throw new TypeError('timeStamp must be a number, Date, date string, or nullish.');
  if (!Number.isFinite(result)) throw new RangeError('timeStamp must represent a valid date.');
  return result;
}

// Public construction validates the level first. Logger admission and message
// replacement reuse that captured Level reference, keeping metadata validation
// and field installation on the same path without re-reading its numeric value.
module.exports = function initializeRequest(target, source, level, redefine) {
  // Read and validate every input before defining fields. Apart from keeping
  // getter/error ordering stable, this makes reentrant construction safe.
  const message = source.message;
  const params = source.params;
  const timeStamp = timestamp(source.timeStamp);
  const inputName = source.loggerName;
  const loggerName = inputName == null ? undefined : String(inputName);
  const inputContext = source.context;
  const context = inputContext == null ? undefined : copyContext(inputContext);

  // A local descriptor avoids the outer descriptor map and three temporary
  // objects per record. Do not share it across calls: a proxy receiver can
  // construct another request from its defineProperty trap.
  const property = { value: message, enumerable: true };
  // A direct .call(receiver, data) may replace existing writable properties.
  // Omitted descriptor attributes preserve old flags on redefinition; new
  // instances have no fields yet and can keep the cheaper default attributes.
  if (redefine) {
    property.writable = false;
    property.configurable = false;
  }
  Object.defineProperty(target, 'message', property);
  property.value = level;
  Object.defineProperty(target, 'level', property);
  property.value = params;
  Object.defineProperty(target, 'params', property);
  property.value = timeStamp;
  Object.defineProperty(target, 'timeStamp', property);
  // Metadata is opt-in: unbound, unnamed records keep their original shape.
  if (loggerName !== undefined) {
    property.value = loggerName;
    Object.defineProperty(target, 'loggerName', property);
  }
  if (context !== undefined) {
    property.value = context;
    Object.defineProperty(target, 'context', property);
  }
  return target;
};
