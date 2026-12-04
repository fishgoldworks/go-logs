'use strict';

// Reserve the retired envelope key without invoking an application getter.
module.exports = function rejectRetiredTimestamp(value) {
  if (Object.getOwnPropertyDescriptor(value, 'timeStamp') !== undefined) {
    throw new TypeError('timeStamp is no longer supported; use timestamp.');
  }
};
