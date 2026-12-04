'use strict';

/**
 * The shared default logger, initialized when the root or this instance entry is loaded.
 * It starts with one console handler. Named logging functions use this same live instance.
 * Clearing handlers stays effective; separate package copies and bundles own separate defaults.
 *
 * @type {Logger}
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#defaultlogger
 */
module.exports = require('./internal/getDefaultLogger')();
