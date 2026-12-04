// export-as-namespace declarations for script consumers (not a module).
const umdLogger = new goLogs.Logger({ level: goLogs.LogLevel.INFO });
const umdMemory = goLogs.createMemoryHandler();
const umdRecord = new goLogs.LogRequest({ level: goLogs.LogLevel.INFO, message: 'script', params: [] });

umdMemory(umdRecord);
umdLogger.addHandler(goLogs.createHandler(umdMemory));
const umdResult: boolean = umdLogger.logLazy('info', function () {
  // @ts-expect-error The factory receiver remains a Logger, not any.
  this.missingLoggerMethod();

  return { message: 'script' };
});

// @ts-expect-error Script namespace signatures must not admit partial records as complete.
umdMemory(new goLogs.LogRequest());
void umdResult;

const umdDirect = goLogs.createHandler(umdMemory);

umdDirect(umdRecord);
const umdGeneric: goLogs.LogHandler<{ count: number }> = function (request) {
  this.count += request.params.length;
};

goLogs.createHandler(umdGeneric).call({ count: 0 }, umdRecord);

// @ts-expect-error The former script namespace is no longer declared.
void Logs;
