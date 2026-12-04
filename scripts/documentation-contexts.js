'use strict';

const assert = require('node:assert/strict');

const contexts = [
  { title: 'Constructors', owner: '', legacy: [] },
  { title: 'Package values', owner: '', legacy: [] },
  {
    title: 'Logger instance methods',
    owner: 'logger',
    legacy: ['logger-configuration', 'logging']
  },
  {
    title: 'Package functions',
    owner: '',
    legacy: ['handlers']
  },
  {
    title: 'LogLevel static members',
    owner: 'LogLevel',
    legacy: ['levels', 'properties-and-constants', 'level-static-members']
  },
  {
    title: 'LogLevel instance members',
    owner: 'level',
    legacy: ['level-instance-members']
  },
  {
    title: 'LogRequest fields',
    owner: 'request',
    legacy: []
  },
  {
    title: 'Async delivery members',
    owner: 'delivery',
    legacy: []
  },
  {
    title: 'Memory handler members',
    owner: 'memory',
    legacy: []
  }
];

function contextForTitle(title) {
  return contexts.find((context) => context.title === title);
}

function contextForSignature(signature) {
  if (signature === 'defaultLogger') return contextForTitle('Package values');
  if (/^(?:new )?(?:Logger|LogLevel|LogRequest)\(/.test(signature)) return contextForTitle('Constructors');
  const prefix = /^(logger|Logger|LogLevel|level|request|memory|delivery)\./.exec(signature);

  if (prefix) return contexts.find((context) => context.owner === prefix[1]);
  if (signature.startsWith('memory(')) return contextForTitle('Memory handler members');

  return contextForTitle('Package functions');
}

function qualifySignature(signature, title) {
  const context = contextForTitle(title);

  assert(context, 'Missing or unknown API context: ' + title);
  let qualified = signature;

  if (context.owner && !(context.owner === 'memory' && signature.startsWith('memory('))) {
    assert(
      !/^(?:logger|Logger|LogLevel|level|request|memory|delivery)\./.test(signature),
      'Grouped API labels omit their owner prefix: ' + signature
    );
    qualified = context.owner + '.' + signature;
  }

  assert.equal(contextForSignature(qualified).title, title, 'API signature is in the wrong context: ' + signature);

  return qualified;
}

function sharesContract(signature, target) {
  const form = signature.replace(/^new /, '');
  const detail = target.replace(/^new /, '');

  if (form === detail) return true;

  return /^[A-Za-z_$][\w$]*\(/.test(form) && detail === 'logger.' + form;
}

module.exports = { contexts, contextForTitle, contextForSignature, qualifySignature, sharesContract };
