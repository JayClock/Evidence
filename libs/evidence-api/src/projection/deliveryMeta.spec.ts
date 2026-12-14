import { createDomainGraph, orderContractContexts } from '@evidence/model-core';
import {
  createEmptyDomainModel,
  type ContextEntityAST,
  type ParticipantEntityAST,
  type RelationshipAST,
} from '@evidence/schema';
import { projectContractFlows, projectDomainContexts } from './deliveryMeta.js';

const entity = (id: string) => ({
  type: 'entity' as const,
  id,
  key: id,
  name: id,
  label: id,
});
const context = (
  id: string,
  kind: ContextEntityAST['kind'],
): ContextEntityAST => ({
  ...entity(id),
  category: 'context',
  kind,
});
const participant = (
  id: string,
  kind: ParticipantEntityAST['kind'],
  contextRef: string,
): ParticipantEntityAST => ({
  ...entity(id),
  category: 'participant',
  kind,
  contextRef,
});
const references = (sourceRef: string, targetRef: string): RelationshipAST => ({
  type: 'relationship',
  kind: 'references',
  id: `${sourceRef}-${targetRef}`,
  label: 'references',
  sourceRef,
  targetRef,
});

it('projects domain parents and only same-context, cross-aggregate references', () => {
  const model = createEmptyDomainModel();
  model.entities.push(
    context('inventory', 'domain'),
    { ...context('catalog', 'domain'), rootRefs: ['publisher', 'topic'] },
    context('signing', 'pre_contract'),
    participant('topic', 'thing', 'catalog'),
    participant('publisher', 'party', 'catalog'),
    participant('column', 'thing', 'catalog'),
    participant('chapter', 'thing', 'catalog'),
    participant('item', 'thing', 'inventory'),
  );
  model.relationships.push(
    references('chapter', 'column'),
    references('column', 'publisher'),
    references('topic', 'publisher'),
    references('topic', 'chapter'),
    references('topic', 'item'),
  );

  const domains = projectDomainContexts(createDomainGraph(model));
  expect(domains.map(({ contextId }) => contextId)).toEqual([
    'catalog',
    'inventory',
  ]);
  expect(domains[0]).toEqual({
    contextId: 'catalog',
    label: 'catalog',
    resources: [
      {
        entityRef: 'chapter',
        label: 'chapter',
        entityKind: 'thing',
        parentEntityRef: 'column',
        relatedEntityRefs: [],
      },
      {
        entityRef: 'column',
        label: 'column',
        entityKind: 'thing',
        parentEntityRef: 'publisher',
        relatedEntityRefs: [],
      },
      {
        entityRef: 'publisher',
        label: 'publisher',
        entityKind: 'party',
        parentEntityRef: null,
        relatedEntityRefs: [],
      },
      {
        entityRef: 'topic',
        label: 'topic',
        entityKind: 'thing',
        parentEntityRef: null,
        relatedEntityRefs: ['chapter', 'publisher'],
      },
    ],
  });
});

it('maps a shared signing channel to both consuming contracts in business review order', () => {
  const model = createEmptyDomainModel();
  for (const owner of ['seller', 'buyer']) {
    const contract = `${owner}.contract`;
    model.entities.push(
      { ...context(owner, 'contract'), rootRefs: [contract] },
      {
        ...entity(contract),
        category: 'evidence',
        kind: 'contract',
        contextRef: owner,
      },
    );
  }
  model.entities.push(
    context('shared', 'pre_contract'),
    context('inquiry', 'pre_contract'),
    context('unrelated', 'pre_contract'),
    {
      ...entity('quote'),
      category: 'evidence',
      kind: 'proposal',
      contextRef: 'shared',
    },
    {
      ...entity('quote-2'),
      category: 'evidence',
      kind: 'proposal',
      contextRef: 'shared',
    },
    {
      ...entity('request'),
      category: 'evidence',
      kind: 'rfp',
      contextRef: 'inquiry',
    },
    {
      ...entity('memo'),
      category: 'evidence',
      kind: 'other_evidence',
      contextRef: 'unrelated',
    },
  );
  model.manifest.entryContextRefs = ['seller'];
  model.relationships.push(
    { ...references('quote', 'buyer.contract'), kind: 'signs' },
    { ...references('quote-2', 'buyer.contract'), kind: 'signs' },
    { ...references('quote', 'seller.contract'), kind: 'signs' },
    { ...references('request', 'buyer.contract'), kind: 'signs' },
    references('seller.contract', 'memo'),
    references('buyer.contract', 'seller.contract'),
  );

  const graph = createDomainGraph(model);
  const flows = projectContractFlows(graph);
  expect(
    flows.map(({ contextId, preContractContextIds }) => [
      contextId,
      preContractContextIds,
    ]),
  ).toEqual([
    ['buyer', ['shared']],
    ['seller', ['shared']],
  ]);
  expect(
    flows.map(({ preContractContextIds: _channels, ...flow }) => flow),
  ).toEqual(orderContractContexts(graph));
  expect(flows[0]?.dependsOnContextIds).toEqual(['seller']);
});
