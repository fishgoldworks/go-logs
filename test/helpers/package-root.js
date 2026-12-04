'use strict';

const path = require('node:path');

module.exports = path.resolve(process.env.GO_LOGS_PACKAGE_ROOT || path.join(__dirname, '../../package'));
