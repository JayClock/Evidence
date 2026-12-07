import { expect, it } from 'vitest';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { fieldFor } from '../delivery.js';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import { createProcurementModel } from '@evidence-poc/evidence-model-core/testing';

it('classifies fields without needing a projection or filesystem', () => {
  const graph = createDomainGraph({
    manifest: {
      type: 'fm_model',
      schemaVersion: '11.0',
      id: 'test',
      name: 'test',
      version: '1',
      ruleLanguage: 'CEL',
      entryContextRefs: [],
    },
    entities: [],
    stories: [],
    relationships: [],
    rules: [],
  } satisfies DomainModelDocument);
  const field = {
    name: 'amount',
    label: '金额',
    meaning: '金额',
    valueType: 'decimal' as const,
  };
  expect(
    fieldFor(field, graph, 'c9cfedf7-fbe5-5670-a2c7-5055f660708e').reason,
  ).toBe('caller');
  expect(
    fieldFor(
      { ...field, name: 'observed_at', valueType: 'timestamp' },
      graph,
      'c9cfedf7-fbe5-5670-a2c7-5055f660708e',
    ).reason,
  ).toBe('caller');
  expect(
    fieldFor(
      {
        ...field,
        name: 'confirmed_at',
        valueType: 'timestamp',
        timeRole: 'occurrence',
        required: true,
        keyData: true,
      },
      graph,
      'c9cfedf7-fbe5-5670-a2c7-5055f660708e',
    ).reason,
  ).toBe('service-time');
  // A dangling derivation never accidentally becomes caller input.
  expect(
    fieldFor(
      { ...field, derivedByRuleRef: 'rule.missing' },
      graph,
      'c9cfedf7-fbe5-5670-a2c7-5055f660708e',
    ),
  ).toMatchObject({ reason: 'derived', ruleRef: 'rule.missing' });
});

it('distinguishes an entity identity from caller-owned and derived business references', () => {
  const graph = createDomainGraph(createProcurementModel());
  const contract = graph
    .entities()
    .find(
      ({ kind, category }) => category === 'evidence' && kind === 'contract',
    )!;
  const product = graph.entities().find(({ kind }) => kind === 'thing')!;
  const identity = {
    name: 'id',
    valueType: 'id',
    label: '标识',
    meaning: '实体标识',
  } as const;
  for (const entity of [contract, product])
    expect(fieldFor(identity, graph, entity.id)).toMatchObject({
      reason: 'service-id',
      required: true,
    });
  const reference = { ...identity, name: 'product_id', required: true };
  expect(fieldFor(reference, graph, contract.id).reason).toBe('caller');
  expect(
    fieldFor(
      { ...reference, derivedByRuleRef: 'rule.reference' },
      graph,
      contract.id,
    ).reason,
  ).toBe('derived');
  expect(
    fieldFor(
      { ...identity, name: 'title', valueType: 'string' },
      graph,
      product.id,
    ).reason,
  ).toBe('service-value');
  expect(
    fieldFor(
      { ...reference, source: { kind: 'request-input' } },
      graph,
      product.id,
    ).reason,
  ).toBe('caller');
});
