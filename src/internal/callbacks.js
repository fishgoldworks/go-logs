'use strict';

function expectFunction(value, kind) {
  if (typeof value !== 'function') throw new TypeError(kind + ' must be a function.');

  return value;
}

function callbacks(value, kind) {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new TypeError(kind + ' must be an array of functions.');
  // Keep allocation and validation on the same boundary if an entry getter
  // changes the input array or a proxy supplies a stateful length property.
  const length = value.length;

  if (!Number.isInteger(length) || length < 0 || length > 4294967295)
    throw new TypeError(kind + ' length must be a valid array length.');
  const copy = new Array(length);

  for (let i = 0; i < length; i++) copy[i] = expectFunction(value[i], kind + '[' + i + ']');

  return copy;
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);

  if (proto === null || proto === Object.prototype) return true;

  // Options passed into a browser bundle can originate in another realm.
  return (
    Object.getPrototypeOf(proto) === null &&
    Object.prototype.hasOwnProperty.call(proto, 'constructor') &&
    typeof proto.constructor === 'function' &&
    Function.prototype.toString.call(proto.constructor) === Function.prototype.toString.call(Object)
  );
}

function synchronous(value, kind) {
  const type = typeof value;

  // HTMLDDA host objects (document.all) report typeof undefined and compare
  // loosely equal to null, but can still carry a then method.
  if (value !== null && (type === 'object' || type === 'function' || (type === 'undefined' && value !== undefined))) {
    const then = value.then;

    // HTMLAllCollection itself is callable despite its legacy typeof result.
    if (typeof then === 'function' || (typeof then === 'undefined' && then !== undefined)) {
      // Observe the captured method, not value.then a second time. The
      // Promise resolution job preserves asynchronous thenable observation
      // and the original receiver, without awaiting or using its result.
      Promise.resolve({
        then(resolve, reject) {
          Reflect.apply(then, value, [
            function () {
              // Discard fulfillment values instead of recursively adopting
              // unused thenables, including one that resolves to itself.
              resolve();
            },
            reject
          ]);
        }
      }).catch(function () {});
      throw new TypeError(kind + ' must be synchronous; Promise/thenable results are not supported.');
    }
  }

  return value;
}

module.exports = { expectFunction, callbacks, isPlainObject, synchronous };
