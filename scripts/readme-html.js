'use strict';

const assert = require('node:assert/strict');
const { parsers } = require('prettier/plugins/html');

const excluded = new Set(['pre', 'script', 'style', 'textarea', 'template', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

function decoded(node) {
  const tokens = node.tokens || node.valueTokens;

  if (!tokens) return node.value || '';
  assert(
    tokens.every((token) => typeof token.parts?.[0] === 'string'),
    'Unexpected HTML parser token'
  );

  return tokens.map((token) => token.parts[0]).join('');
}

function href(node) {
  const attribute = node.attrs?.find((attr) => attr.name.toLowerCase() === 'href');

  return attribute ? decoded(attribute) : undefined;
}

function context(stack, url) {
  for (const node of stack) if (node.name === 'a') url = node.url || url;

  return {
    url,
    code: stack.some((node) => node.name === 'code'),
    excluded: stack.some((node) => excluded.has(node.name))
  };
}

function parseFragment(fragment, stack) {
  const prefix = stack.map((node) => node.open).join('');
  const source = prefix + fragment.value;
  let html;

  try {
    try {
      html = parsers.html.parse(source, {});
    } catch (error) {
      if (!/EOF/.test(error.message)) throw error;
      // The parser decides which raw-text element is open, including nested fragments.
      for (const raw of ['script', 'style', 'textarea']) {
        try {
          html = parsers.html.parse(source + '</' + raw + '>', {});
          break;
        } catch {
          // A different raw-text element may still require its closing tag.
        }
      }

      if (!html) throw error;
      const removeSyntheticEnd = (node) => {
        if (node.endSourceSpan?.start.offset >= source.length) node.endSourceSpan = null;
        for (const child of node.children || []) removeSyntheticEnd(child);
      };

      removeSyntheticEnd(html);
    }
  } catch (error) {
    throw new Error('Invalid README HTML at line ' + fragment.position.start.line + ': ' + error.message, {
      cause: error
    });
  }

  assert(html.kind === 'root' && Array.isArray(html.children), 'Unexpected HTML parser result');
  const next = [];

  function point(sourceOffset) {
    const offset = Math.max(0, sourceOffset - prefix.length);
    const lines = fragment.value.slice(0, offset).split(/\r\n|\r|\n/);

    return {
      line: fragment.position.start.line + lines.length - 1,
      column: lines.length === 1 ? fragment.position.start.column + offset : lines.at(-1).length + 1
    };
  }

  function position(node) {
    return { start: point(node.sourceSpan.start.offset) };
  }

  function textPoint(node, index) {
    let start = 0;

    for (const token of node.tokens || []) {
      const value = token.parts[0];

      if (index < start + value.length) {
        const raw = token.sourceSpan.toString();
        const entity = token.parts.length === 2 && token.parts[1] === raw;
        let offset = 0;

        if (!entity) {
          for (let character = 0; character < index - start; character++) {
            if (raw[offset] === '\r' && raw[offset + 1] === '\n') offset++;
            offset++;
          }
        }

        return point(token.sourceSpan.start.offset + offset);
      }

      start += value.length;
    }

    return point(node.sourceSpan.start.offset);
  }

  function active(node) {
    if (node.kind === 'element') {
      if (node.isVoid || node.isSelfClosing || node.endSourceSpan) return;
      next.push({ name: node.name.toLowerCase(), open: node.startSourceSpan.toString(), url: href(node) });
    }

    const last = node.children?.at(-1);

    if (last) active(last);
  }

  function textIn(node) {
    if (node.kind === 'comment') return '';
    if (node.kind === 'text') return decoded(node);

    return (node.children || []).map(textIn).join('');
  }

  function hasAnchor(node) {
    return node.name?.toLowerCase() === 'a' || (node.children || []).some(hasAnchor);
  }

  function convert(node, code = false, end = Infinity, omitted) {
    if (node.sourceSpan.start.offset >= end || omitted?.has(node)) return;
    if (node.kind === 'comment' || node.kind === 'docType') return;
    if (node.kind === 'text')
      return {
        type: code ? 'inlineCode' : 'text',
        value: decoded(node),
        position: position(node),
        positionAt: (index) => textPoint(node, index)
      };
    assert(['root', 'element'].includes(node.kind), 'Unsupported README HTML node: ' + node.kind);
    const name = node.name?.toLowerCase();

    if (excluded.has(name)) return;
    const children = () =>
      (node.children || []).map((child) => convert(child, code || name === 'code', end, omitted)).filter(Boolean);

    if (name === 'code' && !hasAnchor(node)) {
      const first = node.children?.find((child) => child.kind !== 'comment');

      return { type: 'inlineCode', value: textIn(node), position: position(first || node) };
    }

    if (name === 'table') {
      const rows = [];
      const cells = [];
      const collect = (element) => {
        if (excluded.has(element.name?.toLowerCase())) return;
        if (element !== node && element.name?.toLowerCase() === 'table') return;
        if (element.name?.toLowerCase() === 'tr') rows.push(element);
        if (['td', 'th'].includes(element.name?.toLowerCase())) cells.push(element);
        for (const child of element.children || []) collect(child);
      };

      collect(node);
      rows.sort((a, b) => a.sourceSpan.start.offset - b.sourceSpan.start.offset);
      cells.sort((a, b) => a.sourceSpan.start.offset - b.sourceSpan.start.offset);
      if (!rows.length) return { type: 'root', children: children() };
      const table = {
        type: 'table',
        children: rows.map((row, index) => {
          const rowEnd = Math.min(end, rows[index + 1]?.sourceSpan.start.offset ?? Infinity);
          const columns = cells.filter(
            (cell) =>
              cell.sourceSpan.start.offset > row.sourceSpan.start.offset && cell.sourceSpan.start.offset < rowEnd
          );

          return {
            type: 'tableRow',
            children: columns.map((cell, column) => ({
              type: 'tableCell',
              children: cell.children
                .map((child) =>
                  convert(
                    child,
                    false,
                    Math.min(rowEnd, columns[column + 1]?.sourceSpan.start.offset ?? Infinity),
                    omitted
                  )
                )
                .filter(Boolean)
            }))
          };
        })
      };
      const covered = new Set([...(omitted || []), ...cells]);

      return {
        type: 'root',
        children: [table, ...node.children.map((child) => convert(child, code, end, covered)).filter(Boolean)]
      };
    }

    return {
      type: name === 'a' ? 'link' : ['strong', 'b'].includes(name) ? 'strong' : name === 'br' ? 'htmlBreak' : 'root',
      url: name === 'a' ? href(node) : undefined,
      children: children(),
      position: position(node)
    };
  }

  active(html);

  return { tree: convert(html), stack: next };
}

module.exports = { parseFragment, context };
