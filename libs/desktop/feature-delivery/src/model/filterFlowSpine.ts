import type { FlowReviewNode, FlowReviewTree } from './buildFlowReviewTree';
import type {
  DeliveryStoryFlow,
  DeliveryStoryStepBinding,
} from '@evidence-poc/desktop-contracts/delivery';

export const flowFilters = {
  all: '全部',
  branches: '仅看异常分支',
  changes: '仅看本次变更',
  blocks: '仅看阻断项',
} as const;
export type FlowFilter = keyof typeof flowFilters;

interface FilteredSpine {
  story: DeliveryStoryFlow | undefined;
  steps: readonly DeliveryStoryStepBinding[];
  matches: ReadonlySet<string>;
  visible: ReadonlySet<string>;
  firstId: string | undefined;
}

export function filterFlowSpine(
  tree: FlowReviewTree,
  filter: FlowFilter,
  activeStoryId: string | null,
): FilteredSpine {
  const matches = new Set<string>();
  const visible = new Set<string>();
  const story =
    activeStoryId === null ? undefined : tree.byStoryId.get(activeStoryId);
  if (story) {
    const steps = story.steps.filter((step) => {
      const node =
        step.routeId === null ? undefined : tree.byRouteId.get(step.routeId);
      switch (filter) {
        case 'all':
          return true;
        case 'branches':
          return step.role === 'breach' || step.role === 'negative';
        case 'changes':
          return !!node?.diffBadge;
        case 'blocks':
          return !node || !!step.bindingError || node.issueSeverity === 'block';
      }
    });
    for (const step of steps)
      if (step.routeId !== null) matches.add(step.routeId);
    return {
      story,
      steps,
      matches,
      visible: matches,
      firstId: matches.values().next().value,
    };
  }
  const visited = new Set<string>();
  function visit(node: FlowReviewNode) {
    const id = node.route.id;
    if (visited.has(id)) return visible.has(id);
    visited.add(id);
    if (
      filter === 'all' ||
      (filter === 'branches' &&
        (node.flowLane !== 'primary' ||
          node.storyRefs.some(
            ({ role }) => role === 'negative' || role === 'breach',
          ))) ||
      (filter === 'changes' && node.diffBadge) ||
      (filter === 'blocks' && node.issueSeverity === 'block')
    ) {
      matches.add(id);
      visible.add(id);
    }
    for (const child of [...node.confirmations, ...node.breachBranches])
      if (visit(child)) visible.add(id);
    for (const read of node.attachedReads)
      if (visit(tree.byRouteId.get(read.id)!)) visible.add(id);
    return visible.has(id);
  }
  for (const flow of tree.flows)
    for (const stage of flow.stages) stage.nodes.forEach(visit);
  for (const stage of tree.ungroupedStages) stage.nodes.forEach(visit);
  tree.standaloneReads.forEach(visit);
  return {
    story,
    steps: [],
    matches,
    visible,
    firstId: matches.values().next().value,
  };
}
