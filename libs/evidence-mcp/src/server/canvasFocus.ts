import {
  analyzeEntityFocusReadiness,
  buildKeyDataLedger,
  createDomainGraph,
} from '@evidence-poc/evidence-model-core';
import {
  describeSelectionContext,
  type ModelSelection,
} from '@evidence-poc/evidence-model-session';
import {
  isContextEntity,
  isCapabilityRole,
  isEvidenceEntity,
  isParticipantEntity,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import type { McpAppState } from '../types.js';

const result = (value: unknown) => ({ value, text: JSON.stringify(value) });

export function canvasFocus(
  document: DomainModelDocument,
  selection: ModelSelection,
  { nodeRefs, edgeRef }: { nodeRefs?: string[]; edgeRef?: string },
  whatIf?: McpAppState['whatIf'],
) {
  const graph = createDomainGraph(document);
  const missing = (ref: string) => ({
    ...result({ ref, missing: true }),
    text: `选区对象 ${ref} 已不存在，请重新选择。`,
    isError: true,
  });
  const effectiveSelection: ModelSelection = edgeRef
    ? { kind: 'relationship', edgeId: edgeRef }
    : nodeRefs
      ? nodeRefs.length
        ? {
            kind: 'entities',
            nodeIds: nodeRefs,
            primaryId: nodeRefs[0]!,
            attributeName: null,
          }
        : { kind: 'none' }
      : selection;
  const { kind, ...description } = describeSelectionContext(
    graph,
    effectiveSelection,
  );
  if (
    kind === 'relationship' &&
    'missingRef' in description &&
    description.missingRef
  )
    return missing(description.missingRef);
  if ('missingRefs' in description && description.missingRefs?.[0])
    return missing(description.missingRefs[0]);
  if (kind === 'relationship' || kind === 'entities') {
    const { missingRefs: _missingRefs, ...context } = description;
    return result({ selection, ...context });
  }
  const details = 'details' in description ? description.details : undefined;
  const entity = details?.entity;
  const contextRef =
    'entities' in description
      ? description.entities?.[0]?.contextRef
      : undefined;
  const ref = entity?.id ?? null;
  const evidences = document.entities.filter(isEvidenceEntity);

  const context = {
    selection,
    ...(details && {
      attributeName: details.attributeName,
      context: details.context,
      incomingRelations: details.incomingRelations,
      outgoingRelations: details.outgoingRelations,
      derivationRules: details.derivationRules,
      fulfillmentPair: details.fulfillmentPair,
    }),
    ...(whatIf?.request.id === ref && { whatIf }),
    entity:
      entity === undefined
        ? null
        : {
            ...entity,
            ...(isCapabilityRole(entity) && {
              capabilities: entity.capabilities ?? [],
              capabilityBindings: details?.capabilityBindings,
            }),
            ...(contextRef !== undefined && { contextRef }),
          },
    flowReadiness:
      ref === null ? null : analyzeEntityFocusReadiness(graph, ref),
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
      .filter(isContextEntity)
      .map(({ id, label, kind }) => ({ id, label, kind })),
  };
  return result(context);
}
