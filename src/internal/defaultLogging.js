'use strict';

const Logger = require('../Logger');
const getDefaultLogger = require('./getDefaultLogger');

// Preserve late prototype lookup, the default callback receiver and own-override
// bypass without constructing or binding the default during module loading.
for (const name of ['isLevelEnabled', 'log', 'trace', 'debug', 'info', 'warn', 'error', 'fatal', 'logLazy']) {
  module.exports[name] = function (...args) {
    return Logger.prototype[name].apply(getDefaultLogger(), args);
  };
}
