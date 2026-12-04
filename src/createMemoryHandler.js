'use strict';

const { isPlainObject } = require('./internal/callbacks');

/**
 * Creates a handler that retains a bounded history of log records.
 * Register it with a logger to retain records by reference; the oldest record is replaced when capacity is reached.
 * Capacity limits record count, not bytes. No deep copy, persistence or asynchronous work is performed.
 *
 * @param {Object|null} [options] Optional capacity.
 * @param {number} [options.capacity] Maximum number of retained records, not bytes: an integer from `1` to `4294967295`, defaulting to `100`.
 * @returns {Function} A synchronous handler with `getRecords()` and `clear()` methods.
 * @throws {TypeError} Options are not a plain object or capacity is not a number.
 * @throws {RangeError} Capacity is not an integer from 1 to 4294967295.
 * @throws {Error} Propagates option-accessor errors.
 * @example
 * const memory = createMemoryHandler({ capacity: 2 });
 * const logger = new Logger({ handlers: [memory] });
 * logger.info("started");                              // => true
 * logger.info("saved");                                // => true
 * logger.info("finished");                             // => true
 * memory.getRecords().map(record => record.message);   // => ["saved", "finished"]
 * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#creatememoryhandleroptions
 */
function createMemoryHandler(options) {
  if (options == null) options = {};
  if (!isPlainObject(options)) throw new TypeError('memory handler options must be a plain object.');
  const input = options.capacity;
  const capacity = input === undefined ? 100 : input;

  if (typeof capacity !== 'number') throw new TypeError('capacity must be a number.');
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 4294967295) {
    throw new RangeError('capacity must be an integer from 1 to 4294967295.');
  }

  let records = [];
  let cursor = 0;

  /**
   * Stores a log record in the bounded history.
   * Replaces the oldest record when capacity is reached. Register the function as a handler, or call it directly with a logger-created record.
   *
   * @param {LogRequest} request Record to retain.
   * @returns {void} No result (`undefined`); the record is retained by reference.
   * @example
   * const memory = createMemoryHandler();
   * const request = new LogRequest({ level: LogLevel.INFO, message: "ready", params: [] });
   * memory(request);                     // => undefined
   * memory.getRecords()[0] === request;  // => true
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#memoryrequest
   */
  function memoryHandler(request) {
    if (records.length < capacity) records.push(request);
    else records[cursor] = request;
    if (++cursor === capacity) cursor = 0;
  }

  /**
   * Returns a snapshot of retained log records in insertion order.
   * Changing the array does not change history; record payloads remain shared. Snapshots do not update after later calls, and this method works when destructured.
   *
   * @returns {LoggingRequest[]} A new mutable array of the retained record references.
   * @example
   * const memory = createMemoryHandler();
   * const logger = new Logger({ handlers: [memory] });
   * logger.info("ready");          // => true
   * const records = memory.getRecords();
   * records[0].message;            // => "ready"
   * records.length = 0;
   * memory.getRecords().length;    // => 1
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#memorygetrecords
   */
  memoryHandler.getRecords = function () {
    const count = records.length;

    // Before wraparound (or exactly at a complete turn), native copying
    // avoids a per-record JavaScript loop. Always return a fresh array.
    if (count < capacity || cursor === 0) return records.slice();
    const result = new Array(count);
    let output = 0;

    // Two contiguous spans preserve insertion order without a wrap branch
    // for every copied record.
    for (let i = cursor; i < count; i++) result[output++] = records[i];
    for (let i = 0; i < cursor; i++) result[output++] = records[i];

    return result;
  };

  /**
   * Removes all records from the retained history.
   * The handler remains registered and can retain later events. Existing snapshots are unchanged; this method works when destructured.
   *
   * @returns {void} No result (`undefined`); buffered record references are released.
   * @example
   * const memory = createMemoryHandler();
   * const logger = new Logger({ handlers: [memory] });
   * logger.info("ready");          // => true
   * const before = memory.getRecords();
   * memory.clear();                // => undefined
   * memory.getRecords().length;    // => 0
   * before.length;                 // => 1
   * logger.info("later");          // => true
   * memory.getRecords().length;    // => 1
   * @see https://github.com/fishgoldworks/go-logs/blob/master/docs/API.md#memoryclear
   */
  memoryHandler.clear = function () {
    records = [];
    cursor = 0;
  };

  return memoryHandler;
}

module.exports = createMemoryHandler;
