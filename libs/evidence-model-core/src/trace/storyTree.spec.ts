import { createPaymentStory } from '../testing/modelFixture.js';
import {
  buildForkTreeGroups,
  buildStoryFlowGroups,
  directForksOf,
  storyStepRole,
} from './storyTree.js';

const fork = (id: string, storyId: string) => ({
  id,
  forkedFrom: { storyId, stepId: 'anchor' },
});

it('flattens fork-only ancestry depth first, in sibling input order', () => {
  const root = { id: 'root' };
  const first = fork('first', root.id);
  const second = fork('second', root.id);
  const grandchild = fork('grandchild', first.id);
  const stories = [grandchild, first, second, root];

  expect(buildForkTreeGroups(stories)).toEqual([
    {
      root,
      lineageStatus: 'valid',
      descendants: [
        { story: first, depth: 1, lineageStatus: 'valid' },
        { story: grandchild, depth: 2, lineageStatus: 'valid' },
        { story: second, depth: 1, lineageStatus: 'valid' },
      ],
    },
  ]);
  expect(directForksOf(stories, root.id)).toEqual([first, second]);
  expect(directForksOf(stories, first.id)).toEqual([grandchild]);
  expect(directForksOf(stories, second.id)).toEqual([]);
});

it('preserves dangling and cyclic draft groups without revisiting a story', () => {
  const attached = fork('attached', 'cycle-b');
  const a = fork('cycle-a', 'cycle-b');
  const b = fork('cycle-b', 'cycle-a');
  const dangling = fork('dangling', 'missing');
  const child = fork('child', dangling.id);
  const self = fork('self', 'self');

  expect(buildForkTreeGroups([attached, a, b, child, dangling, self])).toEqual([
    {
      root: dangling,
      lineageStatus: 'dangling_parent',
      descendants: [
        { story: child, depth: 1, lineageStatus: 'dangling_parent' },
      ],
    },
    {
      root: b,
      lineageStatus: 'cyclic',
      descendants: [
        { story: attached, depth: 1, lineageStatus: 'cyclic' },
        { story: a, depth: 1, lineageStatus: 'cyclic' },
      ],
    },
    { root: self, lineageStatus: 'cyclic', descendants: [] },
  ]);
});

const primary = createPaymentStory();
const branch = (
  id: string,
  storyId = primary.id,
  stepId = 'request',
  rule?: string,
) => ({
  ...primary,
  id,
  title: id,
  kind: 'breach_branch' as const,
  forkedFrom: { storyId, stepId, triggerRuleRef: rule },
});

it('flattens up to four levels across contracts, in depth and parent-anchor order', () => {
  const provider = { ...primary, id: 'provider' };
  const prerequisiteRefs = [
    { storyId: provider.id, stepId: 'sign', alias: 'upstream' },
  ];
  const late = branch('late');
  const a = branch('rule-a', late.id, 'request', 'rule.late');
  const b = {
    ...branch('rule-b', late.id, 'request', 'rule.refusal'),
    primaryContextRef: 'dispute-contract',
  };
  const groups = buildStoryFlowGroups([
    branch('level-four', 'level-three'),
    late,
    a,
    b,
    branch('level-three', b.id),
    branch('earlier', primary.id, 'sign'),
    { ...primary, prerequisites: prerequisiteRefs },
    provider,
  ]);
  expect(groups.map(({ root }) => root.id)).toEqual([primary.id, provider.id]);
  expect(groups[0]?.prerequisiteRefs).toEqual(prerequisiteRefs);
  expect(
    groups[0]?.branches.map(({ story, depth, forkSequence }) => [
      story.id,
      depth,
      forkSequence,
    ]),
  ).toEqual([
    ['earlier', 1, 1],
    ['late', 1, 2],
    ['rule-a', 2, 2],
    ['rule-b', 2, 2],
    ['level-three', 3, 2],
    ['level-four', 4, 2],
  ]);
  expect(groups[0]?.branches.slice(2, 4)).toMatchObject([
    {
      rootStoryId: primary.id,
      parentStoryId: late.id,
      triggerRuleRef: 'rule.late',
      crossContextFromParent: false,
    },
    {
      rootStoryId: primary.id,
      parentStoryTitle: late.title,
      triggerRuleRef: 'rule.refusal',
      crossContextFromParent: true,
    },
  ]);
});

it('keeps missing parents, cycles, self-loops and their descendants visible once', () => {
  const groups = buildStoryFlowGroups([
    branch('cycle-descendant', 'cycle-b'),
    branch('cycle-a', 'cycle-b'),
    branch('cycle-b', 'cycle-a'),
    branch('dangling', 'missing'),
    branch('dangling-descendant', 'dangling'),
    branch('self', 'self'),
  ]);
  expect(groups).toMatchObject([
    {
      root: { id: 'dangling' },
      isOrphanDraft: true,
      lineageStatus: 'dangling_parent',
      branches: [
        {
          story: { id: 'dangling-descendant' },
          lineageStatus: 'dangling_parent',
        },
      ],
    },
    {
      root: { id: 'cycle-b' },
      isOrphanDraft: true,
      lineageStatus: 'cyclic',
      branches: [
        { story: { id: 'cycle-descendant' }, lineageStatus: 'cyclic' },
        { story: { id: 'cycle-a' }, lineageStatus: 'cyclic' },
      ],
    },
    {
      root: { id: 'self' },
      isOrphanDraft: true,
      lineageStatus: 'cyclic',
      branches: [],
    },
  ]);
});

it('classifies dependency, fork-prefix and local segments', () => {
  expect(storyStepRole('primary', { origin: 'local' })).toBe('primary');
  expect(storyStepRole('breach_branch', { origin: 'fork_prefix' })).toBe(
    'shared',
  );
  expect(storyStepRole('primary', { origin: 'prerequisite' })).toBe('shared');
  expect(storyStepRole('breach_branch', { origin: 'local' })).toBe('breach');
});
