import { isStoryWorkObject } from '@evidence/schema';
import type { DomainGraph } from '@evidence/model-core';
import type {
  WhatIfTrigger,
  WhatIfTriggerEvaluation,
} from './whatIfTriggers.js';

export type StructuralTriggerKind =
  | 'missing_confirmation'
  | 'late_confirmation'
  | 'missing_proof';

export function structuralWhatIfTrigger(
  graph: DomainGraph,
  requestEntityId: string,
  category: StructuralTriggerKind,
): WhatIfTrigger {
  const pair = graph.fulfillmentPair(requestEntityId);
  const expectedItems = [
    ...(pair?.confirmations ?? []).map(({ id, label }) => ({
      id,
      label,
      kind: 'confirmation' as const,
    })),
    ...(pair?.proofs ?? []).map(({ id, label }) => ({
      id,
      label,
      kind: 'proof' as const,
    })),
  ];
  const label =
    category === 'missing_proof'
      ? '缺少佐证单据'
      : category === 'late_confirmation'
        ? '确认晚于约定'
        : '未收到履约确认';
  return {
    id: `${requestEntityId}:structural:${category}`,
    mode: 'structural',
    category,
    label,
    expectedItems,
    triggerSummary: `假设《${pair?.request.label ?? requestEntityId}》${label}。仅沿现有凭证关系推演，不计算时点、数值或规则。`,
    hypothesis: {},
  };
}

/** Follow evidence consumers of the absent fact, never infer a rule verdict or deadline. */
export function evaluateStructuralWhatIf(
  graph: DomainGraph,
  requestEntityId: string,
  triggerKind: StructuralTriggerKind,
): WhatIfTriggerEvaluation {
  const trigger = structuralWhatIfTrigger(graph, requestEntityId, triggerKind);
  const remedyIds = new Set(
    graph.breachOutcomesOf(requestEntityId).map(({ edge }) => edge.sourceRef),
  );
  const blocked = new Set(
    trigger.expectedItems
      .filter(
        ({ kind }) =>
          kind === (triggerKind === 'missing_proof' ? 'proof' : 'confirmation'),
      )
      .map(({ id }) => id),
  );
  const sockets =
    triggerKind === 'missing_proof'
      ? []
      : (graph.fulfillmentPair(requestEntityId)?.confirmationRoles ?? []);
  const pending = new Set([...blocked, ...sockets.map(({ id }) => id)]);
  // If nothing is paired yet, only modeled normal-path consumers of the request can be identified.
  if (!pending.size && triggerKind !== 'missing_proof')
    pending.add(requestEntityId);
  for (const id of pending) {
    for (const edge of graph.incoming(id)) {
      if (
        edge.kind !== 'references' ||
        (edge.flowKind ?? 'primary') !== 'primary'
      )
        continue;
      if (
        !isStoryWorkObject(graph.getEntity(edge.sourceRef)) ||
        edge.sourceRef === requestEntityId ||
        remedyIds.has(edge.sourceRef)
      )
        continue;
      blocked.add(edge.sourceRef);
      pending.add(edge.sourceRef);
    }
  }
  return {
    trigger,
    ruleOutcomes: [],
    breached: true,
    blockedEntityIds: [...blocked].sort(),
    ...(remedyIds.size === 0 && {
      missingRemedy: '尚未建模违约处置；请确认未完成时由谁发起什么后续动作。',
    }),
  };
}
