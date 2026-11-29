import type { FlowReviewNode, FlowReviewTree } from './buildFlowReviewTree';

export const flowFilters = {
  all: '全部',
  branches: '仅看异常分支',
  changes: '仅看本次变更',
  blocks: '仅看阻断项',
} as const;
export type FlowFilter = keyof typeof flowFilters;

export function filterFlowSpine(tree: FlowReviewTree, filter: FlowFilter) {
  const matches = new Set<string>();
  const visible = new Set<string>();
  const visited = new Set<string>();
  function visit(node: FlowReviewNode) {
    const id = node.route.id;
    if (visited.has(id)) return visible.has(id);
    visited.add(id);
    if (
      filter === 'all' ||
      (filter === 'branches' && node.flowLane !== 'primary') ||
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
  return { matches, visible, firstId: matches.values().next().value };
}
