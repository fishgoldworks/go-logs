'use strict';

const assert = require('node:assert/strict');
const { describe, it, beforeEach } = require('node:test');

// The buffer stores records without interpreting them. Structural records let
// these unit contracts exercise the actual source without loading Logger/LogLevel.
const info = Object.freeze({
  name: 'info',
  value: 300,
  valueOf() {
    return 300;
  }
});

function record(id) {
  return Object.freeze({ level: info, message: { id }, params: [], timestamp: -id });
}

function sameRecords(actual, expected) {
  assert.equal(actual.length, expected.length);
  for (let i = 0; i < expected.length; i++) assert.equal(actual[i], expected[i]);
}

module.exports = function memoryContract(label, load) {
  describe(label + ' memory lifecycle', () => {
    let createMemoryHandler;

    beforeEach(() => {
      createMemoryHandler = load();
    });

    it('retains independent snapshots through overwrite, edits, clear and refill', () => {
      for (const capacity of [1, 2, 5, 16]) {
        const memory = createMemoryHandler({ capacity });
        const { getRecords, clear } = memory;
        let expected = [];
        let nextId = 0;
        const retained = [];
        const verify = () => {
          sameRecords(getRecords(), expected);
          for (const entry of retained) sameRecords(entry.actual, entry.expected);
        };

        for (let cycle = 0; cycle < 4; cycle++) {
          // Fill past a full turn before each clear, not just the initial fill.
          for (let i = 0; i < capacity * 2 + 1; i++) {
            const entry = record(nextId++);

            assert.equal(memory(entry), undefined);
            expected = expected.concat(entry).slice(-capacity);
            const snapshot = getRecords();
            const saved = expected.slice();

            assert.notEqual(snapshot, getRecords());
            if (i % 2 === 0) {
              snapshot.reverse();
              saved.reverse();
            } else {
              snapshot.push(entry);
              saved.push(entry);
            }

            retained.push({ actual: snapshot, expected: saved });
            verify();
          }

          assert.equal(clear(), undefined);
          assert.equal(clear(), undefined);
          expected = [];
          verify();
        }
      }
    });

    it('keeps records opaque even when field access or enumeration would throw', () => {
      const fail = () => assert.fail('history must not inspect a record');
      const entry = new Proxy(record(1), { get: fail, ownKeys: fail, getPrototypeOf: fail });
      const memory = createMemoryHandler({ capacity: 2 });

      for (let i = 0; i < 5; i++) {
        assert.equal(memory(entry), undefined);
        const entries = memory.getRecords();

        assert.equal(entries.length, Math.min(i + 1, 2));
        for (const retained of entries) assert.equal(retained, entry);
      }

      memory.clear();
      assert.equal(memory.getRecords().length, 0);
    });

    it('keeps separate buffers independent and does not require method receivers', () => {
      const first = createMemoryHandler({ capacity: 2 });
      const second = createMemoryHandler({ capacity: 1 });
      const firstEntry = record(1),
        secondEntry = record(2);

      first.call(second, firstEntry);
      second.call(first, secondEntry);
      sameRecords(first.getRecords.call(second), [firstEntry]);
      sameRecords(second.getRecords.call(first), [secondEntry]);
      assert.equal(first.clear.call(second), undefined);
      sameRecords(first.getRecords(), []);
      sameRecords(second.getRecords(), [secondEntry]);
      const empty = first.getRecords();

      empty.push(firstEntry);
      sameRecords(first.getRecords(), []);
      sameRecords(second.getRecords(), [secondEntry]);
    });

    it('propagates capacity getter errors without affecting an existing history', () => {
      const memory = createMemoryHandler({ capacity: 1 });
      const entry = record(1),
        error = new Error('capacity access failed');

      memory(entry);
      let reads = 0;

      assert.throws(
        () =>
          createMemoryHandler({
            get capacity() {
              reads++;
              throw error;
            }
          }),
        (caught) => caught === error
      );
      assert.equal(reads, 1);
      sameRecords(memory.getRecords(), [entry]);
      sameRecords(createMemoryHandler({ capacity: 1 }).getRecords(), []);
    });

    it('isolates nested construction during capacity capture', () => {
      let nested;
      let reads = 0;
      const outer = createMemoryHandler({
        get capacity() {
          reads++;
          nested = createMemoryHandler({ capacity: 1 });

          return 2;
        }
      });
      const entries = [record(1), record(2), record(3)];

      for (const entry of entries) {
        outer(entry);
        nested(entry);
      }

      assert.equal(reads, 1);
      sameRecords(outer.getRecords(), entries.slice(1));
      sameRecords(nested.getRecords(), entries.slice(2));
      nested.clear();
      sameRecords(outer.getRecords(), entries.slice(1));
    });
  });
};
