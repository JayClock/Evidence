import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkLocalizedModel } from './localize-architecture.mjs';

test('ignores model relationship order but rejects changed relationships and sequence order', () => {
  const calls = {
    source: { model: 'client' },
    target: { model: 'server' },
    kind: 'http',
  };
  const stores = {
    source: { model: 'server' },
    target: { model: 'store' },
    kind: 'sql',
  };
  const sequence = {
    title: 'Delivery',
    description: 'Deliver the order',
    variant: 'sequence',
    nodes: [{ id: 'client' }, { id: 'server' }],
    edges: [
      { source: 'client', target: 'server', dir: 'forward', label: 'Order' },
      { source: 'server', target: 'client', dir: 'forward', label: 'Receipt' },
    ],
  };
  const dictionary = {
    views: { delivery: { title: '交付', description: '交付订单' } },
    edgeLabels: { Order: '订单', Receipt: '回执' },
  };
  const en = {
    project: { id: 'evidence' },
    elements: {},
    relations: { calls, stores },
    views: { delivery: sequence },
  };
  const translated = {
    ...sequence,
    ...dictionary.views.delivery,
    edges: sequence.edges.map((edge) => ({
      ...edge,
      label: dictionary.edgeLabels[edge.label],
    })),
  };
  const zh = {
    ...en,
    relations: { stores, calls },
    views: { delivery: translated },
  };
  checkLocalizedModel(en, zh, dictionary);
  assert.throws(
    () => checkLocalizedModel(en, { ...zh, relations: { stores } }, dictionary),
    /Localized model relationships differ/,
  );
  assert.throws(
    () =>
      checkLocalizedModel(
        en,
        {
          ...zh,
          views: {
            delivery: { ...translated, edges: translated.edges.toReversed() },
          },
        },
        dictionary,
      ),
    { code: 'ERR_ASSERTION', message: /^delivery\b/ },
  );
});
