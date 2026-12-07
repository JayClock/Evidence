import { createPaymentStory } from '../testing/modelFixture.js';
import { groupStoryTree, storyStepRole } from './storyTree.js';

const primary = createPaymentStory();
const branch = {
  ...primary,
  id: 'late',
  kind: 'breach_branch' as const,
  forkedFrom: { storyId: primary.id, stepId: 'request' },
};

it('reports local fork anchors, the governing context and cross-story prerequisite refs', () => {
  const provider = { ...primary, id: 'provider' };
  const refs = [{ storyId: provider.id, stepId: 'sign', alias: 'upstream' }];
  const branches = groupStoryTree([
    branch,
    { ...primary, prerequisites: refs },
    provider,
  ]);
  expect(branches[0]).toMatchObject({
    primaryContextRef: primary.primaryContextRef,
    prerequisiteRefs: refs,
    children: [{ story: { id: 'late' }, forkSequence: 2 }],
  });
  expect(
    groupStoryTree([
      { ...branch, forkedFrom: { storyId: 'missing', stepId: 'request' } },
    ])[0]?.story.id,
  ).toBe(branch.id);
});

it('classifies dependency, fork-prefix and local segments', () => {
  expect(storyStepRole('primary', { origin: 'local' })).toBe('primary');
  expect(storyStepRole('breach_branch', { origin: 'fork_prefix' })).toBe(
    'shared',
  );
  expect(storyStepRole('primary', { origin: 'prerequisite' })).toBe('shared');
  expect(storyStepRole('breach_branch', { origin: 'local' })).toBe('breach');
});
