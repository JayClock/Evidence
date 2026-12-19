import type { DomainModelDocument } from '@evidence/schema';
import type { DomainGraph } from '@evidence/model-core';
import type { ModelSelection, ModelSessionEvent } from './types.js';
import type { ModelSession } from './createModelSession.js';
export type SelectionActions = Pick<
  ModelSession,
  | 'getSelection'
  | 'select'
  | 'selectNodes'
  | 'toggleSelectNode'
  | 'selectEdge'
  | 'selectAttribute'
  | 'clearSelection'
>;
export function createModelSelection(
  getGraph: () => DomainGraph,
  emit: (event: ModelSessionEvent) => void,
) {
  let selection: ModelSelection = { kind: 'none' };
  const setSelection = (next: ModelSelection) => {
    selection = next;
    emit({ type: 'selection-changed', selection });
  };
  const selectEntities = (
    ids: readonly string[],
    primary?: string,
    attributeName: string | null = null,
  ) => {
    const nodeIds = [...new Set(ids)].filter(
      (id) => getGraph().getEntity(id) !== undefined,
    );
    const primaryId =
      primary && nodeIds.includes(primary) ? primary : nodeIds[0];
    if (!primaryId) return setSelection({ kind: 'none' });
    setSelection({ kind: 'entities', primaryId, nodeIds, attributeName });
  };
  const updateDocument = (next: DomainModelDocument): void => {
    const current = selection;
    if (
      current.kind === 'relationship' &&
      !next.relationships.some((edge) => edge.id === current.edgeId)
    ) {
      setSelection({ kind: 'none' });
    } else if (current.kind === 'entities') {
      const remaining = new Set(next.entities.map((entity) => entity.id));
      const attributeRemoved =
        current.attributeName !== null &&
        !next.entities
          .find((entity) => entity.id === current.primaryId)
          ?.attributes?.some((attr) => attr.name === current.attributeName);
      if (attributeRemoved || current.nodeIds.some((id) => !remaining.has(id)))
        selectEntities(
          current.nodeIds,
          current.primaryId,
          attributeRemoved ? null : current.attributeName,
        );
    }
  };
  const actions: SelectionActions = {
    getSelection: () => selection,
    select: (id) => selectEntities(id === null ? [] : [id]),
    selectNodes: selectEntities,
    toggleSelectNode: (id) => {
      if (selection.kind !== 'entities') return selectEntities([id]);
      const ids = selection.nodeIds;
      selectEntities(
        ids.includes(id) ? ids.filter((node) => node !== id) : [...ids, id],
        selection.primaryId,
      );
    },
    selectEdge: (edgeId) =>
      setSelection(
        getGraph().document.relationships.some((edge) => edge.id === edgeId)
          ? { kind: 'relationship', edgeId }
          : { kind: 'none' },
      ),
    selectAttribute: (id, attribute) => selectEntities([id], id, attribute),
    clearSelection: () => setSelection({ kind: 'none' }),
  };
  return { actions, reconcile: updateDocument };
}
