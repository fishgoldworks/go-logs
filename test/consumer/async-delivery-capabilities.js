'use strict';

const path = require('path');
const loader = require('./optional-capabilities');
const factory = require('../helpers/async-delivery-capabilities-contract');

function run(directory, bundles) {
  const entries = loader.entries(directory, bundles);

  // Exercise generated focused wrappers as cold owners as well as source aliases.
  if (bundles)
    entries.push({ name: 'focused wrapper', file: 'createAsyncDelivery.js', focused: 'createAsyncDelivery' });
  let count = 0;

  entries.forEach(function (entry) {
    factory().cases.forEach(function (scenario) {
      try {
        loader.check(directory, entry, scenario, undefined, factory);
      } catch (error) {
        error.message = entry.name + ' / ' + scenario.name + ': ' + error.message;
        throw error;
      }

      count++;
    });
  });

  return count;
}

module.exports = run;
if (require.main === module)
  console.log(
    'Async delivery before-load capability checks: ' +
      run(path.resolve(process.argv[2]), true) +
      ' on ' +
      process.version
  );
