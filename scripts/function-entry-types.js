'use strict';

module.exports = function functionEntryTypes(names, esm) {
  const checks = names.flatMap((name, index) => {
    const source = "'go-logs/" + name + "'";
    const entry = 'entry' + index;
    const typeCheck = (binding) =>
      'type Check' + binding + ' = Assert<Equal<typeof ' + binding + ', typeof root.' + name + '>>;';

    return esm
      ? [
          'import ' + entry + ', { ' + name + ' as named' + index + ' } from ' + source + ';',
          typeCheck(entry),
          typeCheck('named' + index)
        ]
      : ['import ' + entry + ' = require(' + source + ');', typeCheck(entry)];
  });

  return (
    [
      "import * as root from 'go-logs';",
      'type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;',
      'type Assert<T extends true> = T;',
      ...checks
    ].join('\n') + '\n'
  );
};
