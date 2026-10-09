// export-as-namespace declarations for script consumers (not a module).
const umdLogger = new Logs.Logger({ level: Logs.Level.INFO });
const umdMemory = Logs.createMemoryHandler();
const umdRecord = new Logs.LogRequest({ level: Logs.Level.INFO, message: 'script', params: [] });
umdMemory(umdRecord);
umdLogger.addHandler(Logs.createHandler(umdMemory));
const umdResult: boolean = umdLogger.logLazy('info', function () {
  // @ts-expect-error The factory receiver remains a Logger, not any.
  this.missingLoggerMethod();
  return { message: 'script' };
});
// @ts-expect-error Script namespace signatures must not admit partial records as complete.
umdMemory(new Logs.LogRequest());
void umdResult;

const umdDirect = Logs.createHandler(umdMemory);
umdDirect(umdRecord);
const umdGeneric: Logs.LogHandler<{ count: number }> = function (request) {
  this.count += request.params.length;
};
Logs.createHandler(umdGeneric).call({ count: 0 }, umdRecord);
