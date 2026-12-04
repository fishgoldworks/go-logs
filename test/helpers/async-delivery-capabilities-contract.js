'use strict';

// Serialized into fresh realms before loading library code; Node 8 compatible.
module.exports = function asyncDeliveryCapabilitiesContract() {
  const cases = [
    { name: 'present' },
    { name: 'Promise deleted', constructor: 'deleted', unavailable: true },
    { name: 'Promise undefined', constructor: 'undefined', unavailable: true },
    { name: 'Promise null', constructor: 'null', unavailable: true },
    { name: 'Promise noncallable', constructor: 'noncallable', unavailable: true },
    { name: 'Promise without prototype', constructor: 'arrow', unavailable: true },
    { name: 'resolve deleted', resolve: 'deleted', unavailable: true },
    { name: 'resolve noncallable', resolve: 'noncallable', unavailable: true },
    { name: 'then deleted', then: 'deleted', nativeLoaderRequiresThen: true, unavailable: true },
    { name: 'then noncallable', then: 'noncallable', nativeLoaderRequiresThen: true, unavailable: true },
    {
      name: 'resolve and then deleted',
      resolve: 'deleted',
      then: 'deleted',
      nativeLoaderRequiresThen: true,
      unavailable: true
    },
    {
      name: 'Promise console and unused APIs deleted',
      constructor: 'deleted',
      console: true,
      extras: true,
      unavailable: true
    },
    {
      name: 'resolve console and unused APIs deleted',
      resolve: 'deleted',
      console: true,
      extras: true,
      unavailable: true
    },
    {
      name: 'then console and unused APIs deleted',
      then: 'deleted',
      nativeLoaderRequiresThen: true,
      console: true,
      extras: true,
      unavailable: true
    },
    { name: 'unused async APIs deleted', extras: true }
  ];

  function configure(realm, scenario) {
    const saved = [];

    function change(target, key, mode) {
      saved.push([target, key, Object.getOwnPropertyDescriptor(target, key)]);
      if (mode === 'deleted') delete target[key];
      else target[key] = mode === 'null' ? null : mode === 'noncallable' ? {} : mode === 'arrow' ? () => {} : undefined;
    }

    const NativePromise = realm.Promise;

    if (scenario.resolve) change(NativePromise, 'resolve', scenario.resolve);
    if (scenario.then) change(NativePromise.prototype, 'then', scenario.then);
    if (scenario.constructor && Object.prototype.hasOwnProperty.call(scenario, 'constructor'))
      change(realm, 'Promise', scenario.constructor);
    if (scenario.console) change(realm, 'console', 'deleted');
    if (scenario.extras) {
      ['queueMicrotask', 'AggregateError', 'AbortController', 'structuredClone'].forEach(function (name) {
        change(realm, name, 'deleted');
      });
      change(NativePromise, 'allSettled', 'deleted');
      change(NativePromise.prototype, 'finally', 'deleted');
    }

    return function restore() {
      saved.reverse().forEach(function (item) {
        if (item[2]) Object.defineProperty(item[0], item[1], item[2]);
        else delete item[0][item[1]];
      });
    };
  }

  function check(api, realm, restore) {
    // The loader deliberately leaves capabilities absent until after this check.
    void restore;
    let calls = 0;
    const logger = new api.Logger({
      handlers: [
        function () {
          calls++;
        }
      ]
    });

    if (logger.info('independent') !== true || calls !== 1) throw Error('Unrelated logging changed');
    const outputs = [];

    logger.clearHandlers().addHandler(
      api.createOutputHandler(
        function (record) {
          return record.message;
        },
        {
          consume: function (value) {
            outputs.push(value);
          }
        }
      )
    );
    logger.info('output');
    if (outputs[0] !== 'output') throw Error('Unrelated output consumption changed');
    let unavailable = typeof realm.Promise !== 'function';

    if (!unavailable)
      unavailable =
        typeof realm.Promise.resolve !== 'function' ||
        !realm.Promise.prototype ||
        typeof realm.Promise.prototype.then !== 'function';
    if (unavailable) {
      let error;

      try {
        api.createAsyncDelivery(function () {});
      } catch (caught) {
        error = caught;
      }

      if (!error || error.name !== 'TypeError' || !/Promise/.test(error.message))
        throw Error('Missing Promise capability did not fail clearly on request');
    } else {
      const delivery = api.createAsyncDelivery(function () {});

      if (
        typeof delivery.consume !== 'function' ||
        typeof delivery.drain !== 'function' ||
        typeof delivery.close !== 'function'
      )
        throw Error('Native-present factory changed');
    }
  }

  return { cases: cases, configure: configure, check: check };
};
