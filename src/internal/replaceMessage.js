'use strict';

const LogRequest = require('../LogRequest');
const initializeRequest = require('./initializeRequest');

// A replacement is an independent record, never an in-place mutation. Core
// payload references, timestamp and bound metadata survive local formatting.
module.exports = function replaceMessage(request, message) {
  const source = {
    message,
    level: request.level,
    params: request.params,
    timestamp: request.timestamp,
    loggerName: request.loggerName,
    context: request.context
  };
  // External structural records still need public input normalisation. Existing
  // requests already hold an admitted LogLevel; do not read its value again.
  const replacement =
    request instanceof LogRequest
      ? initializeRequest(Object.create(LogRequest.prototype), source, source.level)
      : new LogRequest(source);
  // Copy own annotations without invoking accessors or changing their flags.
  // Standard fields stay normalized and protected by request construction.
  const annotations = Object.getOwnPropertyDescriptors(request);

  delete annotations.message;
  delete annotations.level;
  delete annotations.params;
  delete annotations.timestamp;
  delete annotations.loggerName;
  delete annotations.context;

  return Object.defineProperties(replacement, annotations);
};
