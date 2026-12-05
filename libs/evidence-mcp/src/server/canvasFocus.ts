import {
  buildKeyDataLedger,
  createDomainGraph,
  selectedEdgeIdOf,
  selectedNodeIdsOf,
  type ModelSelection,
} from '@evidence-poc/evidence-model-core';
import {
  isCapabilityRole,
  isEvidenceEntity,
  isParticipantEntity,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import { focusedBusinessContext } from './focusedBusinessContext.js';
import {
  focusedEdgeContext,
  focusedMultiNodeContext,
} from './focusedSelectionContext.js';
import type { McpAppState } from '../types.js';

const result = (value: unknown) => ({ value, text: JSON.stringify(value) });

export function canvasFocus(
  document: DomainModelDocument,
  selection: ModelSelection,
  { nodeRefs, edgeRef }: { nodeRefs?: string[]; edgeRef?: string },
  whatIf?: McpAppState['whatIf'],
) {
  const graph = createDomainGraph(document);
  const edgeId = edgeRef ?? (nodeRefs ? null : selectedEdgeIdOf(selection));
  const missing = (ref: string) => ({
    ...result({ ref, missing: true }),
    text: `选区对象 ${ref} 已不存在，请重新选择。`,
    isError: true,
  });
  if (edgeId) {
    const edge = graph.getRelationship(edgeId);
    if (!edge) return missing(edgeId);
    const context = {
      selection: selection,
      ...focusedEdgeContext(graph, edge),
    };
    return result(context);
  }
  const refs = [...new Set(nodeRefs ?? selectedNodeIdsOf(selection))];
  const entities = [];
  for (const id of refs) {
    const entity = graph.getEntity(id);
    if (!entity) return missing(id);
    entities.push(entity);
  }
  if (entities.length > 1) {
    const context = {
      selection: selection,
      ...focusedMultiNodeContext(graph, entities),
    };
    return result(context);
  }
  const entity = entities[0];
  const ref = entity?.id ?? null;
  const evidences = document.entities.filter(isEvidenceEntity);
  const capabilityBindings = [];
  if (isCapabilityRole(entity)) {
    for (const evidence of evidences) {
      for (const { name, source } of evidence.attributes ?? []) {
        if (
          source?.kind === 'capability-output' &&
          source.roleRef === entity.id
        )
          capabilityBindings.push({
            evidenceRef: evidence.id,
            evidenceLabel: evidence.label,
            attribute: name,
            operation: source.operation,
            output: source.output,
          });
      }
    }
  }

  const context = {
    selection: selection,
    ...(whatIf?.request.id === ref && { whatIf }),
    entity:
      entity === undefined
        ? null
        : {
            id: entity.id,
            label: entity.label,
            category: entity.category,
            kind: entity.kind,
            attributes: entity.attributes,
            ...(isCapabilityRole(entity) && {
              capabilities: entity.capabilities ?? [],
              capabilityBindings,
            }),
            ...('contextRef' in entity
              ? { contextRef: entity.contextRef }
              : {}),
            ...(isEvidenceEntity(entity)
              ? { responsibleRoleRef: entity.responsibleRoleRef }
              : {}),
          },
    flowReadiness: isEvidenceEntity(entity)
      ? focusedBusinessContext(graph, entity)
      : null,
    keyData:
      ref === null
        ? []
        : buildKeyDataLedger(document).entries.filter(
            (entry) => entry.entityRef === ref,
          ),
    evidences: evidences.map((evidence) => ({
      id: evidence.id,
      label: evidence.label,
      stage: graph.evidenceStageOf(evidence) ?? null,
    })),
    participants: document.entities
      .filter(isParticipantEntity)
      .map(({ id, label, kind, contextRef }) => ({
        id,
        label,
        kind,
        contextRef,
      })),
    contexts: document.entities
      .filter((entity) => entity.category === 'context')
      .map(({ id, label, kind }) => ({ id, label, kind })),
  };
  return result(context);
}
