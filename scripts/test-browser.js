'use strict';
// Optional real Chromium checks, using Node 22's built-in WebSocket client.
// BROWSER_PATH can select a Chromium/Chrome executable. No automation dependency.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const { parseArgs, requireTarball, candidate } = require('./release-tools');
const options = parseArgs(process.argv.slice(2), ['tarball']);
const release = requireTarball(options);
const consumer = require('./consumer-package')(release.tarball);
const binary = process.env.BROWSER_PATH || 'chromium';
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-browser-'));
let child,
  socket,
  serial = 0;
const pending = new Map();
const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
function command(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++serial;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(Error(`DevTools command timed out: ${method}`));
    }, 10000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
}
(async () => {
  if (typeof WebSocket !== 'function') throw Error('Browser verification requires Node 22 or later.');
  const endpoint = await new Promise((resolve, reject) => {
    child = spawn(
      binary,
      [
        '--headless',
        ...(process.env.BROWSER_NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-background-networking',
        '--disable-extensions',
        '--no-first-run',
        '--no-default-browser-check',
        '--user-data-dir=' + profile,
        '--remote-debugging-port=0',
        '--remote-debugging-address=127.0.0.1',
        'about:blank'
      ],
      { stdio: ['ignore', 'ignore', 'pipe'], detached: process.platform !== 'win32', windowsHide: true }
    );
    let diagnostics = '';
    const timer = setTimeout(() => reject(Error(`Browser startup timed out: ${diagnostics.slice(-2000)}`)), 10000);
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(
        Error(`Cannot launch ${binary}; set BROWSER_PATH to an installed Chromium/Chrome executable. ${error.message}`)
      );
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(Error(`Browser exited before verification: ${code}`));
    });
    child.stderr.on('data', (data) => {
      diagnostics += data;
      const match = diagnostics.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
      if (diagnostics.length > 100000) diagnostics = diagnostics.slice(-10000);
    });
  });
  socket = new WebSocket(endpoint);
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data),
      item = pending.get(message.id);
    if (!item) return;
    pending.delete(message.id);
    clearTimeout(item.timer);
    message.error ? item.reject(Error(JSON.stringify(message.error))) : item.resolve(message.result);
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('DevTools connection timed out')), 10000);
    socket.addEventListener(
      'open',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true }
    );
    socket.addEventListener(
      'error',
      () => {
        clearTimeout(timer);
        reject(Error('DevTools connection failed'));
      },
      { once: true }
    );
  });
  const version = await command('Browser.getVersion');
  const { targetId } = await command('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await command('Target.attachToTarget', { targetId, flatten: true });
  // Evaluate the supplied source in real iframe/worker realms without making
  // network requests or changing the environment's navigation policies.
  const sources = Object.fromEntries(
    ['go-logs.js', 'go-logs.min.js'].map((name) => [
      name,
      fs.readFileSync(path.join(consumer.root, 'dist', name), 'utf8')
    ])
  );
  const worker = fs.readFileSync(path.join(root, 'test/browser/worker.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'test/browser/smoke.html'), 'utf8');
  const harness = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const capabilitySource = require('../test/helpers/optional-capabilities-contract').toString();
  const setup = `window.__goLogsCapabilitySource = ${JSON.stringify(capabilitySource)}; document.body.innerHTML = '<pre id="result" data-status="running">Running</pre>'; window.__goLogsSources = ${JSON.stringify(sources)}; window.__goLogsWorkerSource = ${JSON.stringify(worker)};\n${harness}`;
  const evaluation = await command('Runtime.evaluate', { expression: setup }, sessionId);
  if (evaluation.exceptionDetails) throw Error(JSON.stringify(evaluation.exceptionDetails));
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    const result = await command(
      'Runtime.evaluate',
      {
        expression:
          'JSON.stringify((() => {const e = document.getElementById("result"); return e ? {status:e.dataset.status,text:e.textContent} : null;})())',
        returnByValue: true
      },
      sessionId
    );
    const state = result.result && typeof result.result.value === 'string' ? JSON.parse(result.result.value) : null;
    if (state && state.status !== 'running') {
      if (state.status !== 'passed') throw Error('Browser assertions failed: ' + state.text);
      console.log(
        JSON.stringify({ browser: version.product, v8: version.jsVersion, ...JSON.parse(state.text) }, null, 2)
      );
      if (candidate(release.tarball).sha256 !== release.sha256)
        throw Error('Release bytes changed during verification');
      console.log(JSON.stringify(release));
      return;
    }
    await delay(50);
  }
  throw Error('Browser assertions did not complete within 30 seconds.');
})()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    for (const item of pending.values()) clearTimeout(item.timer);
    if (socket) socket.close();
    if (child && child.pid) {
      try {
        process.platform === 'win32' ? child.kill('SIGKILL') : process.kill(-child.pid, 'SIGKILL');
      } catch (error) {
        if (error.code !== 'ESRCH') console.warn(error.message);
      }
      if (child.exitCode === null && child.signalCode === null)
        await Promise.race([new Promise((resolve) => child.once('close', resolve)), delay(1000)]);
    }
    consumer.cleanup();
    await delay(100);
    try {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch (error) {
      console.warn(`Could not remove temporary browser profile ${profile}: ${error.message}`);
    }
  });
