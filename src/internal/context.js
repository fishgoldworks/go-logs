'use strict';

const { isPlainObject } = require('./callbacks');
// Reuse only snapshots we created. A frozen external object can still contain
// stateful getters. Weak membership does not retain discarded logger contexts.
const snapshots = new WeakSet();

function copyOwn(target, source) {
  if (source == null) return;
  // Snapshot string and symbol keys together, then check each descriptor just
  // before reading its value. Getters and proxies can change later properties.
  for (const key of Reflect.ownKeys(source)) {
    const descriptor = Object.getOwnPropertyDescriptor(source, key);

    if (descriptor && descriptor.enumerable) {
      // Defining data preserves object-spread behaviour for __proto__.
      Object.defineProperty(target, key, {
        value: source[key],
        enumerable: true,
        writable: true,
        configurable: true
      });
    }
  }
}

module.exports = function copyContext(context, base) {
  if (base === undefined && snapshots.has(context)) return context;
  if (!isPlainObject(context)) throw new TypeError('context must be a plain object.');
  const result = {};

  copyOwn(result, base);
  copyOwn(result, context);
  Object.freeze(result);
  snapshots.add(result);

  return result;
};
