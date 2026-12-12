import type {
  DomainResourceNode,
  FlowReviewNode,
  FlowReviewTree,
} from './buildFlowReviewTree';
import type {
  DeliveryStoryFlow,
  DeliveryStoryStepBinding,
} from '@evidence/desktop-contracts/delivery';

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
        case 'branches':
          return step.role === 'breach';
        case 'changes':
          return !!node?.diffBadge;
        case 'blocks':
          return !node || !!step.bindingError || node.issueSeverity === 'block';
        default:
          return true;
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
          node.storyRefs.some(({ role }) => role === 'breach'))) ||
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
    for (const write of node.writes) {
      match(write);
      if (visible.has(write.route.id)) visible.add(id);
    }
    for (const read of node.attachedReads) {
      match(read);
      if (visible.has(read.route.id)) visible.add(id);
    }
    for (const child of node.children) if (visitDomain(child)) visible.add(id);
    return visible.has(id);
  }
  function visitCard(node: FlowReviewNode) {
    match(node);
    for (const read of node.attachedReads) {
      match(tree.byRouteId.get(read.id)!);
      if (visible.has(read.id)) visible.add(node.route.id);
    }
    return visible.has(node.route.id);
  }
  function visitRequest(node: FlowReviewNode) {
    visitCard(node);
    for (const confirm of node.confirmations)
      if (visitCard(confirm)) visible.add(node.route.id);
  }
  if (filter !== 'contract') tree.domainResources.forEach(visitDomain);
  if (filter !== 'domain') {
    for (const stage of tree.stages) {
      for (const root of stage.nodes) {
        visitRequest(root);
        for (const { node } of root.breachChain) visitRequest(node);
        // A descendant match retains its causal path, without promoting those
        // context-only rows to selectable matches.
        for (let index = root.breachChain.length - 1; index >= 0; index--) {
          const { node, parentRouteId } = root.breachChain[index]!;
          if (visible.has(node.route.id)) visible.add(parentRouteId);
        }
      }
    }
    if (filter !== 'contract') tree.standaloneReads.forEach(visitCard);
  }
  return {
    story,
    steps: [],
    matches,
    visible,
    firstId: matches.values().next().value,
  };
}
