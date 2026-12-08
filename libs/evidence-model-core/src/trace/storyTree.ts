import type {
  DomainStoryAST,
  StoryKind,
  StoryPrerequisite,
} from '@evidence-poc/evidence-schema';
import type { DomainGraph } from '../model/graph.js';
import type { FlowScenarioTrace, FlowStepTrace } from './types.js';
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

export interface ForkableStory {
  readonly id: string;
  readonly forkedFrom?: {
    readonly storyId: string;
    readonly stepId: string;
  };
}

export interface ForkTreeNode<T extends ForkableStory> {
  readonly story: T;
  readonly depth: number;
  readonly lineageStatus: LineageStatus;
}

export interface ForkTreeGroup<T extends ForkableStory> {
  readonly root: T;
  readonly descendants: readonly ForkTreeNode<T>[];
  readonly lineageStatus: LineageStatus;
}

/** Find the direct children in input order. */
export function directForksOf<T extends ForkableStory>(
  stories: readonly T[],
  parentStoryId: string,
) {
  return stories.filter(
    (story): story is T & { forkedFrom: NonNullable<T['forkedFrom']> } =>
      story.forkedFrom?.storyId === parentStoryId,
  );
}

/** Flatten fork-only lineage, preserving root and sibling input order by default. */
export function buildForkTreeGroups<T extends ForkableStory>(
  stories: readonly T[],
  options: {
    readonly order?: 'depth-first' | 'breadth-first';
    readonly compareSiblings?: (a: T, b: T, parent: T) => number;
  } = {},
): ForkTreeGroup<T>[] {
  const byId = new Map(stories.map((story) => [story.id, story]));
  const children = new Map<string, T[]>();
  for (const story of byId.values()) {
    const parentId = story.forkedFrom?.storyId;
    if (parentId === undefined) continue;
    const siblings = children.get(parentId) ?? [];
    siblings.push(story);
    children.set(parentId, siblings);
  }
  const groups: ForkTreeGroup<T>[] = [];
  const visited = new Set<string>();
  const breadthFirst = options.order === 'breadth-first';
  const { compareSiblings } = options;

  function addGroup(root: T, lineageStatus: LineageStatus) {
    const descendants: ForkTreeNode<T>[] = [];
    const pending = [{ story: root, depth: 0, lineageStatus }];
    let head = 0;
    visited.add(root.id);
    while (head < pending.length) {
      const node = (breadthFirst ? pending[head++] : pending.pop())!;
      const { story, depth } = node;
      if (depth > 0) descendants.push(node);
      const siblings = (children.get(story.id) ?? []).filter(
        (child) => !visited.has(child.id),
      );
      if (compareSiblings)
        siblings.sort((a, b) => compareSiblings(a, b, story));
      if (!breadthFirst) siblings.reverse();
      for (const child of siblings) {
        visited.add(child.id);
        pending.push({ story: child, depth: depth + 1, lineageStatus });
      }
    }
    groups.push({ root, descendants, lineageStatus });
  }

  for (const story of byId.values()) {
    if (!story.forkedFrom) addGroup(story, 'valid');
    else if (!byId.has(story.forkedFrom.storyId))
      addGroup(story, 'dangling_parent');
  }
  // Remaining components have a cycle. Cut at a member of the cycle, not
  // at the first descendant we encounter, so the whole draft stays together.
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

/** Find a remedy story, preferring the exact authored fork anchor. */
export function resolveModeledBreachOutcomes(
  graph: DomainGraph,
  flows: readonly FlowScenarioTrace[],
  step: FlowStepTrace,
) {
  return graph.breachOutcomesOf(step.entityId).map((branch) => {
    const entity =
      branch.kind === 'compensation_pair'
        ? branch.compensation.request
        : branch.handoff;
    const forks = flows.filter(
      ({ forkedFrom, steps }) =>
        forkedFrom &&
        steps.find((s) => s.origin === 'local')?.entityId === entity.id &&
        steps.some(
          (s) =>
            s.storyId === forkedFrom.storyId &&
            s.stepId === forkedFrom.stepId &&
            s.entityId === step.entityId,
        ),
    );
    const fork =
      forks.find(
        ({ forkedFrom }) =>
          forkedFrom?.storyId === step.storyId &&
          forkedFrom.stepId === step.stepId,
      ) ?? forks[0];
    return { branch, entity, fork };
  });
}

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
  const ordinalsByParent = new Map<string, ReadonlyMap<string, number>>();
  const forkSequence = (story: DomainStoryAST, parent: DomainStoryAST) => {
    let ordinals = ordinalsByParent.get(parent.id);
    if (!ordinals) {
      ordinals = new Map(
        [...parent.steps]
          .sort((a, b) => a.sequence - b.sequence)
          .map(({ id }, index) => [id, index + 1]),
      );
      ordinalsByParent.set(parent.id, ordinals);
    }
    return ordinals.get(story.forkedFrom!.stepId);
  };
  return buildForkTreeGroups(stories, {
    order: 'breadth-first',
    compareSiblings: (a, b, parent) =>
      (forkSequence(a, parent) ?? Infinity) -
      (forkSequence(b, parent) ?? Infinity),
  }).map(({ root, descendants, lineageStatus: forkStatus }) => {
    const lineageStatus =
      forkStatus === 'valid' && root.kind !== 'primary'
        ? 'dangling_parent'
        : forkStatus;
    return {
      root,
      prerequisiteRefs: root.prerequisites ?? [],
      branches: descendants.map(({ story, depth }) => {
        const fork = story.forkedFrom!;
        const parent = byId.get(fork.storyId)!;
        return {
          story,
          rootStoryId: root.id,
          parentStoryId: parent.id,
          parentStoryTitle: parent.title,
          depth,
          forkSequence: forkSequence(story, parent),
          forkStepId: fork.stepId,
          triggerRuleRef: fork.triggerRuleRef,
          forkReason: fork.reason,
          crossContextFromParent:
            story.primaryContextRef !== parent.primaryContextRef,
          lineageStatus,
        };
      }),
      isOrphanDraft: lineageStatus !== 'valid',
      lineageStatus,
    };
  });
}
