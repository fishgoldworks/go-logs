'use strict';

function nextDeliverySequence(current) {
  if (current === 9007199254740991) throw new RangeError('async delivery sequence limit reached.');

  return current + 1;
}

module.exports = nextDeliverySequence;
