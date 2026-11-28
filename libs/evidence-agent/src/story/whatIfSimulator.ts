import {
  createDomainGraph,
  createWhatIfScenario,
  whatIfRulesForStep,
} from '@evidence-poc/evidence-model-core';
import {
  compactCanonicalJson,
  isFulfillmentRequest,
} from '@evidence-poc/evidence-schema';

import { projectStoryFacts } from './flowStoryProjector.js';
import {
  WHAT_IF_EXPLANATION_PROMPT,
  WHAT_IF_EXTRACTION_PROMPT,
  WHAT_IF_SPECULATIVE_PROMPT,
} from './prompts.js';
import {
  HypothesisSchema,
  ImpactExplanationSchema,
  WhatIfNarrativeText,
  responseObject,
} from './responseSchemas.js';
import { abortable, createStoryAgent } from './storyAgent.js';
import { describeWhatIfOutcome } from './storyContinuity.js';
import { businessDate } from './storyDocument.js';
import {
  buildLocalStoryExplanation,
  whatIfBusinessFacts,
  whatIfCommitment,
  whatIfContractContext,
  whatIfStoryContext,
} from './whatIfStory.js';
import type {
  RuleBasedWhatIfResult,
  StoryAgent,
  WhatIfInput,
  WhatIfResult,
  WhatIfStoryContext,
} from './types.js';

export interface WhatIfSimulatorOptions {
  readonly agent?: StoryAgent;
  readonly explanation?: 'local' | 'optional' | 'required';
}

/**
 * A transient model-rule sandbox, not an execution or backend-acceptance claim.
 * Native CEL alone decides; opt-in AI exploration has no rule outcomes.
 */
export function simulateWhatIf(
  input: WhatIfInput & { readonly allowSpeculative?: false },
  options?: WhatIfSimulatorOptions,
): Promise<RuleBasedWhatIfResult>;
export function simulateWhatIf(
  input: WhatIfInput,
  options?: WhatIfSimulatorOptions,
): Promise<WhatIfResult>;
export async function simulateWhatIf(
  input: WhatIfInput,
  options: WhatIfSimulatorOptions = {},
): Promise<WhatIfResult> {
  // Snapshot before the first await: editor changes must not mix model revisions.
  const {
    model,
    flow,
    currentStep,
    hypothesisQuestion,
    ruleId,
    allowSpeculative,
    hypothesis: suppliedHypothesis,
  } = structuredClone(input);
  const selected = flow.steps.filter(
    (step) =>
      step.storyId === currentStep.storyId &&
      step.stepId === currentStep.stepId,
  );
  const current = selected[0];
  if (selected.length !== 1 || current === undefined) {
    throw new Error(
      `What-If requires one current step at '${currentStep.storyId}#${currentStep.stepId}'.`,
    );
  }
  const graph = createDomainGraph(model);
  const entity = graph.getEntity(current.entityId);
  if (entity === undefined)
    throw new Error(`Unknown current entity '${current.entityId}'.`);
  if (!isFulfillmentRequest(entity))
    throw new Error('What-If is only available for fulfillment requests.');

  const candidates = whatIfRulesForStep(graph, entity.id);
  const rules =
    ruleId === undefined
      ? candidates
      : candidates.filter((rule) => rule.id === ruleId);
  const localOnly = options.explanation === 'local';
  if (localOnly && !suppliedHypothesis)
    throw new Error('Local What-If requires a structured hypothesis.');
  if (
    rules.length === 0 &&
    (allowSpeculative !== true || ruleId !== undefined || localOnly)
  )
    throw new Error(
      'No relevant completion/breach rule is modeled for this step.',
    );

  const scenario = createWhatIfScenario(graph, flow.steps, current);
  const upstreamEvidence = scenario.upstream.filter(
    (step) => step.entityKind !== 'contract',
  );
  const agent = options.agent ?? createStoryAgent();
  const hypothesis =
    rules.length === 0 && suppliedHypothesis === undefined
      ? undefined
      : HypothesisSchema.parse(
          responseObject(
            suppliedHypothesis ??
              (await agent.generate({
                systemPrompt: WHAT_IF_EXTRACTION_PROMPT,
                userPrompt: compactCanonicalJson({
                  hypothesisQuestion,
                  step: current,
                  inputAttributes: scenario.inputAttributes,
                  upstream: upstreamEvidence.map(
                    ({ entityId, entityLabel, asOf, values }) => ({
                      entityId,
                      entityLabel,
                      asOf,
                      values,
                    }),
                  ),
                }),
              })),
          ),
        );
  const trial = scenario.apply(hypothesis);
  const ruleOutcomes = rules.map((rule) => ({
    ...trial.decide(rule),
    label: rule.label,
    kind: rule.kind,
    description: rule.description,
  }));
  const gap = trial.completionGap(ruleOutcomes);
  const scenes = new Map(
    projectStoryFacts(flow, model).scenes.map((scene) => [
      scene.stepIndex,
      scene,
    ]),
  );
  const scene = scenes.get(current.sequence)!;
  const obligations = scene.activity.fulfillment?.requests.map(
    ({ stepIndex, action, rightHolder, obligor }) => ({
      workObjectTitle: scenes.get(stepIndex)?.activity.workObject.entityLabel,
      action,
      rightHolder: rightHolder?.roleLabel,
      obligor: obligor?.roleLabel,
    }),
  );
  const storyContext: WhatIfStoryContext = {
    ...whatIfStoryContext(scene, trial.asOf),
    ...(gap && {
      completionGap: {
        deadline: businessDate(gap.deadline)!,
        missingConfirmations: scenario.missingConfirmations,
      },
    }),
  };
  const causalSteps = [current, ...scenario.upstream];
  const stepLabels = new Map(
    causalSteps.map((step) => [
      `${step.storyId}#${step.stepId}`,
      step.entityLabel,
    ]),
  );
  const changes = whatIfBusinessFacts(
    graph,
    current.entityId,
    hypothesis?.values ?? {},
    stepLabels,
  );
  const localExplanation = () =>
    buildLocalStoryExplanation(
      storyContext,
      changes,
      ruleOutcomes,
      whatIfCommitment(graph, rules, causalSteps, trial.factsOf, stepLabels),
      obligations?.length === 1 ? obligations[0] : undefined,
    );
  const explain = async (systemPrompt: string, signal?: AbortSignal) => {
    const response = await agent.generate({
      systemPrompt,
      signal,
      userPrompt: compactCanonicalJson({
        hypothesisQuestion,
        changes,
        storyContext,
        contractContext: whatIfContractContext(
          graph,
          graph.fulfillmentPair(entity.id)!,
          current,
          scenario.upstream,
          trial.factsOf,
          rules,
        ),
        obligations,
        currentFacts: whatIfBusinessFacts(
          graph,
          current.entityId,
          trial.factsOf(current),
          stepLabels,
        ),
        upstream: upstreamEvidence.map((step) => ({
          workObjectTitle: step.entityLabel,
          actorLabel: scenes.get(step.sequence)?.activity.actor.roleLabel,
          displayDate: businessDate(step.asOf),
          facts: whatIfBusinessFacts(
            graph,
            step.entityId,
            trial.factsOf(step),
            stepLabels,
          ),
        })),
        ruleOutcomes: ruleOutcomes.map((outcome) => ({
          label: outcome.label,
          description: outcome.description,
          kind: outcome.kind === 'breach' ? '违约约定' : '完成条件',
          result: describeWhatIfOutcome(outcome, gap),
        })),
      }),
    });
    const { businessImpactExplanation } = ImpactExplanationSchema.parse(
      responseObject(response),
    );
    const prose = WhatIfNarrativeText.safeParse(businessImpactExplanation);
    if (prose.success) return prose.data;
    if (rules.length) return localExplanation();
    throw prose.error;
  };

  if (hypothesis === undefined || rules.length === 0) {
    return {
      isSpeculative: true,
      ...(hypothesis === undefined ? {} : { hypothesis }),
      ruleOutcomes: [],
      businessImpactExplanation: await explain(WHAT_IF_SPECULATIVE_PROMPT),
    };
  }

  let businessImpactExplanation: string;
  if (localOnly) businessImpactExplanation = localExplanation();
  else if (options.explanation === 'optional') {
    const signal = AbortSignal.timeout(15_000);
    businessImpactExplanation = await abortable(signal, () =>
      explain(WHAT_IF_EXPLANATION_PROMPT, signal),
    ).catch(localExplanation);
  } else businessImpactExplanation = await explain(WHAT_IF_EXPLANATION_PROMPT);
  return {
    isSpeculative: false,
    hypothesis,
    ruleOutcome: ruleOutcomes[0]!,
    ruleOutcomes,
    ...(gap && { completionGap: gap }),
    businessImpactExplanation,
  };
}
