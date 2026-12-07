import type {
  DomainGraph,
  ModelSelection,
} from '@evidence-poc/evidence-model-core';

export function resolveInspectorHeaderMeta(
  selection: ModelSelection,
  graph: DomainGraph,
) {
  if (
    selection.kind === 'relationship' &&
    graph.getRelationship(selection.edgeId)
  ) {
    return {
      title: '关系详情',
      deleteLabel: '删除关系',
    };
  }
  if (selection.kind === 'entities' && graph.getEntity(selection.primaryId)) {
    const count = selection.nodeIds.length;
    return {
      title: count > 1 ? `已选 ${count} 个对象` : '对象详情',
      deleteLabel: undefined,
    };
  }
  return {
    title: '模型总览',
    deleteLabel: undefined,
  };
}
