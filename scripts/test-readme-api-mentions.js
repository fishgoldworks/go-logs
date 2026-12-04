'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { validateLinks } = require('./documentation-documents');

const root = path.resolve(__dirname, '..');
// These short README fixtures have no installation/runtime sections for backlinks.
const reference = fs
  .readFileSync(path.join(root, 'docs/API.md'), 'utf8')
  .replace(/\(\.\.\/README\.md#[^)]+\)/g, '(../README.md)');
const check = (text, name = 'README.md', api = reference) => validateLinks({ [name]: text, 'docs/API.md': api });

test('README prose rejects missing links on documented API mentions with useful locations', () => {
  for (const mention of [
    '`createMemoryHandler()`',
    '`Logger`',
    'Logger',
    'createAsyncDelivery',
    '`defaultLogger`',
    '`withContext()`',
    '`logger.addHandler(handler)`',
    '`LogLevel.INFO`',
    '`getRecords()`',
    '`delivery.close()`',
    '`defaultLogger.addHandler(handler)`'
  ]) {
    assert.throws(() => check('# Example\n\nUse ' + mention + '.\n'), /README\.md:3:.*[Uu]nlinked API/, mention);
  }
});

test('each repeated mention needs its own detailed link', () => {
  assert.throws(
    () => check('Use [`createHandler()`](docs/API.md#createhandlerhandler-options).\n\nThen use `createHandler()`.\n'),
    /README\.md:3:.*[Uu]nlinked API/
  );
});

test('links must identify the matching API entry rather than an existing overview or another entry', () => {
  for (const target of ['#usage', 'docs/API.md', 'docs/API.md#creatememoryhandleroptions']) {
    assert.throws(
      () => check('# Usage\n\nUse [`createHandler()`](' + target + ').\n'),
      /README\.md:3:.*[Ii]ncorrect API link/,
      target
    );
  }
});

test('inline and reference links accept the correct detail and its preserved aliases', () => {
  check(
    '[`Logger`](docs/API.md#loggeroptions) and [configure `setLevel()`][threshold].\n\n' +
      '[threshold]: docs/API.md#setlevellevel "Details"\n'
  );
  check('[`createHandler()`][handler]\n\n[handler]: ../docs/API.md#createhandlerhandler-options\n', 'test/README.md');
});

test('missing and wrong reference targets cannot disguise unlinked API names', () => {
  assert.throws(() => check('Use [`createHandler()`][missing].\n'), /[Uu]nlinked API/);
  assert.throws(
    () => check('[`createHandler()`][wrong]\n\n[wrong]: docs/API.md#creatememoryhandleroptions\n'),
    /[Ii]ncorrect API link/
  );
});

test('the canonical API inventory discovers new names without a second function list', () => {
  const api = [
    '# API',
    '## API summary',
    '**Package functions**',
    '| API | Description | Returns |',
    '| --- | --- | --- |',
    '| [`archiveEvents(value)`](#archiveeventsvalue) | Archive events. | `void` |',
    '## Package functions',
    '### `archiveEvents(value)`',
    'Archives the supplied event.'
  ].join('\n');

  assert.throws(() => check('Use `archiveEvents()`.', 'README.md', api), /[Uu]nlinked API/);
  check('Use [`archiveEvents()`](docs/API.md#archiveeventsvalue).', 'README.md', api);
});

test('code blocks, comments and headings do not require links and later prose still does', () => {
  check(
    '# Logger\n\n' +
      '````javascript\nLogger();\n```\ncreateHandler();\n````\n\n' +
      '~~~js\ncreateAsyncDelivery();\n~~~\n\n' +
      '> ```js\n> createMemoryHandler();\n> ```\n\n' +
      '    Logger();\n\n' +
      '- Example:\n\n    ```js\n    Logger();\n    ```\n\n' +
      '<!--\nUse createHandler.\n-->\n'
  );
  assert.throws(() => check('~~~js\nLogger();\n~~~\n\nUse `Logger`.'), /README\.md:5:.*[Uu]nlinked API/);
});

test('inline imports, commands, payload expressions and native names stay executable code', () => {
  check(
    '`import { Logger } from "go-logs"` and `const logger = new Logger()`\n\n' +
      '`npm run docs`, `Logger({ handlers: [] })`, `LogLevel(350, "notice")`,\n' +
      '`defaultLogger.setLevel(LogLevel.INFO)`, `logger.info("ready")`, `record.message`,\n' +
      '`Map.get`, `Object.create`, `Promise.resolve`, `name`, `value` and `get`.\n'
  );
});

test('prose inside lists, quotes and descriptions is checked without rejecting return-type notation', () => {
  check(
    '| API | Description | Returns |\n| --- | --- | --- |\n| Example | A logger. | **`Logger`**<br>The supplied logger. |'
  );
  for (const text of [
    '- Use `createHandler()`.',
    '> Use `Logger`.',
    '**Use `defaultLogger`.**',
    '| API | Description | Returns |\n| --- | --- | --- |\n| Entry | Use `Logger`. | **`Logger`** |',
    '| API | Description | Returns |\n| --- | --- | --- |\n| Entry | A logger. | **`Logger`**<br>Use `Logger`. |'
  ]) {
    assert.throws(() => check(text), /[Uu]nlinked API/, text);
  }
});

test('context-qualified API navigation remains navigation and callback roles are not conflated', () => {
  check('## Logger instance methods\n\n[Logger instance methods](#logger-instance-methods)\n');
  check('Invoke [`consume(output, finalRecord)`](docs/API.md#createoutputhandlerformatter-options).');
  check('For example `memory.getRecords()` or `memory(request)`.');
  assert.throws(
    () => check('Invoke [`consume(output)`](docs/API.md#createoutputhandlerformatter-options).'),
    /[Ii]ncorrect API link/
  );
});

test('an inline example does not exempt a later sentence from API linking', () => {
  assert.throws(
    () => check('For example `logger.getName()`. Then use `logger.withContext(context)`.'),
    /[Uu]nlinked API/
  );
});

test('bare mentions after wrapped prose report the actual line', () => {
  assert.throws(() => check('Some ordinary prose\ncontinues here with\nLogger.'), /README\.md:3:.*[Uu]nlinked API/);
});

test('table headers cannot hide missing links or links to the wrong API', () => {
  assert.throws(() => check('| `Logger` | Details |\n| --- | --- |\n| Available | Yes |'), /[Uu]nlinked API/);
  assert.throws(
    () => check('| [`Logger`](docs/API.md#creatememoryhandleroptions) | Details |\n| --- | --- |\n| Available | Yes |'),
    /[Ii]ncorrect API link/
  );
});

test('saying for example does not exempt a standalone method name, short signature or static constant', () => {
  for (const mention of [
    '`getRecords()`',
    '`withContext()`',
    '`LogLevel.INFO`',
    '`logger.withContext`',
    '`defaultLogger.addHandler(handler)`'
  ])
    assert.throws(() => check('For example ' + mention + ' is useful.'), /[Uu]nlinked API/, mention);
  check('For example `logger.getName()` or `request.message`.');
});

test('all maintained README prose is checked against the current canonical reference', () => {
  const files = ['README.md', 'README_V2.md', 'test/README.md', 'benchmarks/README.md', 'docs/API.md'];
  const documents = Object.fromEntries(files.map((file) => [file, fs.readFileSync(path.join(root, file), 'utf8')]));

  validateLinks(documents, root);
});

test('lowercase qualified names require matching links in prose, lists and tables', () => {
  for (const mention of ['request.message', 'logger.info', 'delivery.close']) {
    assert.throws(() => check('Use ' + mention + '.'), /[Uu]nlinked API/, mention);
    assert.throws(() => check('- Use [' + mention + '](docs/API.md#loggeroptions).'), /[Ii]ncorrect API link/, mention);
    assert.throws(
      () => check('| API | Meaning |\n| --- | --- |\n| ' + mention + ' | Value |'),
      /[Uu]nlinked API/,
      mention
    );
  }

  check(
    'Read [request.message](docs/API.md#requestmessage), use [logger.info](docs/API.md#loggerinfomessage-params), then [delivery.close](docs/API.md#deliveryclose).'
  );
  check('Ordinary message, info and close words do not refer to an API.');
});

test('padded names and spaced signatures cannot hide missing or wrong links', () => {
  for (const mention of ['  Logger  ', 'createHandler (handler)', ' logger . withContext (context) ']) {
    assert.throws(() => check('Use `' + mention + '`.'), /[Uu]nlinked API/, mention);
    assert.throws(
      () => check('Use [`' + mention + '`](docs/API.md#creatememoryhandleroptions).'),
      /[Ii]ncorrect API link/,
      mention
    );
  }

  check(
    'Use [`  Logger  `](docs/API.md#loggeroptions) and [`createHandler (handler)`](docs/API.md#createhandlerhandler-options).'
  );
  check('For example ` logger . getName () ` returns the name.');
  check('`logger.info ("ready")` remains an inline executable expression.');
});

test('only structured type notation is exempt at the start of a Returns cell', () => {
  for (const value of ['createMemoryHandler()', 'withContext(context)', 'createHandler', 'LogLevel.INFO'])
    assert.throws(
      () => check('| Task | Returns |\n| --- | --- |\n| Configure | **`' + value + '`**<br>A value. |'),
      /[Uu]nlinked API/,
      value
    );
  assert.throws(
    () => check('| Task | Returns |\n| --- | --- |\n| Configure | **`Logger`** is the constructor to call. |'),
    /[Uu]nlinked API/
  );
  check('| Task | Returns |\n| --- | --- |\n| Configure | **`Logger`**<br>The supplied logger. |');
  check('| Task | Returns |\n| --- | --- |\n| Configure | **`LogLevel`** |');
  check('| Task | Returns |\n| --- | --- |\n| Configure | **`Promise<AsyncDeliveryReport>`**<br>A report. |');
  check(
    '| Task | Returns |\n| --- | --- |\n| Configure | **[`createMemoryHandler()`](docs/API.md#creatememoryhandleroptions)** |'
  );
});

test('visible HTML prose and disclosure summaries require correct API links', () => {
  for (const html of [
    '<p>Use <code>createMemoryHandler()</code> for bounded history.</p>',
    '<details>\n<summary>Configure Logger</summary>\n\nDetails.\n\n</details>',
    '<p>Read request.message.</p>',
    '<p>Use <a href="docs/API.md#loggeroptions"><code>createMemoryHandler()</code></a>.</p>'
  ])
    assert.throws(() => check(html), /[Uu]nlinked API|[Ii]ncorrect API link/, html);
  check('<p>Use <a href="docs/API.md#creatememoryhandleroptions"><code>createMemoryHandler()</code></a>.</p>');
  check(
    '<details><summary>Configure <a href="docs/API.md#loggeroptions">Logger</a></summary><p>Details.</p></details>'
  );
});

test('inline HTML anchors preserve their target and stop at their closing tag', () => {
  check('Use <a href="docs/API.md#loggeroptions"><code>Logger</code></a>.');
  check('Use <a href="docs/API.md#loggeroptions">`Logger`</a> or [`LogLevel`](docs/API.md#levelvalue-name).');
  assert.throws(
    () => check('Use <a href="docs/API.md#creatememoryhandleroptions"><code>Logger</code></a>.'),
    /[Ii]ncorrect API link/
  );
  assert.throws(
    () => check('Use <a href="docs/API.md#loggeroptions"><code>Logger</code></a>, then `Logger`.'),
    /[Uu]nlinked API/
  );
  assert.throws(() => check('<p>Logger <a href="docs/API.md#loggeroptions">details</a></p>'), /[Uu]nlinked API/);
});

test('HTML comments and executable code remain excluded while visible code names are checked', () => {
  check('<!-- Use <code>Logger</code> without a link. -->');
  check('<pre><code>Logger();\ncreateHandler();</code></pre>');
  check('<script>Logger(); createHandler();</script>\n<style>.Logger { color: red; }</style>');
  check('<p><code>logger.info("ready")</code> and <code>const logger = new Logger()</code> are examples.</p>');
  assert.throws(() => check('<p><code>createHandler()</code> is the helper.</p>'), /[Uu]nlinked API/);
  assert.throws(() => check('<pre>Logger()</pre>\n\nUse `Logger`.'), /README\.md:3:.*[Uu]nlinked API/);
});

test('HTML entities and nested formatting preserve API identity and accurate locations', () => {
  check('<p><a href="docs/API.md&#35;loggeroptions"><code>Log&#103;er</code></a></p>');
  check('Use <code><a href="docs/API.md#loggeroptions">Logger</a></code>.');
  assert.throws(() => check('<p>\n<code><em>Logger</em></code>\n</p>'), /README\.md:2:.*[Uu]nlinked API/);
  assert.throws(() => check('<p><code>Log&#103;er</code></p>'), /[Uu]nlinked API/);
});

test('HTML tables retain genuine return types without hiding callable labels or headers', () => {
  check(
    '<table>\n<tr><th>Task</th><th>Returns</th></tr>\n<tr><td>Configure</td><td>\n<strong><code>Logger</code></strong><br>A logger.\n</td></tr>\n</table>'
  );
  assert.throws(
    () =>
      check(
        '<table><tr><th>Task</th><th>Returns</th></tr><tr><td>Configure</td><td><strong><code>createHandler()</code></strong></td></tr></table>'
      ),
    /[Uu]nlinked API/
  );
  assert.throws(
    () => check('<table><tr><th>logger.info</th><th>Meaning</th></tr><tr><td>One</td><td>Value</td></tr></table>'),
    /[Uu]nlinked API/
  );
});

test('HTML links handle uppercase markup, implicit closures and prose after examples', () => {
  check('Use <A HREF="docs/API.md#loggeroptions"><CODE>Logger</CODE></A>.');
  check('<p><a href="docs/API.md#loggeroptions">Logger</a><p>Ordinary prose.');
  assert.throws(() => check('<p><a href="docs/API.md#loggeroptions">Logger</a><p>Logger.'), /[Uu]nlinked API/);
  assert.throws(
    () => check('<p>For example <code>logger.getName()</code>. Then use <code>logger.withContext(context)</code>.</p>'),
    /[Uu]nlinked API/
  );
  assert.throws(
    () => check('<p>Use <a href="docs/API.md#loggeroptions"><code>Logger</code></a><br>LogLevel.</p>'),
    /[Uu]nlinked API/
  );
});

test('inline raw-text elements stay excluded and their closing tags restore prose checking', () => {
  for (const tag of ['script', 'style', 'textarea']) {
    check('Use <' + tag + '>Logger()</' + tag + '>, then ordinary text.');
    assert.throws(() => check('Use <' + tag + '>Logger()</' + tag + '>, then Logger.'), /[Uu]nlinked API/, tag);
  }

  check('Use <script>const text = "<b>Logger</b>";</script>, then ordinary text.');
});

test('entity decoding does not turn rendered characters into source-line offsets', () => {
  assert.throws(() => check('<p>&#10;Logger.</p>'), /README\.md:1:9:.*[Uu]nlinked API/);
  assert.throws(() => check('<p>&amp; Logger.</p>'), /README\.md:1:10:.*[Uu]nlinked API/);
});

test('optional HTML row and cell closures retain real return types and check callable names', () => {
  check('<table><tr><th>Task<th>Returns<tr><td>Configure<td><strong><code>Logger</code></strong><br>A logger.</table>');
  assert.throws(
    () =>
      check(
        '<table><tr><th>Task<th>Returns<tr><td>Configure<td><strong><code>createHandler()</code></strong><br>A handler.</table>'
      ),
    /[Uu]nlinked API/
  );
  assert.throws(() => check('<table>Logger</table>'), /[Uu]nlinked API/);
});

test('HTML anchor closures inside excluded headings cannot leak into later prose', () => {
  assert.throws(
    () => check('<a href="docs/API.md#loggeroptions">\n\n# Heading </a>\n\nUse `Logger`.'),
    /[Uu]nlinked API/
  );
  check('# <a href="docs/API.md#loggeroptions">Logger</a>\n\nOrdinary prose.');
});

test('nested raw-text openers can span Markdown block boundaries', () => {
  for (const tag of ['script', 'style', 'textarea']) {
    check('<div>\n<' + tag + '>\n\nLogger();\n\n</' + tag + '>\n</div>');
    assert.throws(
      () => check('<div>\n<' + tag + '>\n\nLogger();\n\n</' + tag + '>\n</div>\n\nUse Logger.'),
      /[Uu]nlinked API/,
      tag
    );
  }
});

test('closing excluded HTML elements inside Markdown containers restores checking immediately', () => {
  for (const tag of ['h1', 'template']) {
    assert.throws(() => check('<' + tag + '>\n\nHeading </' + tag + '>\n\nUse Logger.'), /[Uu]nlinked API/, tag);
    assert.throws(() => check('<' + tag + '>\n\n# Heading </' + tag + '>\n\nUse Logger.'), /[Uu]nlinked API/, tag);
    assert.throws(() => check('<' + tag + '>\n\nHeading </' + tag + '> then Logger.'), /[Uu]nlinked API/, tag);
  }
});

test('HTML text positions preserve CRLF and ordinary characters around decoded entities', () => {
  assert.throws(() => check('<p>\r\nLogger.</p>'), /README\.md:2:1:.*[Uu]nlinked API/);
  assert.throws(() => check('<p>abc\r\nLogger.</p>'), /README\.md:2:1:.*[Uu]nlinked API/);
  assert.throws(() => check('<p>&amp;\r\nLogger.</p>'), /README\.md:2:1:.*[Uu]nlinked API/);
});

test('an anchor opened in an earlier paragraph does not link text after its closing tag', () => {
  assert.throws(() => check('<a href="docs/API.md#loggeroptions">\n\nLogger </a> then Logger.'), /[Uu]nlinked API/);
  check('<a href="docs/API.md#loggeroptions">\n\nLogger </a> then ordinary prose.');
});

test('words inside HTML code do not enable an example exemption in later prose', () => {
  assert.throws(() => check('A <code>for example</code> `logger.getName()`.'), /[Uu]nlinked API/);
});

test('hidden HTML table rows neither produce API findings nor supply visible return-type headers', () => {
  check('<table><template><tr><th>Logger</th></tr></template><tr><td>Ordinary text</td></tr></table>');
  assert.throws(
    () =>
      check(
        '<table><template><tr><th>Returns</th></tr></template><tr><td><strong><code>Logger</code></strong></td></tr></table>'
      ),
    /[Uu]nlinked API/
  );
  check(
    '<table><tr><th>Task</th><th>Returns</th></tr><template><tr><td>Logger</td></tr></template><tr><td>Configure</td><td><strong><code>Logger</code></strong><br>A logger.</td></tr></table>'
  );
});

test('normal documentation verification rejects fresh regenerated prose with a missing API link', () => {
  const { run, npm } = require('./release-tools');
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'go-logs-readme-guard-'));
  const env = { ...process.env, NODE_PATH: path.join(root, 'node_modules') };

  try {
    fs.mkdirSync(path.join(fixture, 'scripts'));
    for (const script of [
      'docs.js',
      'documentation-contexts.js',
      'documentation-schema.js',
      'documentation-documents.js',
      'readme-api-mentions.js',
      'readme-html.js',
      'package-layout.js'
    ])
      fs.copyFileSync(path.join(__dirname, script), path.join(fixture, 'scripts', script));
    fs.writeFileSync(
      path.join(fixture, 'package.json'),
      JSON.stringify({ ...require('../package.json'), type: 'commonjs' })
    );
    fs.writeFileSync(path.join(fixture, 'index.js'), 'module.exports = { alpha() {} };\n');
    fs.writeFileSync(
      path.join(fixture, 'scripts/API.template.md'),
      '# API\n\n## Contents\n{{TOC}}\n\n## API summary\n\n**Package functions**\n\n' +
        '| API | Description | Returns |\n| --- | --- | --- |\n| [`alpha()`](#alpha) | Read events. | `void` |\n' +
        '\n## Package functions\n\n### `alpha()`\n\nReads events.\n'
    );
    fs.writeFileSync(
      path.join(fixture, 'scripts/README.template.md'),
      '# Fixture\n\n## Contents\n{{TOC}}\n\n## Usage\n\nUse [`alpha()`](docs/API.md#alpha).\n\n## API summary\n{{API_SUMMARY}}\n'
    );
    run(process.execPath, ['scripts/docs.js'], { cwd: fixture, env });
    for (const name of ['scripts/README.template.md', 'README.md'])
      fs.appendFileSync(path.join(fixture, name), '\nCall `alpha()`.\n');
    assert.throws(
      () => npm(['run', 'test:docs'], { cwd: fixture, env }),
      /README\.md:\d+:\d+: Unlinked API mention `alpha\(\)`/
    );
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
});
