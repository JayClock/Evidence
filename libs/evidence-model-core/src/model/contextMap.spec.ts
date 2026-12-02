import { describe, expect, it } from 'vitest';
import { createEmptyDomainModel } from '@evidence-poc/evidence-schema';
import { contractModel, link } from '../../tests/support/contractContexts.js';
import { deriveContextMapGraph, orderContractContexts } from './contextMap.js';
import { createDomainGraph } from './graph.js';

it('counts a request closed by a local evidence socket exactly once', () => {
  const model = contractModel('core', 'external');
  model.entities.push({
    type: 'entity',
    category: 'evidence',
    kind: 'fulfillment_request',
    id: 'bill',
    name: 'Payment Collection',
    label: '收款',
    contextRef: 'core',
  });
  const use = link('bill', 'core.socket');
  model.relationships.push(
    link('bill', 'external.socket'),
    link('core.socket', 'bill'),
    { ...use, flowKind: 'escalation' },
  );
  const count = () =>
    deriveContextMapGraph(createDomainGraph(model)).clusters.find(
      ({ id }) => id === 'core',
    )!.counts.pairs;
  expect(count()).toBe(0);
  model.relationships.push(use, { ...use, id: 'duplicate' });
  expect(
    createDomainGraph(model)
      .fulfillmentPair('bill')
      ?.confirmationRoles.map(({ id }) => id),
  ).toEqual(['core.socket']);
  expect(count()).toBe(1);
});

it('traces both the placeholder and concrete providers of a capability', () => {
  const model = contractModel('core', 'external');
  model.entities.push({
    type: 'entity',
    category: 'role',
    kind: 'context',
    id: 'wallet',
    name: 'Wallet',
    label: '钱包',
    contextRef: 'core',
  });
  const use = link('core.receipt', 'core.socket');
  const placeholder = link('wallet', 'core.socket', 'plays_role');
  const binding = link('external', 'wallet', 'plays_role');
  const concrete = link('external.receipt', 'core.socket', 'plays_role');
  const map = () => deriveContextMapGraph(createDomainGraph(model));
  model.relationships.push(use, placeholder);
  expect(map().clusters[0]?.sockets[0]).toMatchObject({
    providerRefs: [],
    placeholderContextRoleRefs: ['wallet'],
  });
  expect(map().edges).toEqual([]);
  model.relationships.push(binding, concrete);
  expect(map().clusters[0]?.sockets[0]).toMatchObject({
    providerRefs: ['external.receipt'],
    placeholderContextRoleRefs: ['wallet'],
  });
  expect(map().edges).toMatchObject([
    {
      kind: 'capability',
      sourceRef: 'core',
      targetRef: 'external',
      socketRefs: ['core.socket'],
      originRefs: [use.id, placeholder.id, binding.id, concrete.id].sort(),
    },
  ]);
  model.relationships = [binding];
  expect(map().edges).toMatchObject([
    { kind: 'capability', socketRefs: [], originRefs: [binding.id] },
  ]);
});

it('attributes a domain dependency to the referenced persistent resource', () => {
  const model = contractModel('core');
  model.entities.push(
    {
      type: 'entity',
      category: 'context',
      kind: 'domain',
      id: 'catalog',
      name: 'Catalog',
      label: '目录',
    },
    {
      type: 'entity',
      category: 'role',
      kind: 'domain',
      contextRef: 'core',
      id: 'assessor',
      name: 'Assessor',
      label: '评估员',
    },
  );
  model.entities.push({
    type: 'entity',
    id: 'inventory',
    category: 'participant',
    kind: 'thing',
    contextRef: 'catalog',
    name: 'Inventory',
    label: '库存',
  });
  const use = link('core.receipt', 'inventory');
  model.relationships.push(use, link('core.receipt', 'assessor'));
  expect(deriveContextMapGraph(createDomainGraph(model)).edges).toMatchObject([
    {
      kind: 'domain',
      sourceRef: 'core',
      targetRef: 'catalog',
      originRefs: [use.id],
    },
  ]);
});

it.each([
  ['rfp', 'thing.column'],
  ['proposal', 'party.publisher'],
] as const)(
  'derives the domain dependency of a standalone %s anchor',
  (kind, anchorRef) => {
    const model = createEmptyDomainModel();
    const evidenceRef = `${kind}.subscription`;
    model.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'pre_contract',
        id: 'context.sales',
        name: 'Sales',
        label: '订阅洽谈',
      },
      {
        type: 'entity',
        category: 'context',
        kind: 'domain',
        id: 'context.publishing',
        name: 'Publishing',
        label: '出版领域',
      },
      {
        type: 'entity',
        category: 'participant',
        kind: 'party',
        id: 'party.publisher',
        name: 'Publisher',
        label: '出版方',
        contextRef: 'context.publishing',
      },
      {
        type: 'entity',
        category: 'participant',
        kind: 'thing',
        id: 'thing.column',
        name: 'Column',
        label: '专栏',
        contextRef: 'context.publishing',
      },
      {
        type: 'entity',
        category: 'participant',
        kind: 'party',
        id: 'party.reader',
        name: 'Reader',
        label: '读者',
      },
      {
        type: 'entity',
        category: 'evidence',
        kind,
        id: evidenceRef,
        name: 'Subscription',
        label: '专栏订阅',
        contextRef: 'context.sales',
        anchorRef,
      },
    );
    const { clusters, edges } = deriveContextMapGraph(createDomainGraph(model));
    expect(edges).toMatchObject([
      {
        kind: 'domain',
        sourceRef: 'context.sales',
        targetRef: 'context.publishing',
        originRefs: [evidenceRef],
      },
    ]);
    expect(
      clusters.find(({ id }) => id === 'context.publishing')?.counts.subjects,
    ).toBe(2);
  },
);

describe('orderContractContexts', () => {
  it('prioritizes entry contracts among independent contexts and keeps drafts without roots', () => {
    const model = contractModel('c', 'b', 'a');
    model.entities.push({
      type: 'entity',
      category: 'context',
      kind: 'contract',
      id: 'draft',
      name: 'Draft Agreement',
      label: '草案',
    });
    model.manifest.entryContextRefs = ['draft', 'b'];
    expect(orderContractContexts(createDomainGraph(model))).toEqual([
      {
        contextId: 'b',
        contractRef: 'b.agreement',
        label: '合同2',
        isEntry: true,
        dependsOnContextIds: [],
      },
      {
        contextId: 'draft',
        contractRef: null,
        label: '草案',
        isEntry: true,
        dependsOnContextIds: [],
      },
      {
        contextId: 'a',
        contractRef: 'a.agreement',
        label: '合同3',
        isEntry: false,
        dependsOnContextIds: [],
      },
      {
        contextId: 'c',
        contractRef: 'c.agreement',
        label: '合同1',
        isEntry: false,
        dependsOnContextIds: [],
      },
    ]);
  });

  it('emits consumers before providers across multiple levels and deduplicates parallel dependency kinds', () => {
    const model = contractModel('z-core', 'b-payment', 'a-bank', 'c-audit');
    model.manifest.entryContextRefs = ['a-bank'];
    model.relationships.push(
      link('b-payment.receipt', 'z-core.socket', 'plays_role'),
      link('z-core.agreement', 'b-payment.receipt'),
      link('a-bank.receipt', 'b-payment.socket', 'plays_role'),
      link('z-core.agreement', 'c-audit.receipt'),
    );
    const ordered = orderContractContexts(createDomainGraph(model));
    expect(
      ordered.map(({ contextId, dependsOnContextIds }) => [
        contextId,
        dependsOnContextIds,
      ]),
    ).toEqual([
      ['z-core', ['b-payment', 'c-audit']],
      ['b-payment', ['a-bank']],
      ['a-bank', []],
      ['c-audit', []],
    ]);
    model.entities.reverse();
    model.relationships.reverse();
    expect(orderContractContexts(createDomainGraph(model))).toEqual(ordered);
  });

  it('emits ready nodes first, then all nodes blocked by a cycle in entry and ID order', () => {
    const model = contractModel('a', 'b', 'c', 'z');
    model.manifest.entryContextRefs = ['c'];
    model.relationships.push(
      link('b.agreement', 'c.receipt'),
      link('c.agreement', 'b.receipt'),
      link('c.agreement', 'a.receipt'),
    );
    expect(
      orderContractContexts(createDomainGraph(model)).map(
        (flow) => flow.contextId,
      ),
    ).toEqual(['z', 'c', 'a', 'b']);
  });
});
