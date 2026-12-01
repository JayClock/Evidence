import type {
  DomainGraph,
  ModelSelection,
} from '@evidence-poc/evidence-model-core';

export function resolveInspectorHeaderMeta(
  selection: ModelSelection,
  devMode: boolean,
  graph: DomainGraph,
) {
  const modeBadge = devMode ? 'Dev Mode' : '业务视图';
  if (
    selection.kind === 'relationship' &&
    graph.getRelationship(selection.edgeId)
  ) {
    return {
      title: devMode ? '关系规格' : '业务关系',
      modeBadge,
      deleteLabel: '删除关系',
    };
  }
  if (selection.kind === 'entities' && graph.getEntity(selection.primaryId)) {
    const count = selection.nodeIds.length;
    return {
      title:
        count > 1 ? `已选 ${count} 个对象` : devMode ? '工程规格' : '对象详情',
      modeBadge,
      deleteLabel: '删除对象',
    };
  }
  return {
    title: devMode ? '工程总览' : '业务全景',
    modeBadge,
    deleteLabel: undefined,
  };
}
