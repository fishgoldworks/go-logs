import Logs, { Level } from '../../index';
import LevelSubpath = require('../../src/Level');

// the factory's accepted single-argument types also work as a union.
for (const makeLevel of [Level, Logs.Level, LevelSubpath]) {
  for (const input of [300, '300', Level.INFO]) {
    const resolved = makeLevel(input);
    const result: Level = resolved;
    const numeric: number = resolved.value;
    void [result, numeric];
    // @ts-expect-error Factory results retain a numeric value, not any.
    resolved.value.toUpperCase();
    // @ts-expect-error The constructor cannot copy a union that includes Level instances.
    new makeLevel(input);
  }
  const named: Level = makeLevel(350, 'notice');
  const copied: Level = makeLevel(Level.INFO);
  void [named, copied];
  // @ts-expect-error Invalid input types remain excluded from the factory.
  makeLevel(false);
  // @ts-expect-error An omitted numeric argument is not supported.
  makeLevel();
}
