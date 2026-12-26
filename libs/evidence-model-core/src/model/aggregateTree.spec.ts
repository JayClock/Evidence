import { expect, it } from 'vitest';
import { strictValidateDomainModel } from '../validation/strictValidate.js';
import { createCatalogModel, catalogIds } from '../testing/aggregateFixture.js';
import { aggregateTree } from './aggregateTree.js';

it('inherits the root owner role and keeps global roles separate', () => {
  const document = createCatalogModel();
  expect(strictValidateDomainModel(document).issues).toEqual([]);
  const { publisher, chapter, ops, admin } = catalogIds;
  expect(aggregateTree(document).get(chapter)).toMatchObject({
    path: [publisher, chapter],
    ownerRoleRefs: [admin],
    globalRoleRefs: [ops],
  });
});

it('uses the single required local party as the owner of a Thing root', () => {
  const document = createCatalogModel();
  const { publisher, chapter, admin, context } = catalogIds;
  const root = document.entities.find(({ id }) => id === publisher)!;
  if (root.category !== 'participant')
    throw new Error('Expected a participant');
  const party = '12345678-1234-4234-8234-123456789006';
  root.kind = 'thing';
  root.key = 'thing.catalog';
  document.entities.push({
    type: 'entity',
    id: party,
    key: 'party.owner',
    category: 'participant',
    kind: 'party',
    name: 'Catalog Owner',
    label: '目录所有人',
    contextRef: context,
  });
  document.relationships.find(({ kind }) => kind === 'plays_role')!.sourceRef =
    party;
  const ownership = {
    type: 'relationship',
    id: 'owned-by',
    kind: 'references',
    sourceRef: publisher,
    targetRef: party,
    label: '归属',
    targetCardinality: { min: 1, max: 1 },
  } as const;
  document.relationships.push(ownership);
  expect(strictValidateDomainModel(document).issues).toEqual([]);
  expect(aggregateTree(document).get(chapter)?.ownerRoleRefs).toEqual([admin]);

  document.relationships.pop();
  expect(
    strictValidateDomainModel(document).issues.map(({ code }) => code),
  ).toContain('entity.roleRefs.foreign');
});

it('rejects an inaccessible child, the wrong parent and a role outside the aggregate', () => {
  const document = createCatalogModel();
  const steps = document.domainStories![0]!.steps;
  steps[1]!.parentStepRef = 'release';
  steps[1]!.actingRoleRef = catalogIds.ops;
  expect(
    strictValidateDomainModel(document).issues.filter(
      (issue) => issue.code === 'domainStory.invalid',
    ),
  ).toHaveLength(2);
  document.relationships.shift();
  expect(
    strictValidateDomainModel(document).issues.map((issue) => issue.code),
  ).toContain('entity.domainHierarchy.unrooted');
});
