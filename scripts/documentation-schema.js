'use strict';

const assert = require('node:assert/strict');
const { contextForTitle, qualifySignature, sharesContract } = require('./documentation-contexts');

function headingsIn(text) {
  let fence;
  const counts = new Map();
  const headings = [];
  const anchorIds = new Set();
  let aliases = [];
  const lines = text.replace(/\r\n/g, '\n').split('\n');

  for (const [index, line] of lines.entries()) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);

    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim())
        fence = undefined;
      continue;
    }

    if (marker) {
      fence = marker[1];
      continue;
    }

    const explicit = /^<a (?:id|name)="([A-Za-z0-9_-]+)"><\/a>$/.exec(line);

    if (explicit) {
      assert(!anchorIds.has(explicit[1]), 'Duplicate documentation anchor: ' + explicit[1]);
      anchorIds.add(explicit[1]);
      aliases.push(explicit[1]);
      continue;
    }

    const match = /^(#{1,6}) (.+)$/.exec(line);

    if (!match) continue;
    if (aliases.length)
      assert.equal(lines[index - 1].trim(), '', 'Explicit anchors need a blank line before their heading');
    const title = match[2];
    const slug = title
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, '')
      .replace(/\s/g, '-');
    const count = counts.get(slug) || 0;

    counts.set(slug, count + 1);
    const anchor = slug + (count ? '-' + count : '');

    assert(!anchorIds.has(anchor), 'Duplicate documentation anchor: ' + anchor);
    anchorIds.add(anchor);
    headings.push({ title, level: match[1].length, index, anchor, aliases });
    aliases = [];
  }

  return { headings, lines };
}

function summaryReferences(text) {
  const { headings, lines } = headingsIn(text);
  const summary = headings.find((h) => h.level === 2 && h.title === 'API summary');

  assert.ok(summary, 'Missing API summary');
  const end = headings.find(
    (h) => h.index > summary.index && h.level === 2 && ['Behaviour', 'TypeScript', 'Performance'].includes(h.title)
  );
  const details = headings.filter((h) => h.index > summary.index && (!end || h.index < end.index));
  const titles = new Set();
  let detailContext;
  const detailSignatures = new Map();

  for (const heading of details) {
    if (heading.level === 2) detailContext = heading.title;
    const signature =
      heading.level === 3 && /^`[^`]+`$/.test(heading.title)
        ? qualifySignature(heading.title.slice(1, -1), detailContext)
        : heading.title;
    const key = heading.level + ':' + signature;

    assert.ok(!titles.has(key), 'Duplicate API reference section: ' + signature);
    titles.add(key);
    detailSignatures.set(heading, signature);
  }

  const after = details.find((h) => h.level === 2);
  const rows = lines.slice(summary.index + 1, after ? after.index : end?.index);
  const entries = new Map();

  for (let i = summary.index + 1; i < (end ? end.index : lines.length); i++) {
    if (!lines[i].startsWith('| Parameter |')) continue;
    const columns = lines[i]
      .split(/(?<!\\)\|/)
      .slice(1, -1)
      .map((cell) => cell.trim());
    const hasDefault = columns.includes('Default');

    assert.deepEqual(
      columns,
      hasDefault ? ['Parameter', 'Type', 'Default', 'Description'] : ['Parameter', 'Type', 'Description'],
      'Parameter table columns'
    );
    const defaults = [];

    for (let j = i + 2; j < lines.length && lines[j].startsWith('|'); j++) {
      const cells = lines[j]
        .split(/(?<!\\)\|/)
        .slice(1, -1)
        .map((cell) => cell.trim());

      assert.equal(cells.length, columns.length, 'Parameter table row width');
      assert.ok(cells.every(Boolean), 'Parameter table cells must be populated');
      if (hasDefault) defaults.push(cells[2]);
    }

    if (hasDefault)
      assert.ok(
        defaults.some((value) => value !== '—'),
        'Required-only parameter tables omit Default'
      );
  }

  let fence;
  let context;
  let propertyTable = false;
  const summaryContexts = new Set();

  for (const [offset, line] of rows.entries()) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);

    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim())
        fence = undefined;
      continue;
    }

    if (marker) {
      fence = marker[1];
      continue;
    }

    const group = /^\*\*(.+)\*\*$/.exec(line);

    if (group) {
      context = group[1];
      assert(contextForTitle(context), 'Unknown API context: ' + context);
      assert(!summaryContexts.has(context), 'Duplicate API context: ' + context);
      summaryContexts.add(context);
    }

    if (!line.startsWith('|')) continue;
    const cells = line
      .split(/(?<!\\)\|/)
      .slice(1, -1)
      .map((cell) => cell.trim());

    if (cells.every((cell) => /^:?-+:?$/.test(cell))) continue;
    if (cells[0] === 'API') {
      propertyTable = cells.length === 2;
      assert.deepEqual(
        cells,
        propertyTable ? ['API', 'Description'] : ['API', 'Description', 'Returns'],
        'API summary columns'
      );
      continue;
    }

    assert.equal(cells.length, propertyTable ? 2 : 3, 'API summary row width must match its header');
    assert.ok(cells[1] && (propertyTable || cells[2]), 'API summary description and return type are required');
    const link = /^\[`([^`]+)`\]\(#([^)]+)\)$/.exec(cells[0]);

    assert.ok(link, 'Every API summary row needs one linked call form: ' + cells[0]);
    const [, displaySignature, anchor] = link;
    const signature = qualifySignature(displaySignature, context);

    if (propertyTable) assert.ok(!signature.includes('('), 'Callable API rows require a Returns column');
    else if (!signature.includes('('))
      assert.equal(cells[2], '—', 'Non-callable API rows use — in Returns; describe the value in Description');
    assert.ok(!entries.has(signature), 'Duplicate public API reference: ' + signature);
    const target = details.find((h) => h.anchor === anchor || h.aliases.includes(anchor));

    assert.ok(
      target && target.level === 3 && /^`[^`]+`$/.test(target.title) && target.index > (after?.index ?? summary.index),
      'Missing API detail target: ' + anchor
    );
    const targetSignature = detailSignatures.get(target);

    assert.ok(
      sharesContract(signature, targetSignature),
      'API summary signature does not match its detail target: ' + signature + ' -> ' + targetSignature
    );
    const next = headings.find((h) => h.index > target.index && h.level <= target.level);
    const body = lines
      .slice(target.index + 1, next ? next.index : lines.length)
      .join('\n')
      .replace(/<!--[^]*?-->/g, '')
      .replace(/(`{3,}|~{3,})[^]*?\1/g, '')
      .trim();

    assert.ok(/[A-Za-z]/.test(body), 'API detail has no explanatory text: ' + anchor);
    entries.set(signature, {
      anchor,
      target,
      displaySignature,
      targetSignature,
      group: context,
      rowIndex: summary.index + 1 + offset
    });
  }

  return { entries, headings };
}

function contents(text, selected = []) {
  return headingsIn(text)
    .headings.filter((h) => (h.level === 2 && h.title !== 'Contents') || (h.level === 3 && selected.includes(h.title)))
    .map((h) => (h.level === 3 ? '  ' : '') + `- [${h.title}](#${h.anchor})`)
    .join('\n');
}

module.exports = { headingsIn, summaryReferences, contents };
