'use strict';

/* global document */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { parseArgs, requireTarball, candidate } = require('./release-tools');
const options = parseArgs(process.argv.slice(2), ['tarball']);
const release = requireTarball(options);
const { chromium, firefox, webkit } = require('playwright');
const consumer = require('./consumer-package')(release.tarball);
const root = path.resolve(__dirname, '..');
let server;

(async () => {
  const metadata = JSON.parse(fs.readFileSync(path.join(consumer.root, 'package.json'), 'utf8'));
  const readme = fs.readFileSync(path.join(consumer.root, 'README.md'), 'utf8');
  const example = /```html\r?\n([\s\S]*?)```/.exec(readme);

  assert(example, 'The packaged README must contain a browser script-tag example');
  const prefix = `https://cdn.jsdelivr.net/npm/${metadata.name}@${metadata.version}/dist/`;
  const exampleUrl = prefix + 'go-logs.min.js';

  assert.deepEqual(
    [...example[1].matchAll(/<script\s+src="([^"]+)"\s*><\/script>/g)].map((match) => match[1]),
    [exampleUrl],
    'The README example must load this exact package version'
  );
  const files = new Map();

  for (const filename of ['go-logs.js', 'go-logs.min.js']) {
    assert(readme.includes('](' + prefix + filename + ')'), 'Missing versioned bundle link: ' + filename);
    files.set('/dist/' + filename, ['text/javascript', fs.readFileSync(path.join(consumer.root, 'dist', filename))]);
  }

  const capabilitySource = require('../test/helpers/optional-capabilities-contract').toString();
  const html = fs.readFileSync(path.join(root, 'test/browser/smoke.html'), 'utf8');

  files.set('/', ['text/html', html.replace('<script>', '<script src="/capabilities.js"></script>\n<script>')]);
  files.set('/capabilities.js', [
    'text/javascript',
    'window.__goLogsCapabilitySource = ' +
      JSON.stringify(capabilitySource) +
      ';' +
      'window.__goLogsAsyncCapabilitySource = ' +
      JSON.stringify(require('../test/helpers/async-delivery-capabilities-contract').toString()) +
      ';'
  ]);
  files.set('/test/browser/worker.js', ['text/javascript', fs.readFileSync(path.join(root, 'test/browser/worker.js'))]);
  files.set('/example', ['text/html', '<!doctype html><html><body>' + example[1] + '</body></html>']);
  server = http.createServer((request, response) => {
    const file = files.get(request.url.split('?')[0]);

    if (!file) {
      response.writeHead(404);
      response.end();

      return;
    }

    response.setHeader('Content-Type', file[0]);
    response.end(file[1]);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = 'http://127.0.0.1:' + server.address().port;

  for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
    const browser = await engine.launch({
      timeout: 30000,
      ...(name === 'chromium' && process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : {})
    });

    try {
      const smokeContext = await browser.newContext();
      const page = await smokeContext.newPage();

      await page.goto(address, { timeout: 30000 });
      try {
        await page.waitForFunction(() => document.getElementById('result').dataset.status !== 'running', null, {
          timeout: 30000
        });
      } catch (error) {
        const progress = await page.evaluate(() => ({ ...document.getElementById('result').dataset }));

        throw new Error(name + ': browser checks stalled: ' + JSON.stringify(progress), { cause: error });
      }

      const state = await page.evaluate(() => {
        const result = document.getElementById('result');

        return { status: result.dataset.status, result: JSON.parse(result.textContent) };
      });

      assert.equal(
        state.status,
        'passed',
        name +
          ': ' +
          JSON.stringify(state.result.results ? state.result.results.filter((result) => !result.passed) : state.result)
      );
      assert(state.result.total > 0, 'The browser must execute contract checks');
      assert.equal(state.result.failed, 0);
      assert.equal(state.result.passed, state.result.total);
      await page.close();
      await smokeContext.close();

      const exampleContext = await browser.newContext();
      const examplePage = await exampleContext.newPage();
      const errors = [],
        messages = [];
      let loads = 0;

      try {
        // Route only this candidate's exact CDN URL, so an older public release cannot mask a failure.
        await examplePage.route(exampleUrl, (route) => {
          loads++;

          return route.fulfill({ body: files.get('/dist/go-logs.min.js')[1], contentType: 'text/javascript' });
        });
        examplePage.on('pageerror', (error) => errors.push(error.message));
        examplePage.on('console', (message) => {
          if (['info', 'warning', 'debug', 'error'].includes(message.type())) {
            messages.push(
              Promise.all(message.args().map((argument) => argument.jsonValue())).then((args) => ({
                type: message.type(),
                args
              }))
            );
          }
        });
        await examplePage.goto(address + '/example', { timeout: 30000 });
        assert.equal(loads, 1, 'The documented script must load the supplied bundle');
        assert.deepEqual(errors, [], name + ': README script errors');
        assert.deepEqual(await Promise.all(messages), [
          { type: 'info', args: ['Service started'] },
          { type: 'debug', args: ['Request received', { id: 1 }] },
          { type: 'warning', args: ['Connection is slow'] },
          { type: 'error', args: ['Request failed'] }
        ]);
      } finally {
        await examplePage.close();
        await exampleContext.close();
      }

      console.log(
        JSON.stringify({
          engine: name,
          version: browser.version(),
          contracts: state.result.total,
          passed: state.result.passed,
          readme: 'passed'
        })
      );
    } finally {
      await browser.close();
    }
  }

  assert.equal(candidate(release.tarball).sha256, release.sha256, 'Release bytes changed during verification');
  console.log(JSON.stringify(release));
})()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      if (server && server.listening) {
        server.closeAllConnections();
        await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
      }
    } finally {
      consumer.cleanup();
    }
  });
