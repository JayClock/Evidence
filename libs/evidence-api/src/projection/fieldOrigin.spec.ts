import { expect, it } from 'vitest';
import { createDomainGraph } from '@evidence/model-core';
import { fieldFor } from '../delivery.js';
import type { DomainModelDocument } from '@evidence/schema';
import { createProcurementModel } from '@evidence/model-core/testing';
import { createAcceptanceModel } from '../testing/acceptance.js';

it('classifies fields without needing a projection or filesystem', () => {
  const graph = createDomainGraph({
    manifest: {
      type: 'fm_model',
      id: 'test',
      name: 'test',
      ruleLanguage: 'CEL',
      entryContextRefs: [],
    },
    entities: [],
    stories: [],
    readStories: [],
    journeys: [],
    relationships: [],
    rules: [],
  } satisfies DomainModelDocument);
  const field = {
    name: 'amount',
    label: '金额',
    meaning: '金额',
    valueType: 'decimal' as const,
    required: false,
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
  const time = { ...field, valueType: 'timestamp' } as const;
  const ref = 'c9cfedf7-fbe5-5670-a2c7-5055f660708e';
  expect(fieldFor({ ...time, timeRole: 'start' }, graph, ref).reason).toBe(
    'service-time',
  );
  const deadline = {
    ...time,
    name: 'expired_at',
    timeRole: 'deadline',
  } as const;
  expect(fieldFor(deadline, graph, ref).reason).toBe('caller');
  expect(
    fieldFor({ ...deadline, derivedByRuleRef: 'rule.deadline' }, graph, ref)
      .reason,
  ).toBe('derived');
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
    required: false,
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
    fieldFor({ ...reference, source: { kind: 'fact' } }, graph, product.id)
      .reason,
  ).toBe('caller');
});

it('inherits evidence fields without crossing the contract signing boundary', () => {
  const graph = createDomainGraph(createAcceptanceModel());
  const contract = graph
    .entities()
    .find(({ key }) => key === 'contract.agreement')!;
  const proposal = graph.entities().find(({ kind }) => kind === 'proposal')!;
  const field = {
    name: 'origin_time',
    label: '来源时间',
    meaning: '上游凭证形成时间',
    required: true,
    valueType: 'timestamp' as const,
  };
  for (const kind of ['fulfillment_request', 'fulfillment_confirmation']) {
    const target = graph.entities().find((entity) => entity.kind === kind)!;
    expect(
      fieldFor(
        {
          ...field,
          source: {
            kind: 'reference',
            entityRef: contract.id,
            attribute: 'signed_at',
          },
        },
        graph,
        target.id,
      ).reason,
    ).toBe('service-value');
  }
  expect(
    fieldFor(
      {
        ...field,
        source: {
          kind: 'reference',
          entityRef: proposal.id,
          attribute: 'started_at',
        },
      },
      graph,
      contract.id,
    ).reason,
  ).toBe('caller');
});
