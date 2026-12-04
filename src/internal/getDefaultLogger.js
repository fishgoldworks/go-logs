'use strict';

const Logger = require('../Logger');
const consoleHandler = require('../consoleHandler');

let defaultLogger;

// Function-only entries stay cold; public instance entries initialize this same owner.
module.exports = function getDefaultLogger() {
  if (!defaultLogger) defaultLogger = new Logger({ name: 'default', handlers: [consoleHandler] });

  return defaultLogger;
};
