import {
  collectBlockedStorySteps,
  type DomainGraph,
  type FlowReadinessInput,
  type FlowStepTrace,
  projectModelStories,
  whatIfRulesForStep,
} from '@evidence/model-core';

import { createWhatIfScenario } from './whatIfScenario.js';
import {
  buildDeterministicWhatIfTriggers,
  evaluateWhatIfTrigger,
  type WhatIfTriggerCategory,
} from './whatIfTriggers.js';
import { whatIfContractContext } from './whatIfContractContext.js';

interface WhatIfFocusInput {
  flowId: string;
  storyId: string;
  stepId: string;
  stepRef?: string;
  entityId: string;
  triggerSummary?: string;
  triggerKind?: WhatIfTriggerCategory;
  targetedRuleId?: string;
}

/** Rebuild the selected hypothesis from the current business story and model. */
export function buildWhatIfFocusContext(
  graph: DomainGraph,
  focus: WhatIfFocusInput,
  readiness?: readonly FlowReadinessInput[],
) {
  const flow = projectModelStories(graph.document, { readiness }).flows.find(
    ({ flowId }) => flowId === focus.flowId,
  );
  let match: FlowStepTrace | undefined;
  for (const step of flow?.steps ?? []) {
    if (
      step.storyId !== focus.storyId ||
      step.stepId !== focus.stepId ||
      step.entityId !== focus.entityId ||
      (focus.stepRef !== undefined && step.ref !== focus.stepRef)
    )
      continue;
    // Without an occurrence ref, accept only an unambiguous authoring anchor.
    if (match) {
      match = undefined;
      break;
    }
    match = step;
    if (focus.stepRef !== undefined) break;
  }
  const current = match;
  if (!flow || !current || current.entityKind !== 'fulfillment_request')
    throw new Error('业务流或履约请求已变化，请重新选择推演步骤。');
  const pair = graph.fulfillmentPair(current.entityId);
  if (!pair) throw new Error('当前履约请求已不存在。');

  const rules = whatIfRulesForStep(graph, current.entityId);
  if (
    focus.targetedRuleId !== undefined &&
    !rules.some(({ id }) => id === focus.targetedRuleId)
  )
    throw new Error('目标规则已变化，请重新选择触发点。');
  const trigger =
    focus.triggerKind || focus.triggerSummary
      ? buildDeterministicWhatIfTriggers(graph, flow, current, rules).find(
          (item) =>
            (focus.triggerKind === undefined ||
              item.category === focus.triggerKind) &&
            (focus.targetedRuleId === undefined ||
              item.targetedRuleId === focus.targetedRuleId) &&
            (focus.triggerSummary === undefined ||
              item.triggerSummary === focus.triggerSummary),
        )
      : undefined;
  if ((focus.triggerKind || focus.triggerSummary) && !trigger)
    throw new Error('触发情境已变化，请重新选择触发点。');
  const evaluation =
    trigger && evaluateWhatIfTrigger(graph, flow, current, trigger);
  const scenario = (() => {
    if (
      flow.source === 'structural' ||
      trigger?.mode === 'structural' ||
      !current.asOf ||
      !Object.keys(current.values).length
    )
      return undefined;
    try {
      return createWhatIfScenario(graph, flow, current, rules);
    } catch {
      return undefined;
    }
  })();

  const blockedSteps = evaluation?.breached
    ? collectBlockedStorySteps(flow, current, evaluation).map(
        ({ sequence, entityId, entityLabel }) => ({
          sequence,
          entityId,
          entityLabel,
        }),
      )
    : [];
  return {
    request: {
      id: pair.request.id,
      label: pair.request.label,
      fulfillmentAction: pair.request.fulfillmentAction,
    },
    flow: { id: flow.flowId, title: flow.flowTitle, step: current.sequence },
    forkSource: {
      storyId: current.storyId,
      stepId: current.stepId,
      ...(trigger?.hypothesis.asOf && { asOf: trigger.hypothesis.asOf }),
    },
    source: flow.source ?? 'authored',
    inherited: current.origin !== 'local',
    triggerSummary: trigger?.triggerSummary,
    triggerKind: trigger?.category,
    targetedRuleId: trigger?.targetedRuleId ?? focus.targetedRuleId,
    expectedItems: trigger?.expectedItems ?? scenario?.expectedItems ?? [],
    hypothesis: trigger?.hypothesis,
    verdict: evaluation && {
      breached: evaluation.breached,
      completionGap: evaluation.completionGap,
      structuralBreach: evaluation.structuralBreach,
      ruleOutcomes: evaluation.ruleOutcomes,
      unevaluatedRules: evaluation.unevaluatedRules,
      attempts: evaluation.attempts,
      missingRemedy: evaluation.missingRemedy,
    },
    blockedSteps,
    rules,
    contractContext: whatIfContractContext(
      graph,
      pair,
      current,
      scenario?.upstream ?? [],
      rules,
    ),
  };
}

export type WhatIfFocusContext = ReturnType<typeof buildWhatIfFocusContext>;
