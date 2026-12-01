import type {
  DomainStoryAST,
  StoryKind,
  StoryStepAST,
} from '@evidence-poc/evidence-schema';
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
  includeStep: (step: StoryStepAST) => boolean = () => true,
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
  type Anchor = { count: number; visible: boolean };
  function entry(story: DomainStoryAST, anchor?: Anchor): StoryTreeNode[] {
    if (visited.has(story.id)) return [];
    visited.add(story.id);
    const local = [...story.steps].sort((a, b) => a.sequence - b.sequence);
    let sequence = anchor?.count ?? 0;
    const anchors = new Map<string, Anchor>();
    for (const step of local) {
      const visible = includeStep(step);
      if (visible) sequence++;
      anchors.set(step.id, { count: sequence, visible });
    }
    return [
      {
        story,
        forkSequence: anchor?.visible ? anchor.count : undefined,
        children: (children.get(story.id) ?? []).flatMap((child) =>
          entry(child, anchors.get(child.forkedFrom!.stepId)),
        ),
      },
    ];
  }
  // Keep drafts with a dangling or cyclic parent visible while their lineage is edited.
  return [...roots, ...stories].flatMap((story) => entry(story));
}
