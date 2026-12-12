import { expect, it } from 'vitest';
import { strictValidateDomainModel } from '@evidence/schema';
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
