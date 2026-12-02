import type {
  DomainResourceNode,
  FlowReviewNode,
  FlowReviewTree,
} from './buildFlowReviewTree';
import type {
  DeliveryStoryFlow,
  DeliveryStoryStepBinding,
} from '@evidence-poc/desktop-contracts/delivery';

export const flowFilters = {
  all: '全部',
  domain: '领域资源',
  contract: '契约与履约',
  branches: '异常分支',
  changes: '本次变更',
  blocks: '阻断项',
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
        case 'domain':
        case 'contract':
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
  function match(node: FlowReviewNode) {
    const id = node.route.id;
    if (
      filter === 'all' ||
      filter === 'domain' ||
      filter === 'contract' ||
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
  }
  function visitDomain(node: DomainResourceNode) {
    const id = node.primaryRoute.route.id;
    match(node.primaryRoute);
    for (const read of node.attachedReads) {
      match(read);
      if (visible.has(read.route.id)) visible.add(id);
    }
    for (const child of node.children) if (visitDomain(child)) visible.add(id);
    return visible.has(id);
  }
  const visited = new Set<string>();
  function visit(node: FlowReviewNode) {
    const id = node.route.id;
    if (visited.has(id)) return visible.has(id);
    visited.add(id);
    match(node);
    for (const child of [...node.confirmations, ...node.breachBranches])
      if (visit(child)) visible.add(id);
    for (const read of node.attachedReads)
      if (visit(tree.byRouteId.get(read.id)!)) visible.add(id);
    return visible.has(id);
  }
  if (filter !== 'contract')
    for (const context of tree.domainContexts)
      context.roots.forEach(visitDomain);
  if (filter !== 'domain')
    for (const flow of tree.flows)
      for (const stage of flow.stages) stage.nodes.forEach(visit);
  if (filter !== 'domain' && filter !== 'contract') {
    for (const stage of tree.ungroupedStages) stage.nodes.forEach(visit);
    tree.standaloneReads.forEach(visit);
  }
  return {
    story,
    steps: [],
    matches,
    visible,
    firstId: matches.values().next().value,
  };
}
