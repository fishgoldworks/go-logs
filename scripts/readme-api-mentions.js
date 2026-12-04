'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { parsers } = require('prettier/plugins/markdown');
const { summaryReferences, headingsIn } = require('./documentation-schema');
const html = require('./readme-html');

function inventory(reference) {
  const names = new Map();

  for (const [signature, entry] of summaryReferences(reference).entries) {
    const name = signature.replace(/^new /, '').replace(/\(.*/, '');
    const short = entry.displaySignature.replace(/^new /, '').replace(/\(.*/, '');
    const callable = signature.includes('(');
    const targets = new Set([entry.anchor, entry.target.anchor, ...entry.target.aliases]);
    const parameters = /\((.*)\)/.exec(signature)?.[1] || '';
    const maxArgs = parameters.includes('...') ? Infinity : parameters ? parameters.split(',').length : 0;
    const receiver =
      !['Constructors', 'Package functions', 'Package values'].includes(entry.group) && /^[a-z_$]/.test(name)
        ? name.split('.')[0]
        : undefined;

    function add(label, bare) {
      const existing = names.get(label) || { bare: false, targets: new Set(), maxArgs: 0, receiver, callable };

      existing.bare ||= bare;
      existing.type ||= entry.group === 'Constructors' && label === name;
      existing.maxArgs = Math.max(existing.maxArgs, maxArgs);
      for (const target of targets) existing.targets.add(target);
      names.set(label, existing);
    }

    add(name, true);
    if (callable) add(short, !['get', 'valueOf', 'clear', 'memory', 'consume'].includes(short));
    else if (/^[A-Z][A-Z_]+$/.test(short)) add(short, true);
    if (name.startsWith('logger.')) add('defaultLogger.' + name.slice('logger.'.length), true);
  }

  return names;
}

function spelling(value) {
  return value
    .trim()
    .replace(/\s*\.\s*/g, '.')
    .replace(/^new\s+/, 'new ')
    .replace(/\s+\(/, '(');
}

function apiName(value, names) {
  value = spelling(value);
  const match = /^(?:new )?([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)(?:\(([^()]*)\))?$/.exec(value);

  if (!match) return;
  const entry = names.get(match[1]);

  if (!entry || (match[2] === undefined && !entry.bare)) return;
  if (match[2]?.trim()) {
    const args = match[2].split(',').map((arg) => arg.trim());

    if (
      args.length > entry.maxArgs ||
      args.some(
        (arg) =>
          !/^(?:\.\.\.)?[A-Za-z_$][\w$]*\??$/.test(arg) || /^(?:true|false|null|undefined|NaN|Infinity)$/.test(arg)
      )
    )
      return;
  }

  return entry;
}

function plainText(node) {
  return node.value || node.children?.map(plainText).join('') || '';
}

function validateReadmeMentions(documents) {
  if (!documents['docs/API.md']) return;
  const names = inventory(documents['docs/API.md']);
  const errors = [];

  for (const [file, text] of Object.entries(documents)) {
    if (!/(?:^|\/)README(?:_V2)?\.md$/i.test(file)) continue;
    const tree = parsers.markdown.parse(text, { filepath: file });

    assert(tree.type === 'root' && Array.isArray(tree.children), 'Unexpected Markdown parser result');
    const definitions = new Map();
    let htmlStack = [];
    const normalize = (id) => id.trim().replace(/\s+/g, ' ').toLowerCase();

    function definitionsIn(node) {
      if (node.type === 'definition' && !definitions.has(normalize(node.identifier)))
        definitions.set(normalize(node.identifier), node.url);
      for (const child of node.children || []) definitionsIn(child);
    }

    definitionsIn(tree);
    const navigation = new Map(
      headingsIn(text).headings.map((heading) => [heading.anchor, heading.title.replace(/`/g, '')])
    );

    function check(value, node, url) {
      const entry = apiName(value, names);

      if (!entry) return;
      const location = file + ':' + node.position.start.line + ':' + node.position.start.column;
      const target = path.posix.relative(path.posix.dirname(file), 'docs/API.md') + '#' + [...entry.targets][0];

      if (!url) {
        errors.push(location + ': Unlinked API mention `' + value + '`; link to ' + target);

        return;
      }

      const [document, fragment] = url.split('#');
      const destination = path.posix.normalize(path.posix.join(path.posix.dirname(file), document));

      if (destination !== 'docs/API.md' || !entry.targets.has(fragment))
        errors.push(location + ': Incorrect API link for `' + value + '`; link to ' + target);
    }

    function visit(node, url, example = false) {
      if (node.type === 'html') {
        const fragment = html.parseFragment(node, htmlStack);

        htmlStack = [];
        visit(fragment.tree, url, example);
        htmlStack = fragment.stack;

        return;
      }

      const context = html.context(htmlStack, url);

      if (context.excluded && !node.children?.length) return;
      if (context.code && node.type === 'text') node = { ...node, type: 'inlineCode' };
      if (node.type === 'heading') {
        const tags = (child) => {
          if (child.type === 'html') htmlStack = html.parseFragment(child, htmlStack).stack;
          else for (const item of child.children || []) tags(item);
        };

        tags(node);

        return;
      }

      if (['code', 'definition', 'image', 'imageReference', 'yaml', 'toml'].includes(node.type)) return;
      if (node.type === 'link') url = node.url;
      if (node.type === 'linkReference') url = definitions.get(normalize(node.identifier));
      if (
        ['link', 'linkReference'].includes(node.type) &&
        url?.startsWith('#') &&
        navigation.get(url.slice(1)) === plainText(node) &&
        !apiName(plainText(node), names)
      )
        return;
      if (node.type === 'inlineCode') {
        // Explicit examples of caller-named receivers remain plain expressions.
        const entry = apiName(node.value, names);
        const value = spelling(node.value);
        const expression =
          entry?.receiver &&
          (value.startsWith(entry.receiver + '.') || value.startsWith(entry.receiver + '(')) &&
          (!entry.callable || value.endsWith(')'));

        if (context.url || !example || !expression) check(node.value, node, context.url);

        return;
      }

      if (node.type === 'text') {
        for (const match of node.value.matchAll(/\b[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*(?:\s*\([^()\n]*\))?/g)) {
          if (!/[A-Z_(.]/.test(match[0])) continue;
          const before = node.value[match.index - 1] || '';
          const after = node.value[match.index + match[0].length] || '';

          if (/[\w$/.-]/.test(before) || /[\w$/-]/.test(after)) continue;
          const prefix = node.value.slice(0, match.index).split('\n');
          const start = node.positionAt?.(match.index) || {
            line: node.position.start.line + prefix.length - 1,
            column: prefix.length === 1 ? node.position.start.column + match.index : prefix.at(-1).length + 1
          };

          check(match[0], { position: { start } }, context.url);
        }

        return;
      }

      if (node.type === 'table' && node.children.length) {
        const returns = node.children[0].children.findIndex((cell) => plainText(cell).trim() === 'Returns');

        for (const [rowIndex, row] of node.children.entries()) {
          for (const [column, cell] of row.children.entries()) {
            const content = cell.children.filter((child) => child.type !== 'text' || child.value.trim());
            const first = content[0];
            const following = content[1];
            const type =
              column === returns &&
              rowIndex > 0 &&
              first?.type === 'strong' &&
              first.children.length === 1 &&
              first.children[0].type === 'inlineCode' &&
              names.get(spelling(first.children[0].value))?.type &&
              (!following ||
                following.type === 'htmlBreak' ||
                (following.type === 'html' && /^<br\s*\/?\s*>$/i.test(following.value)));

            for (const child of content.slice(type ? 1 : 0)) visit(child, url);
          }
        }

        return;
      }

      for (const child of node.children || []) {
        const visible = html.context(htmlStack);

        visit(child, url, example);
        if (child.type === 'text' && !visible.excluded && !visible.code) {
          for (const marker of child.value.matchAll(/\bfor example\b|[.!?](?:\s|$)/gi))
            example = /^for example$/i.test(marker[0]);
        }
      }
    }

    visit(tree);
  }

  assert.equal(errors.length, 0, errors.join('\n'));
}

module.exports = validateReadmeMentions;
