'use strict';

console.error(
  'The development root is private. Run npm run verify:all -- --destination <directory>, then publish the verified tarball from that directory.'
);
process.exitCode = 1;
