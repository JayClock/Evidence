import type { DomainStoryAST } from '@evidence-poc/evidence-schema';
import { createPaymentStory } from '../testing/modelFixture.js';
import { isBusinessStep } from './storyResolver.js';
import { groupStoryTree, storyStepRole } from './storyTree.js';

const primary = createPaymentStory();
const branch = (
  id: string,
  parent: string,
  anchor: string,
): DomainStoryAST => ({
  ...primary,
  id,
  kind: 'breach_branch',
  forkedFrom: { storyId: parent, stepId: anchor },
  steps: [primary.steps[2]!],
});

it('orders primary roots first and numbers nested forks in the expanded sequence', () => {
  const child = branch('child', primary.id, 'request');
  const grandchild = branch('grandchild', 'child', 'confirm');
  const other = { ...primary, id: 'other', kind: 'negative' as const };
  const roots = groupStoryTree([grandchild, other, child, primary]);
  expect(roots.map(({ story }) => story.id)).toEqual([primary.id, other.id]);
  expect(roots[0]!.children).toMatchObject([
    {
      story: child,
      forkSequence: 2,
      children: [{ story: grandchild, forkSequence: 3 }],
    },
  ]);
});

it('keeps each draft visible when a parent or anchor is missing or cyclic', () => {
  const orphan = branch('orphan', 'missing', 'confirm');
  const a = branch('a', 'b', 'confirm');
  const b = branch('b', 'a', 'absent');
  const roots = groupStoryTree([a, b, orphan]);
  expect(roots.map(({ story }) => story.id)).toEqual(['orphan', 'a']);
  expect(roots[1]!.children).toMatchObject([{ story: b, children: [] }]);
  expect(roots[1]!.children[0]!.forkSequence).toBeUndefined();
});

it('counts visible predecessors without marking an unrelated step as the fork', () => {
  const parent = {
    ...primary,
    steps: primary.steps.map((step) =>
      step.id === 'request' ? { ...step, expectedStatus: 422 } : step,
    ),
  };
  const child = branch('child', primary.id, 'request');
  const grandchild = branch('grandchild', child.id, 'confirm');
  const [root] = groupStoryTree([parent, child, grandchild], isBusinessStep);
  expect(root.children[0]).toMatchObject({
    forkSequence: undefined,
    children: [{ forkSequence: 2 }],
  });
  expect(groupStoryTree([parent, child])[0].children[0].forkSequence).toBe(2);
});

it('classifies inherited prefixes, successful setup and explicit rejections within any story', () => {
  expect(storyStepRole('primary', { inherited: false })).toBe('primary');
  expect(storyStepRole('negative', { inherited: false })).toBe('primary');
  expect(storyStepRole('breach_branch', { inherited: true })).toBe('shared');
  expect(storyStepRole('breach_branch', { inherited: false })).toBe('breach');
  for (const kind of ['negative', 'primary', 'breach_branch'] as const)
    expect(storyStepRole(kind, { inherited: false, expectedStatus: 422 })).toBe(
      'negative',
    );
});
