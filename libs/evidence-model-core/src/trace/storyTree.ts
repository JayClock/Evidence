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

type LineageStatus = 'valid' | 'dangling_parent' | 'cyclic';

export interface FlattenedBreachStory {
  readonly story: DomainStoryAST;
  readonly rootStoryId: string;
  readonly parentStoryId: string;
  readonly parentStoryTitle: string;
  /** 1 = direct branch; 2+ = successive breach. */
  readonly depth: number;
  /** Ordinal of the anchor within the direct parent's authored steps. */
  readonly forkSequence?: number;
  readonly forkStepId: string;
  readonly triggerRuleRef?: string;
  readonly forkReason?: string;
  readonly crossContextFromParent: boolean;
  readonly lineageStatus: LineageStatus;
}

export interface StoryFlowGroup {
  readonly root: DomainStoryAST;
  readonly prerequisiteRefs: readonly StoryPrerequisite[];
  readonly branches: readonly FlattenedBreachStory[];
  readonly isOrphanDraft: boolean;
  readonly lineageStatus: LineageStatus;
}

/** Group forks globally. Prerequisites affect replay, not where a story is displayed. */
export function buildStoryFlowGroups(
  stories: readonly DomainStoryAST[],
): StoryFlowGroup[] {
  const byId = new Map(stories.map((story) => [story.id, story]));
  const graph = buildStoryDependencyGraph(byId.values());
  const groups: StoryFlowGroup[] = [];
  const visited = new Set<string>();

  function addGroup(root: DomainStoryAST, lineageStatus: LineageStatus) {
    const branches: FlattenedBreachStory[] = [];
    const queue = [{ story: root, depth: 0 }];
    visited.add(root.id);
    for (const { story: parent, depth } of queue) {
      const children = graph.outNeighbors(parent.id).flatMap((id) => {
        const story = byId.get(id);
        return story?.forkedFrom?.storyId === parent.id && !visited.has(id)
          ? [{ story, fork: story.forkedFrom }]
          : [];
      });
      if (!children.length) continue;
      const ordinals = new Map(
        [...parent.steps]
          .sort((a, b) => a.sequence - b.sequence)
          .map(({ id }, index) => [id, index + 1]),
      );
      const siblings = children.map(({ story, fork }) => ({
        story,
        rootStoryId: root.id,
        parentStoryId: parent.id,
        parentStoryTitle: parent.title,
        depth: depth + 1,
        forkSequence: ordinals.get(fork.stepId),
        forkStepId: fork.stepId,
        triggerRuleRef: fork.triggerRuleRef,
        forkReason: fork.reason,
        crossContextFromParent:
          story.primaryContextRef !== parent.primaryContextRef,
        lineageStatus,
      }));
      siblings.sort(
        (a, b) => (a.forkSequence ?? Infinity) - (b.forkSequence ?? Infinity),
      );
      for (const branch of siblings) {
        visited.add(branch.story.id);
        branches.push(branch);
        queue.push(branch);
      }
    }
    groups.push({
      root,
      prerequisiteRefs: root.prerequisites ?? [],
      branches,
      isOrphanDraft: lineageStatus !== 'valid',
      lineageStatus,
    });
  }

  for (const story of byId.values()) {
    if (story.forkedFrom && byId.has(story.forkedFrom.storyId)) continue;
    addGroup(
      story,
      story.kind === 'primary' && !story.forkedFrom
        ? 'valid'
        : 'dangling_parent',
    );
  }
  // Every remaining component has a fork cycle. Cut it at a cycle member,
  // not at the first descendant we encounter, so the whole draft stays together.
  for (const story of byId.values()) {
    if (visited.has(story.id)) continue;
    const path = new Set<string>();
    let root = story;
    while (!path.has(root.id)) {
      path.add(root.id);
      root = byId.get(root.forkedFrom!.storyId)!;
    }
    addGroup(root, 'cyclic');
  }
  return groups;
}
