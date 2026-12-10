import {
  analyzeEntityFocusReadiness,
  buildKeyDataLedger,
  createDomainGraph,
  projectModelStories,
} from '@evidence/model-core';
import {
  describeSelectionContext,
  type ModelSelection,
} from '@evidence/model-session';
import {
  isContextEntity,
  isCapabilityRole,
  isEvidenceEntity,
  isParticipantEntity,
  type DomainModelDocument,
} from '@evidence/schema';
import type { McpAppState } from '../types.js';

const operatorsByGap = {
  missing_role: ['bind_party_role'],
  missing_confirmation: ['split_evidence_to_pair'],
  missing_as_of: ['upsert_story_step'],
  missing_data_source: ['bind_key_data_source', 'upsert_story_step'],
  missing_required_value: ['upsert_story_step'],
  missing_breach: ['record_breach_outcome'],
} as const;

export interface GapSlotFocus {
  flowId: string;
  stepSequence: number;
  entityId: string;
  kind: keyof typeof operatorsByGap;
}

const result = (value: unknown) => ({ value, text: JSON.stringify(value) });

export function canvasFocus(
  document: DomainModelDocument,
  selection: ModelSelection,
  {
    nodeRefs,
    edgeRef,
    gapSlotFocus,
  }: { nodeRefs?: string[]; edgeRef?: string; gapSlotFocus?: GapSlotFocus },
  whatIf?: McpAppState['whatIf'],
  readiness?: McpAppState['storyReadiness'],
) {
  const graph = createDomainGraph(document);
  const missing = (ref: string) => ({
    ...result({ ref, missing: true }),
    text: `选区对象 ${ref} 已不存在，请重新选择。`,
    isError: true,
  });
  const gapFlow =
    gapSlotFocus &&
    projectModelStories(document, {
      targetFlowId: gapSlotFocus.flowId,
      readiness,
    }).flows[0];
  const gapStep =
    gapFlow &&
    gapFlow.steps.find(
      ({ sequence }) => sequence === gapSlotFocus?.stepSequence,
    );
  if (gapSlotFocus && (!gapStep || gapStep.entityId !== gapSlotFocus.entityId))
    return {
      ...result({ gapSlotFocus, stale: true }),
      text: '业务流步骤已变化，请重新选择缺口。',
      isError: true,
    };
  if (gapSlotFocus) nodeRefs = [gapSlotFocus.entityId];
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
  const keyData =
    ref === null
      ? []
      : buildKeyDataLedger(document).entries.filter(
          (entry) => entry.entityRef === ref,
        );

  const context = {
    selection: gapSlotFocus ? effectiveSelection : selection,
    ...(gapSlotFocus && {
      gapSlotFocus: {
        ...gapSlotFocus,
        frontierStepSequence: gapFlow?.prefixProgress?.frontierStepSequence,
        stepId: gapStep?.stepId,
        status: gapStep?.acceptanceStatus,
        source: gapSlotFocus.flowId.startsWith('structural:')
          ? 'structural'
          : 'authored',
        suggestedOperators: gapSlotFocus.flowId.startsWith('structural:')
          ? gapSlotFocus.kind === 'missing_as_of'
            ? ['add_attribute', 'update_attribute']
            : operatorsByGap[gapSlotFocus.kind].filter(
                (operator) => operator !== 'upsert_story_step',
              )
          : operatorsByGap[gapSlotFocus.kind],
      },
    }),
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
      ref === null ? null : analyzeEntityFocusReadiness(graph, ref, keyData),
    keyData,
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
