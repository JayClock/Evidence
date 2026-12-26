import { describe, expect, it } from 'vitest';
import { storyLineage } from '../index.js';
import type { DomainStoryAST, StoryPrerequisite } from '@evidence/schema';

const parent: DomainStoryAST = {
  type: 'story',
  id: 'payment',
  kind: 'primary',
  title: '付款',
  primaryContextRef: 'contract',
  steps: ['request', 'confirm'].map((id, index) => ({
    id,
    sequence: index + 1,
    workObjectRef: id,
    actorRef: 'buyer',
    activity: '提交',
    basedOn: [],
    values: {},
  })),
};
const branch: DomainStoryAST = {
  ...parent,
  id: 'late',
  kind: 'breach_branch',
  forkedFrom: { storyId: parent.id, stepId: 'request' },
};
function join(prerequisites: StoryPrerequisite[]) {
  const root = { ...parent, id: 'join', prerequisites };
  return storyLineage(
    new Map([parent, branch, root].map((story) => [story.id, story])),
    root.id,
  ).steps.map((step) => step.ref);
}

describe('shared fork prefixes', () => {
  it.each([undefined, 'confirm'])(
    'rejects normal completion through %s in either traversal order',
    (stepId) => {
      const edges = [{ storyId: branch.id }, { storyId: parent.id, stepId }];
      expect(() => join(edges)).toThrow(/past its fork cutoff/u);
      expect(() => join(edges.reverse())).toThrow(/past its fork cutoff/u);
    },
  );
  it('shares the exact prefix and isolates normal completion under an alias', () => {
    expect(
      join([{ storyId: parent.id, stepId: 'request' }, { storyId: branch.id }]),
    ).not.toContain('payment#confirm');
    expect(
      join([{ storyId: parent.id, alias: 'normal' }, { storyId: branch.id }]),
    ).toContain('normal#confirm');
  });
});

it('expands a story longer than the runtime argument limit in sequence order', () => {
  const count = 150_000;
  const long = {
    ...parent,
    steps: Array.from({ length: count }, (_, index) => ({
      ...parent.steps[0]!,
      id: `step-${count - index}`,
      sequence: count - index,
    })),
  };
  const { steps } = storyLineage(new Map([[long.id, long]]), long.id);
  expect(steps).toHaveLength(count);
  expect(steps.every(({ step }, index) => step.sequence === index + 1)).toBe(
    true,
  );
});
