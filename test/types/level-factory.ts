import Logs, { LogLevel } from '../../index';
import LogLevelSubpath = require('../../src/LogLevel');

// the factory's accepted single-argument types also work as a union.
for (const makeLevel of [LogLevel, Logs.LogLevel, LogLevelSubpath]) {
  for (const input of [300, '300', LogLevel.INFO]) {
    const resolved = makeLevel(input);
    const resolvedWithName: LogLevel = makeLevel(input, 'notice');
    const result: LogLevel = resolved;
    const numeric: number = resolved.value;

    void [result, numeric, resolvedWithName];
    // @ts-expect-error Factory results retain a numeric value, not any.
    resolved.value.toUpperCase();
    // @ts-expect-error The constructor cannot copy a union that includes LogLevel instances.
    new makeLevel(input);
  }

  const named: LogLevel = makeLevel(350, 'notice');
  const copied: LogLevel = makeLevel(LogLevel.INFO);
  const reused: LogLevel = makeLevel(LogLevel.INFO, 'unused');

  void [named, copied, reused];
  // @ts-expect-error The numeric factory still requires a valid display name type.
  makeLevel(350, false);
  // @ts-expect-error Invalid input types remain excluded from the factory.
  makeLevel(false);
  // @ts-expect-error An omitted numeric argument is not supported.
  makeLevel();
}
