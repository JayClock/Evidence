import { describe, expect, it } from 'vitest';
import { createEmptyDomainModel } from '@evidence-poc/evidence-schema';
import { contractModel, link } from '../../tests/support/contractContexts.js';
import { deriveContextMapGraph, orderContractContexts } from './contextMap.js';
import { createDomainGraph } from './graph.js';

it('attributes a shared signing channel to each citing contract and its reference IDs', () => {
  const model = contractModel('buyer', 'seller');
  model.entities.push(
    {
      type: 'entity',
      category: 'context',
      kind: 'pre_contract',
      id: 'channel',
      key: 'channel',
      name: 'Sourcing',
      label: '询价',
    },
    {
      type: 'entity',
      category: 'evidence',
      kind: 'proposal',
      id: 'quote',
      key: 'quote',
      name: 'Quote',
      label: '报价单',
      contextRef: 'channel',
    },
  );
  model.relationships.push(
    link('buyer.agreement', 'quote'),
    link('seller.agreement', 'quote'),
  );
  expect(deriveContextMapGraph(createDomainGraph(model)).edges).toMatchObject([
    {
      kind: 'channel',
      sourceRef: 'buyer',
      targetRef: 'channel',
      originRefs: ['buyer.agreement-quote'],
    },
    {
      kind: 'channel',
      sourceRef: 'seller',
      targetRef: 'channel',
      originRefs: ['seller.agreement-quote'],
    },
  ]);
});

it('counts a request closed by a local evidence socket exactly once', () => {
  const model = contractModel('core', 'external');
  model.entities.push({
    type: 'entity',
    category: 'evidence',
    kind: 'fulfillment_request',
    id: '9c203eeb-aa55-5e88-a93f-c7e2d7c19537',
    key: 'bill',
    name: 'Payment Collection',
    label: '收款',
    contextRef: 'core',
  });
  const use = link('9c203eeb-aa55-5e88-a93f-c7e2d7c19537', 'core.socket');
  model.relationships.push(
    link('9c203eeb-aa55-5e88-a93f-c7e2d7c19537', 'external.socket'),
    link('core.socket', '9c203eeb-aa55-5e88-a93f-c7e2d7c19537'),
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
      .fulfillmentPair('9c203eeb-aa55-5e88-a93f-c7e2d7c19537')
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
    id: 'b85bb6c6-d335-525b-a02c-d6a55a2a595d',
    key: 'wallet',
    name: 'Wallet',
    label: '钱包',
    contextRef: 'core',
  });
  const use = link('core.receipt', 'core.socket');
  const placeholder = link(
    'b85bb6c6-d335-525b-a02c-d6a55a2a595d',
    'core.socket',
    'plays_role',
  );
  const binding = link(
    'external',
    'b85bb6c6-d335-525b-a02c-d6a55a2a595d',
    'plays_role',
  );
  const concrete = link('external.receipt', 'core.socket', 'plays_role');
  const map = () => deriveContextMapGraph(createDomainGraph(model));
  model.relationships.push(use, placeholder);
  expect(map().clusters[0]?.sockets[0]).toMatchObject({
    providerRefs: [],
    placeholderContextRoleRefs: ['b85bb6c6-d335-525b-a02c-d6a55a2a595d'],
  });
  expect(map().edges).toEqual([]);
  model.relationships.push(binding, concrete);
  expect(map().clusters[0]?.sockets[0]).toMatchObject({
    providerRefs: ['external.receipt'],
    placeholderContextRoleRefs: ['b85bb6c6-d335-525b-a02c-d6a55a2a595d'],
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
      id: 'c700fb78-6a95-5dfa-aeef-537c13801b59',
      key: 'catalog',
      name: 'Catalog',
      label: '目录',
    },
    {
      type: 'entity',
      category: 'role',
      kind: 'domain',
      contextRef: 'core',
      id: '8084a3cd-f2aa-5340-a1f4-578fef5023ca',
      key: 'assessor',
      name: 'Assessor',
      label: '评估员',
    },
  );
  model.entities.push({
    type: 'entity',
    id: '09866280-8d46-59ab-a7ee-5ddc1849a9f6',
    key: 'inventory',
    category: 'participant',
    kind: 'thing',
    contextRef: 'c700fb78-6a95-5dfa-aeef-537c13801b59',
    name: 'Inventory',
    label: '库存',
  });
  const use = link('core.receipt', '09866280-8d46-59ab-a7ee-5ddc1849a9f6');
  model.relationships.push(
    use,
    link('core.receipt', '8084a3cd-f2aa-5340-a1f4-578fef5023ca'),
  );
  expect(deriveContextMapGraph(createDomainGraph(model)).edges).toMatchObject([
    {
      kind: 'domain',
      sourceRef: 'core',
      targetRef: 'c700fb78-6a95-5dfa-aeef-537c13801b59',
      originRefs: [use.id],
    },
  ]);
});

it.each([
  ['rfp', '82aae343-c8ab-5187-a945-0ef6d01f597f'],
  ['proposal', '13dc0364-ba36-50cb-a3cc-8a207f944d61'],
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
        id: '05310dfc-5ec1-5b30-a90f-da60ce735658',
        key: 'context.sales',
        name: 'Sales',
        label: '订阅洽谈',
      },
      {
        type: 'entity',
        category: 'context',
        kind: 'domain',
        id: '206d7ba3-ade2-5296-a39e-b2230ef25095',
        key: 'context.publishing',
        name: 'Publishing',
        label: '出版领域',
      },
      {
        type: 'entity',
        category: 'participant',
        kind: 'party',
        id: '13dc0364-ba36-50cb-a3cc-8a207f944d61',
        key: 'party.publisher',
        name: 'Publisher',
        label: '出版方',
        contextRef: '206d7ba3-ade2-5296-a39e-b2230ef25095',
      },
      {
        type: 'entity',
        category: 'participant',
        kind: 'thing',
        id: '82aae343-c8ab-5187-a945-0ef6d01f597f',
        key: 'thing.column',
        name: 'Column',
        label: '专栏',
        contextRef: '206d7ba3-ade2-5296-a39e-b2230ef25095',
      },
      {
        type: 'entity',
        category: 'participant',
        kind: 'party',
        id: '38780897-1c9a-5748-a26c-abc0745a6d3e',
        key: 'party.reader',
        name: 'Reader',
        label: '读者',
      },
      {
        type: 'entity',
        category: 'evidence',
        kind,
        id: evidenceRef,
        key: evidenceRef,
        name: 'Subscription',
        label: '专栏订阅',
        contextRef: '05310dfc-5ec1-5b30-a90f-da60ce735658',
        anchorRef,
      },
    );
    const { clusters, edges } = deriveContextMapGraph(createDomainGraph(model));
    expect(edges).toMatchObject([
      {
        kind: 'domain',
        sourceRef: '05310dfc-5ec1-5b30-a90f-da60ce735658',
        targetRef: '206d7ba3-ade2-5296-a39e-b2230ef25095',
        originRefs: [evidenceRef],
      },
    ]);
    expect(
      clusters.find(({ id }) => id === '206d7ba3-ade2-5296-a39e-b2230ef25095')
        ?.counts.subjects,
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
      id: '0151f678-7d58-54de-aa51-4765f84d66f8',
      key: 'draft',
      name: 'Draft Agreement',
      label: '草案',
    });
    model.manifest.entryContextRefs = [
      '0151f678-7d58-54de-aa51-4765f84d66f8',
      'b',
    ];
    expect(orderContractContexts(createDomainGraph(model))).toEqual([
      {
        contextId: 'b',
        contractRef: 'b.agreement',
        label: '合同2',
        isEntry: true,
        dependsOnContextIds: [],
      },
      {
        contextId: '0151f678-7d58-54de-aa51-4765f84d66f8',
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
