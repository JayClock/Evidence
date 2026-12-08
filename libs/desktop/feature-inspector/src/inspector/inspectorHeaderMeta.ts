import type { DomainGraph } from '@evidence-poc/evidence-model-core';
import type { ModelSelection } from '@evidence-poc/evidence-model-session';
import { entityKindLabel, type EntityAST } from '@evidence-poc/evidence-schema';

export interface InspectorHeaderMeta {
  title: string;
  badge?: {
    variant: Exclude<EntityAST['category'], 'context'> | 'info';
    label: string;
  };
  subtitle?: string;
  deleteLabel?: string;
}

export function resolveInspectorHeaderMeta(
  selection: ModelSelection,
  graph: DomainGraph,
): InspectorHeaderMeta {
  if (
    selection.kind === 'relationship' &&
    graph.getRelationship(selection.edgeId)
  ) {
    return {
      title: '关系详情',
      deleteLabel: '删除关系',
    };
  }
  if (selection.kind === 'entities') {
    const entity = graph.getEntity(selection.primaryId);
    if (entity) {
      const count = selection.nodeIds.length;
      if (count > 1) return { title: `已选 ${count} 个对象` };
      const context =
        entity.category !== 'context' && entity.contextRef
          ? graph.getEntity(entity.contextRef)
          : undefined;
      return {
        title: entity.label,
        badge: {
          variant: entity.category === 'context' ? 'info' : entity.category,
          label: entityKindLabel(entity),
        },
        ...(context?.category === 'context' ? { subtitle: context.label } : {}),
      };
    }
  }
  return { title: '模型总览' };
}
