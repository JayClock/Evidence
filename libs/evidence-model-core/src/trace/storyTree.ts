import {
  buildStoryDependencyGraph,
  type DomainStoryAST,
  type StoryKind,
  type StoryPrerequisite,
} from '@evidence-poc/evidence-schema';
import type { ResolvedStoryStep } from './storyResolver.js';

export type FlowSegmentRole = 'shared' | 'primary' | 'breach';

export function storyStepRole(
  kind: StoryKind,
  step: Pick<ResolvedStoryStep, 'origin'>,
): FlowSegmentRole {
  if (step.origin !== 'local') return 'shared';
  return kind === 'breach_branch' ? 'breach' : 'primary';
}

export interface StoryTreeNode {
  story: DomainStoryAST;
  primaryContextRef: string;
  prerequisiteRefs: readonly StoryPrerequisite[];
  forkSequence?: number;
  children: StoryTreeNode[];
}

export function groupStoryTree(
  stories: readonly DomainStoryAST[],
): StoryTreeNode[] {
  const byId = new Map(stories.map((story) => [story.id, story]));
  const graph = buildStoryDependencyGraph(stories);
  const roots = stories.filter(
    ({ forkedFrom }) => !forkedFrom || !byId.has(forkedFrom.storyId),
  );
  const visited = new Set<string>();
  function entry(story: DomainStoryAST): StoryTreeNode[] {
    if (visited.has(story.id)) return [];
    visited.add(story.id);
    const anchor = story.forkedFrom;
    const parentSteps = anchor && byId.get(anchor.storyId)?.steps;
    const anchorIndex =
      parentSteps &&
      [...parentSteps]
        .sort((a, b) => a.sequence - b.sequence)
        .findIndex(({ id }) => id === anchor.stepId);
    return [
      {
        story,
        primaryContextRef: story.primaryContextRef,
        prerequisiteRefs: story.prerequisites ?? [],
        forkSequence:
          anchorIndex === undefined || anchorIndex < 0
            ? undefined
            : anchorIndex + 1,
        children: graph.outNeighbors(story.id).flatMap((id) => {
          const child = byId.get(id);
          return child?.forkedFrom?.storyId === story.id ? entry(child) : [];
        }),
      },
    ];
  }
  // Keep drafts with a dangling or cyclic parent visible while their lineage is edited.
  return [...roots, ...stories].flatMap(entry);
}
