import type { DomainStoryAST, StoryKind } from '@evidence-poc/evidence-schema';
import type { ResolvedStoryStep } from './storyResolver.js';

export type FlowSegmentRole = 'shared' | 'primary' | 'breach' | 'negative';

export function storyStepRole(
  kind: StoryKind,
  step: Pick<ResolvedStoryStep, 'inherited' | 'expectedStatus'>,
): FlowSegmentRole {
  if ((step.expectedStatus ?? 0) >= 400) return 'negative';
  if (step.inherited) return 'shared';
  return kind === 'breach_branch' ? 'breach' : 'primary';
}

export interface StoryTreeNode {
  story: DomainStoryAST;
  forkSequence?: number;
  children: StoryTreeNode[];
}

export function groupStoryTree(
  stories: readonly DomainStoryAST[],
): StoryTreeNode[] {
  const byId = new Map(stories.map((story) => [story.id, story]));
  const children = new Map<string, DomainStoryAST[]>();
  const roots: DomainStoryAST[] = [];
  for (const story of stories) {
    const parent = story.forkedFrom?.storyId;
    if (!parent || !byId.has(parent)) roots.push(story);
    else {
      const siblings = children.get(parent) ?? [];
      siblings.push(story);
      children.set(parent, siblings);
    }
  }
  roots.sort(
    (a, b) => Number(b.kind === 'primary') - Number(a.kind === 'primary'),
  );
  const visited = new Set<string>();
  function entry(
    story: DomainStoryAST,
    forkSequence?: number,
  ): StoryTreeNode[] {
    if (visited.has(story.id)) return [];
    visited.add(story.id);
    const local = [...story.steps].sort((a, b) => a.sequence - b.sequence);
    const anchors = new Map(
      local.map((s, i) => [s.id, (forkSequence ?? 0) + i + 1]),
    );
    return [
      {
        story,
        forkSequence,
        children: (children.get(story.id) ?? []).flatMap((child) =>
          entry(child, anchors.get(child.forkedFrom!.stepId)),
        ),
      },
    ];
  }
  // Keep drafts with a dangling or cyclic parent visible while their lineage is edited.
  return [...roots, ...stories].flatMap((story) => entry(story));
}
