'use strict';

const { expectFunction, isPlainObject } = require('./internal/callbacks');
const nextDeliverySequence = require('./internal/nextDeliverySequence');

/**
 * Creates an optional bounded FIFO adapter for asynchronous output delivery.
 * Admission is synchronous; sends start in Promise jobs, one at a time. Destination failures are recorded and do not stop later sends.
 * Capacity counts queued and active outputs, not bytes. Outputs are retained by reference, without copying or inspecting them.
 *
 * @param {Function} send Receives one output with no implicit receiver; its result is awaited.
 * @param {Object|null} [options] Optional capacity; defaults to 100.
 * @param {number} [options.capacity] Integer from 1 to 4294967295, including the active output.
 * @returns {Object} Adapter with detached consume, drain and close methods.
 * @throws {TypeError} Invalid sender/options/capacity or unavailable Promise constructor, resolve or then.
 * @throws {RangeError} Capacity is outside the supported integer range.
 * @throws {Error} Propagates option-accessor errors unchanged.
 * @example
 * const delivery = createAsyncDelivery(text => Promise.resolve(text));
 * delivery.consume("ready");
 * const report = await delivery.close();
 * report.succeeded;  // => 1
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#createasyncdeliverysend-options
 */
function createAsyncDelivery(send, options) {
  expectFunction(send, 'send');
  if (options == null) options = {};
  if (!isPlainObject(options)) throw new TypeError('async delivery options must be a plain object.');
  const input = options.capacity;
  const capacity = input === undefined ? 100 : input;

  if (typeof capacity !== 'number') throw new TypeError('capacity must be a number.');
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 4294967295) {
    throw new RangeError('capacity must be an integer from 1 to 4294967295.');
  }

  // Capture late capabilities once. Importing the module needs no Promise APIs.
  const PromiseType = typeof Promise === 'undefined' ? undefined : Promise;

  if (typeof PromiseType !== 'function') throw new TypeError('async delivery requires a Promise constructor.');
  const promiseResolve = PromiseType.resolve;
  const prototype = PromiseType.prototype;
  const promiseThen = prototype && prototype.then;

  if (typeof promiseResolve !== 'function' || typeof promiseThen !== 'function') {
    throw new TypeError('async delivery requires Promise.resolve and Promise.prototype.then.');
  }

  const ready = Reflect.apply(promiseResolve, PromiseType, []);
  let head = null;
  let tail = null;
  let running = false;
  let closed = false;
  let closePromise;
  let accepted = 0;
  let settled = 0;
  let succeeded = 0;
  let failed = 0;
  let lastFailure;

  function report() {
    const result = { accepted: settled, succeeded, failed };

    if (lastFailure !== undefined) result.lastFailure = lastFailure;

    return Object.freeze(result);
  }

  function schedule() {
    Reflect.apply(promiseThen, ready, [pump]);
  }

  function finish(node, rejected, reason) {
    settled++;
    if (rejected) {
      failed++;
      lastFailure = Object.freeze({ sequence: settled, reason });
    } else succeeded++;
    head = node.next;
    if (head === null) tail = null;
    const resolve = node.resolve;

    // Settled reactions must not retain outputs or the rest of the queue.
    node.output = undefined;
    node.next = null;
    node.resolve = null;
    node.completion = null;
    if (resolve !== null) resolve(report());
    if (head === null) running = false;
    else schedule();
  }

  function observeResult(result, fulfilled, rejected) {
    const type = typeof result;
    let pending = result;

    if (result === null || (type !== 'object' && type !== 'function')) {
      pending = Reflect.apply(promiseResolve, PromiseType, [result]);
    }

    try {
      // Try native Promise observation before normalization. Resolving an
      // existing Promise first would add an avoidable constructor lookup.
      Reflect.apply(promiseThen, pending, [fulfilled, rejected]);
    } catch (firstError) {
      let normalized;

      try {
        // The native then brand check reads no properties of non-Promises.
        // Native normalization handles ordinary values and recoverable protocols.
        normalized = Reflect.apply(promiseResolve, PromiseType, [result]);
      } catch (normalizationError) {
        // With the captured native constructor, a synchronous resolve failure
        // identifies a native Promise's failed constructor access.
        throw firstError;
      }

      if (normalized === result) {
        // Recovery identified the original as native. Keep its active slot
        // until settlement, retaining the first observation error as outcome.
        function observedFailure() {
          rejected(firstError);
        }

        try {
          Reflect.apply(promiseThen, normalized, [observedFailure, observedFailure]);
        } catch (recoveryError) {
          throw firstError;
        }

        return;
      }

      Reflect.apply(promiseThen, normalized, [fulfilled, rejected]);
    }
  }

  function pump() {
    const node = head;

    try {
      const result = Reflect.apply(send, undefined, [node.output]);

      observeResult(
        result,
        function () {
          finish(node, false);
        },
        function (reason) {
          finish(node, true, reason);
        }
      );
    } catch (reason) {
      finish(node, true, reason);
    }
  }

  function admissionError(code, message) {
    const error = new Error(message);

    Object.defineProperty(error, 'code', { value: code });

    return error;
  }

  /**
   * Admits an output synchronously, preserving its identity and returning undefined.
   * Throws an Error with code GO_LOGS_ASYNC_DELIVERY_CLOSED or GO_LOGS_ASYNC_DELIVERY_FULL before accepting a rejected output.
   * Closed admission takes precedence over full admission; safe sequence exhaustion throws RangeError.
   *
   * @param {*} output Output passed unchanged to the sender later.
   * @returns {void} No result (undefined); successful admission is not delivery acknowledgement.
   * @throws {Error} The adapter is closed or full.
   * @throws {RangeError} The safe sequence limit has been reached.
   * @example
   * const delivery = createAsyncDelivery(text => Promise.resolve(text));
   * delivery.consume("ready");  // => undefined
   * await delivery.close();
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#deliveryconsumeoutput
   */
  function consume(output) {
    if (closed) throw admissionError('GO_LOGS_ASYNC_DELIVERY_CLOSED', 'async delivery is closed.');
    if (accepted - settled === capacity) throw admissionError('GO_LOGS_ASYNC_DELIVERY_FULL', 'async delivery is full.');
    const sequence = nextDeliverySequence(accepted);
    const node = { output, next: null, completion: null, resolve: null };

    if (tail === null) head = node;
    else tail.next = node;
    tail = node;
    accepted = sequence;
    if (!running) {
      running = true;
      schedule();
    }
  }

  /**
   * Captures the accepted prefix and fulfills with its frozen cumulative report.
   * Later admissions are excluded. Destination failures fulfill the report; inspect failed and lastFailure.
   * Repeated drains for the same outstanding target share internal barrier work. A hung sender keeps its prefix pending.
   *
   * @returns {Promise<Object>} Frozen cumulative accepted, succeeded, failed and optional lastFailure.
   * @example
   * const delivery = createAsyncDelivery(text => Promise.resolve(text));
   * delivery.consume("ready");
   * (await delivery.drain()).accepted;  // => 1
   * await delivery.close();
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#deliverydrain
   */
  function drain() {
    if (tail === null) return Reflect.apply(promiseResolve, PromiseType, [report()]);
    const target = tail;

    if (target.completion === null) {
      target.completion = new PromiseType(function (resolve) {
        target.resolve = resolve;
      });
    }

    return target.completion;
  }

  /**
   * Stops admission synchronously and returns the final-prefix report Promise.
   * Repeated calls return the same Promise. Closing does not unregister handlers, cancel sends or flush/dispose the transport.
   * Do not await this adapter's drain or close from its own sender: that would wait for the sender itself.
   *
   * @returns {Promise<Object>} The same final report Promise on every call.
   * @example
   * const delivery = createAsyncDelivery(text => Promise.resolve(text));
   * const closing = delivery.close();
   * delivery.close() === closing;  // => true
   * await closing;
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#deliveryclose
   */
  function close() {
    if (!closed) {
      closed = true;
      closePromise = drain();
    }

    return closePromise;
  }

  return { consume, drain, close };
}

module.exports = createAsyncDelivery;
