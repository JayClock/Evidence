import {
  buildDeterministicWhatIfTriggers,
  createWhatIfScenario,
  evaluateWhatIfTrigger,
  resolveStoryTraces,
  whatIfRulesForStep,
  type DomainGraph,
  type WhatIfTriggerCategory,
} from '@evidence-poc/evidence-model-core';
import { canonicalStepRef } from '@evidence-poc/evidence-schema';
import { whatIfContractContext } from './whatIfContractContext.js';

interface WhatIfFocusInput {
  flowId: string;
  storyId: string;
  stepId: string;
  entityId: string;
  triggerSummary?: string;
  triggerKind?: WhatIfTriggerCategory;
  targetedRuleId?: string;
}

/** Rebuild the selected hypothesis from the current business story and model. */
export function buildWhatIfFocusContext(
  graph: DomainGraph,
  focus: WhatIfFocusInput,
) {
  const flow = resolveStoryTraces(graph.document, undefined, 'business').find(
    ({ flowId }) => flowId === focus.flowId,
  );
  const current = flow?.steps.find(
    (step) =>
      step.storyId === focus.storyId &&
      step.stepId === focus.stepId &&
      step.entityId === focus.entityId,
  );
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
  const scenario = createWhatIfScenario(graph, flow, current, rules);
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

  const blocked = new Set([canonicalStepRef(current.storyId, current.stepId)]);
  const blockedSteps = evaluation?.breached
    ? flow.steps
        .filter((step) => {
          if (
            step.sequence <= current.sequence ||
            !step.basedOn.some((ref) => blocked.has(ref))
          )
            return false;
          blocked.add(canonicalStepRef(step.storyId, step.stepId));
          return true;
        })
        .map(({ sequence, entityId, entityLabel }) => ({
          sequence,
          entityId,
          entityLabel,
        }))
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
    inherited: current.inherited,
    triggerSummary: trigger?.triggerSummary,
    triggerKind: trigger?.category,
    targetedRuleId: trigger?.targetedRuleId ?? focus.targetedRuleId,
    expectedItems: trigger?.expectedItems ?? scenario.expectedItems,
    hypothesis: trigger?.hypothesis,
    verdict: evaluation && {
      breached: evaluation.breached,
      completionGap: evaluation.completionGap,
      structuralBreach: evaluation.structuralBreach,
      ruleOutcomes: evaluation.ruleOutcomes,
      unevaluatedRules: evaluation.unevaluatedRules,
      attempts: evaluation.attempts,
    },
    blockedSteps,
    rules,
    contractContext: whatIfContractContext(
      graph,
      pair,
      current,
      scenario.upstream,
      rules,
    ),
  };
}

export type WhatIfFocusContext = ReturnType<typeof buildWhatIfFocusContext>;
