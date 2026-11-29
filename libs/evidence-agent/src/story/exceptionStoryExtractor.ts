import {
  buildDeterministicWhatIfTriggers,
  createDomainGraph,
  createWhatIfScenario,
  evaluateWhatIfTrigger,
  whatIfRulesForStep,
} from '@evidence-poc/evidence-model-core';
import {
  compactCanonicalJson,
  isFulfillmentRequest,
} from '@evidence-poc/evidence-schema';
import { EXCEPTION_STORY_EXTRACTION_PROMPT } from './prompts.js';
import {
  ExceptionStoryExtractionSchema,
  responseObject,
} from './responseSchemas.js';
import { abortable, createStoryAgent } from './storyAgent.js';
import type {
  ExceptionStoryExtractionResult,
  ExtractExceptionStoryInput,
  StoryAgent,
} from './types.js';
import { whatIfContractContext } from './whatIfContractContext.js';

export async function extractExceptionStory(
  input: ExtractExceptionStoryInput,
  options: { readonly agent?: StoryAgent; readonly signal?: AbortSignal } = {},
): Promise<ExceptionStoryExtractionResult> {
  options.signal?.throwIfAborted();
  const {
    model,
    flow,
    currentStep,
    triggerSummary,
    triggerKind,
    expectedItems,
    targetedRuleId,
    exceptionStory,
  } = structuredClone(input);
  const current = flow.steps.find(
    (step) =>
      step.storyId === currentStep.storyId &&
      step.stepId === currentStep.stepId,
  );
  if (!current)
    throw new Error(
      `Unknown step '${currentStep.storyId}#${currentStep.stepId}'.`,
    );
  const graph = createDomainGraph(model);
  const entity = graph.getEntity(current.entityId);
  if (!isFulfillmentRequest(entity))
    throw new Error(
      'Exception story extraction is only available for fulfillment requests.',
    );
  const story = exceptionStory.trim();
  if (!story || story.length > 4000)
    throw new Error('请输入 1–4000 字的异常故事。');
  const rules = whatIfRulesForStep(graph, entity.id);
  const ruleIds = new Set(rules.map(({ id }) => id));
  if (targetedRuleId !== undefined && !ruleIds.has(targetedRuleId))
    throw new Error('目标规则已变化，请重新选择触发点。');
  const { upstream } = createWhatIfScenario(graph, flow.steps, current, rules);
  const contractContext = whatIfContractContext(
    graph,
    graph.fulfillmentPair(entity.id)!,
    current,
    upstream,
    rules,
  );
  // Reconstruct the displayed verdict from the snapshot before sending it to the model.
  const trigger =
    (triggerKind || targetedRuleId) && triggerSummary
      ? buildDeterministicWhatIfTriggers(
          graph,
          flow.steps,
          current,
          rules,
        ).find(
          (item) =>
            (triggerKind === undefined || item.category === triggerKind) &&
            (targetedRuleId === undefined ||
              item.targetedRuleId === targetedRuleId) &&
            item.triggerSummary === triggerSummary,
        )
      : undefined;
  if (triggerKind && triggerSummary && !trigger)
    throw new Error('触发情境已变化，请重新选择触发点。');
  const evaluation =
    trigger && evaluateWhatIfTrigger(graph, flow.steps, current, trigger);
  const agent = options.agent ?? createStoryAgent();
  const generate = () =>
    agent.generate({
      systemPrompt: EXCEPTION_STORY_EXTRACTION_PROMPT,
      signal: options.signal,
      userPrompt: compactCanonicalJson({
        request: {
          id: entity.id,
          label: entity.label,
          fulfillmentAction: entity.fulfillmentAction,
        },
        triggerSummary,
        triggerKind: trigger?.category ?? triggerKind,
        expectedItems: trigger?.expectedItems ?? expectedItems,
        targetedRuleId: trigger?.targetedRuleId ?? targetedRuleId,
        verdict: evaluation && {
          breached: evaluation.breached,
          completionGap: evaluation.completionGap,
          structuralBreach: evaluation.structuralBreach,
          ruleOutcomes: evaluation.ruleOutcomes,
          unevaluatedRules: evaluation.unevaluatedRules,
        },
        contractContext,
        rules: rules.map(({ id, label, kind, description }) => ({
          id,
          label,
          kind,
          description,
        })),
        exceptionStory: story,
      }),
    });
  const response = options.signal
    ? await abortable(options.signal, generate)
    : await generate();
  const draft = ExceptionStoryExtractionSchema.parse(responseObject(response));
  if (draft.kind === 'needs_clarification') return draft;
  if (draft.kind === 'rule_challenge') {
    if (!rules.length)
      return {
        kind: 'needs_clarification',
        missingPoints: ['放行的业务依据'],
        followUpPrompt: '双方依据什么约定允许这次放行，用哪份凭证确认？',
      };
    if (draft.targetRuleId && !ruleIds.has(draft.targetRuleId))
      delete draft.targetRuleId;
    return draft;
  }
  // The model allows one disposition per request and condition, including terminal remedies.
  if (
    contractContext.modeledBreachOutcomes.some(
      ({ condition }) => condition?.trim() === draft.condition,
    )
  ) {
    return {
      kind: 'needs_clarification',
      missingPoints: ['与已有处置的区别'],
      followUpPrompt:
        '合同已为这个条件约定了处置。这个故事沿用已有处置，还是有不同的触发条件？',
    };
  }
  const roleIds = new Set(contractContext.availableRoles.map(({ id }) => id));
  const responsibleParties =
    draft.kind === 'compensation_pair'
      ? [draft.request, draft.confirmation]
      : [draft];
  for (const party of responsibleParties) {
    if (party.responsibleRoleRef && !roleIds.has(party.responsibleRoleRef))
      delete party.responsibleRoleRef;
  }
  return draft;
}
