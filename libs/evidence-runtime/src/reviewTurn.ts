import type {
  AssumptionResolution,
  StoryReviewRequest,
} from '@evidence/model-session/story-review';
import { randomUUID } from 'node:crypto';
import {
  buildFmCheckReport,
  createDomainGraph,
  indexStoryReview,
  projectDisputeEvidenceChain,
  resolveStoryTraces,
} from '@evidence/model-core';
import { executeOperator, type MaintainReads } from '@evidence/model-session';
import {
  ReviewProposalSchema,
  ReviewSuggestionSchema,
  type ReviewDiscussion,
  type ReviewProposal,
} from '@evidence/protocol/agent';
import {
  canonicalStepRef,
  equalJsonData,
  isJsonValue,
  type Assumption,
  type DomainModelDocument,
} from '@evidence/schema';

import { separateQuestions } from './followUps.js';
import { confirmsRuleChange } from './turnWriteScope.js';

type Rewrite = {
  id: string;
  revision: number;
  resolution: AssumptionResolution;
  expressions: ReadonlyMap<string, string>;
  document: DomainModelDocument;
};

export function validateReviewedDecisions(
  before: DomainModelDocument,
  after: DomainModelDocument,
  confirmedChanges: string | undefined,
  rewrite: Rewrite | undefined,
  reviewedAssumption: string | undefined,
) {
  const needsReview = (error: string) => ({ code: 'review.required', error });
  if (before.assumptions !== after.assumptions) {
    for (const assumption of before.assumptions ?? []) {
      if (
        assumption.status !== 'ai_assumed' &&
        !equalJsonData(
          assumption,
          after.assumptions?.find(({ id }) => id === assumption.id),
        )
      )
        return needsReview(
          `已审定的业务口径「${assumption.summary}」须在审核台重新选择。`,
        );
    }
    for (const assumption of after.assumptions ?? []) {
      if (assumption.status === 'ai_assumed') continue;
      const previous = before.assumptions?.find(
        ({ id }) => id === assumption.id,
      );
      if (previous?.status === assumption.status) continue;
      if (
        reviewedAssumption !== assumption.id ||
        assumption.status !== 'user_overridden'
      )
        return needsReview('业务口径须由用户在审核台审定。');
    }
  }
  if (before.disputes !== after.disputes) {
    for (const dispute of before.disputes ?? []) {
      if (
        dispute.status === 'accepted' &&
        !equalJsonData(
          dispute,
          after.disputes?.find(({ id }) => id === dispute.id),
        )
      )
        return needsReview(
          `已接受的举证「${dispute.title}」须在审核台重新审阅。`,
        );
    }
    if (
      after.disputes?.some(
        ({ id, status }) =>
          status === 'accepted' &&
          !before.disputes?.some(
            (dispute) => dispute.id === id && dispute.status === 'accepted',
          ),
      )
    )
      return needsReview('争议举证须由用户在审核台接受。');
  }
  if (before.rules === after.rules) return;
  const protectedIds = new Set<string>();
  for (const assumption of before.assumptions ?? []) {
    if (assumption.status === 'ai_assumed') continue;
    for (const { ruleIds } of assumption.targetRefs) {
      for (const id of ruleIds ?? []) {
        if (!rewrite?.expressions.has(id)) protectedIds.add(id);
      }
    }
  }
  if (!protectedIds.size) return;
  const rules = new Map(after.rules.map((rule) => [rule.id, rule]));
  for (const rule of before.rules) {
    if (
      protectedIds.has(rule.id) &&
      !equalJsonData(rule, rules.get(rule.id)) &&
      (!confirmedChanges || !confirmsRuleChange(confirmedChanges, rule))
    )
      return {
        code: 'WRITE_SCOPE_CONFIRMATION_REQUIRED',
        error: `规则「${rule.label}」关联已审定的业务口径。须先说明影响并取得确认，未提交模型变更。`,
      };
  }
  return undefined;
}

type StepRef = { storyId: string; stepId: string };
type EvidenceRef = StepRef & { fieldName?: string };
const stepKey = ({ storyId, stepId }: StepRef) =>
  canonicalStepRef(storyId, stepId);

function newModelErrors(
  before: DomainModelDocument,
  after: DomainModelDocument,
) {
  const previous = new Set(buildFmCheckReport({ model: before }).report.errors);
  return buildFmCheckReport({ model: after }).report.errors.some(
    (error) => !previous.has(error),
  );
}

function prepareRewrite(
  document: DomainModelDocument,
  assumption: Assumption,
  suggestion: Extract<ReviewProposal['suggestion'], { kind: 'revise' }>,
  revision: number,
  maintainReads: MaintainReads,
) {
  if (
    assumption.status !== 'ai_assumed' ||
    suggestion.unresolved.length ||
    !suggestion.rules.length ||
    suggestion.choice === assumption.currentChoice
  )
    return;
  const option = assumption.alternatives.find(
    ({ id }) => id === suggestion.alternativeId,
  );
  if (suggestion.alternativeId && option?.label !== suggestion.choice) return;
  const resolution: AssumptionResolution = option
    ? {
        id: assumption.id,
        action: 'select_alternative',
        alternativeId: option.id,
      }
    : { id: assumption.id, action: 'override', choice: suggestion.choice };
  const ruleIds = new Set(
    assumption.targetRefs.flatMap(({ ruleIds }) => ruleIds ?? []),
  );
  const expressions = new Map(
    suggestion.rules.map(({ id, expression }) => [id, expression]),
  );
  if (expressions.size !== suggestion.rules.length) return;
  const approvedRules = suggestion.rules.flatMap(({ id, expression }) => {
    const rule = document.rules.find((rule) => rule.id === id);
    return rule?.kind === 'derivation' &&
      ruleIds.has(id) &&
      rule.expression !== expression
      ? [{ ...rule, expression }]
      : [];
  });
  if (approvedRules.length !== expressions.size) return;
  const revised = executeOperator(
    document,
    {
      operator: 'mutate_rules',
      input: {
        upsert: approvedRules.map(({ id, expression }) => ({
          ruleId: id,
          patch: { expression },
        })),
      },
    },
    maintainReads,
  ).document;
  if (!equalJsonData(document.disputes, revised.disputes)) return;
  if (newModelErrors(document, revised)) return;
  const beforeFlows = resolveStoryTraces(document);
  const afterFlows = resolveStoryTraces(revised);
  const targetEntities = new Set(
    approvedRules.map(({ target }) => target.entityRef),
  );
  const affectedSteps = new Map<
    string,
    NonNullable<ReviewProposal['preview']>['steps'][number]
  >();
  const affectedFlows = new Map<string, string>();
  const observedRules = new Set<string>();
  const affectedEntities = new Set(targetEntities);
  const facts: NonNullable<ReviewProposal['preview']>['facts'] = [];
  for (const [flowIndex, beforeFlow] of beforeFlows.entries()) {
    const afterFlow = afterFlows[flowIndex];
    if (!afterFlow || beforeFlow.flowId !== afterFlow.flowId) return;
    for (const [stepIndex, before] of beforeFlow.steps.entries()) {
      const after = afterFlow.steps[stepIndex];
      if (!after || before.ref !== after.ref) return;
      const { storyId, stepId, entityLabel, entityId, sequence, asOf } = before;
      let affected = targetEntities.has(entityId);
      for (const fieldName of new Set([
        ...Object.keys(before.values),
        ...Object.keys(after.values),
      ])) {
        const oldValue = before.values[fieldName];
        const newValue = after.values[fieldName];
        if (equalJsonData(oldValue, newValue)) continue;
        if (
          oldValue === undefined ||
          newValue === undefined ||
          !isJsonValue(oldValue) ||
          !isJsonValue(newValue)
        )
          return;
        affected = true;
        facts.push({
          storyId,
          stepId,
          fieldName,
          flowId: beforeFlow.flowId,
          sequence,
          asOf,
          before: oldValue,
          after: newValue,
        });
        for (const rule of approvedRules)
          if (
            rule.target.entityRef === entityId &&
            rule.target.attribute === fieldName
          )
            observedRules.add(rule.id);
      }
      if (affected) {
        affectedSteps.set(stepKey(before), {
          storyId,
          stepId,
          label: `${before.activity} · ${entityLabel}`,
        });
        affectedFlows.set(beforeFlow.flowId, beforeFlow.flowTitle);
        affectedEntities.add(entityId);
      }
    }
  }
  if (observedRules.size !== approvedRules.length) return;
  const id = randomUUID();
  const expected = executeOperator(
    revised,
    {
      operator: 'resolve_assumptions',
      input: { resolutions: [resolution] },
    },
    maintainReads,
  ).document;
  return {
    rewrite: {
      id,
      revision,
      resolution,
      expressions,
      document: expected,
    } satisfies Rewrite,
    preview: {
      id,
      resolution,
      beforeChoice: assumption.currentChoice,
      choice: suggestion.choice,
      ...(option && { alternativeEffect: option.businessEffect }),
      rules: approvedRules.map(({ id, label, expression }) => ({
        id,
        label,
        before: document.rules.find((rule) => rule.id === id)!.expression,
        after: expression,
      })),
      entities: document.entities
        .filter(({ id }) => affectedEntities.has(id))
        .map(({ id, label }) => ({ id, label })),
      steps: [...affectedSteps.values()],
      flows: [...affectedFlows].map(([id, label]) => ({ id, label })),
      facts,
    } satisfies NonNullable<ReviewProposal['preview']>,
  };
}

export function prepareReviewDiscussion(
  document: DomainModelDocument,
  discussion: ReviewDiscussion,
  maintainReads: MaintainReads,
) {
  const { target, flowId } = discussion;
  const graph = createDomainGraph(document);
  const index = indexStoryReview(document, graph);
  const assumption =
    target.kind === 'assumption'
      ? document.assumptions?.find(({ id }) => id === target.id)
      : undefined;
  const dispute =
    target.kind === 'dispute'
      ? document.disputes?.find(({ id }) => id === target.id)
      : undefined;
  const chain = dispute ? projectDisputeEvidenceChain(index, dispute) : [];
  const stepRefs = new Set<string>();
  for (const { story, step } of index.steps.values()) {
    if (
      assumption &&
      index
        .ownAssumptions(story.id, step.id)
        .some(({ id }) => id === assumption.id)
    )
      stepRefs.add(canonicalStepRef(story.id, step.id));
  }
  for (const { stepRef } of chain) stepRefs.add(stepKey(stepRef));
  if (dispute?.fieldTarget)
    stepRefs.add(stepKey(dispute.fieldTarget.targetStepRef));
  if (target.kind === 'step') stepRefs.add(stepKey(target));
  const selectedStep =
    discussion.step ?? (target.kind === 'step' ? target : undefined);
  if (
    (target.kind === 'assumption' && !assumption) ||
    (target.kind === 'dispute' && !dispute) ||
    (selectedStep &&
      (!stepRefs.has(stepKey(selectedStep)) ||
        !index.steps.has(stepKey(selectedStep))))
  )
    throw new Error('审阅事项已变化，请重新定位。');
  if (discussion.sequence && !flowId)
    throw new Error('审阅步骤序号需要当前流程。');
  if (flowId) {
    const flow = resolveStoryTraces(document).find(
      (flow) => flow.flowId === flowId,
    );
    if (
      !flow ||
      !flow.steps.some(
        (step) =>
          stepRefs.has(stepKey(step)) &&
          (!selectedStep || stepKey(step) === stepKey(selectedStep)) &&
          (!discussion.sequence || step.sequence === discussion.sequence),
      )
    )
      throw new Error('审阅事项已不在所选流程。');
  }
  const validSource = (ref: EvidenceRef) => {
    const fact = index.steps.get(stepKey(ref));
    if (!fact || !stepRefs.has(stepKey(ref))) return;
    if (
      dispute &&
      !chain.some(
        ({ stepRef, proofField }) =>
          stepKey(stepRef) === stepKey(ref) &&
          (!ref.fieldName || proofField === ref.fieldName),
      ) &&
      (!dispute.fieldTarget ||
        stepKey(dispute.fieldTarget.targetStepRef) !== stepKey(ref) ||
        (ref.fieldName && dispute.fieldTarget.fieldName !== ref.fieldName))
    )
      return;
    const item = chain.find(
      ({ stepRef, proofField }) =>
        stepKey(stepRef) === stepKey(ref) && proofField === ref.fieldName,
    );
    const value = ref.fieldName
      ? index.sampleValue(ref.storyId, ref.stepId, ref.fieldName)
      : undefined;
    if (
      ref.fieldName &&
      value === undefined &&
      !item &&
      ref.fieldName !== 'asOf' &&
      !graph
        .attributesOf(fact.step.workObjectRef)
        .some(({ name }) => name === ref.fieldName)
    )
      return;
    return {
      ...ref,
      label: `${fact.story.title} · ${fact.step.activity}`,
      ...(value !== undefined && { value }),
      ...(ref.fieldName && {
        status:
          item?.status ??
          (value === undefined ? ('missing' as const) : ('supported' as const)),
      }),
      ...(item && {
        ...(item.proofValue !== undefined && { proofValue: item.proofValue }),
      }),
    };
  };
  const selectedField =
    target.kind === 'step' && target.fieldName
      ? validSource({
          storyId: target.storyId,
          stepId: target.stepId,
          fieldName: target.fieldName,
        })
      : undefined;
  if (target.kind === 'step' && target.fieldName && !selectedField)
    throw new Error('审阅字段已变化，请重新定位。');
  const sourceSteps = [...stepRefs].flatMap((key) => {
    const fact = index.steps.get(key);
    return fact
      ? [
          {
            storyId: fact.story.id,
            stepId: fact.step.id,
            activity: fact.step.activity,
            asOf: fact.step.asOf,
            workObjectRef: fact.step.workObjectRef,
            values: fact.step.values,
          },
        ]
      : [];
  });
  const ruleIds = new Set(
    assumption?.targetRefs.flatMap(({ ruleIds }) => ruleIds ?? []),
  );
  return {
    context: {
      assumption,
      dispute,
      chain,
      steps: sourceSteps,
      selectedField,
      rules: document.rules.filter(({ id }) => ruleIds.has(id)),
      recentInput: discussion.context,
    },
    finish(
      messages: string,
      rootPath: string,
      requestId: string,
      original: string,
    ) {
      const blocks = [
        ...messages.matchAll(
          /^\s*```evidence-review\s*\n([\s\S]*?)^\s*```\s*$/gm,
        ),
      ];
      if (
        blocks.length !== 1 ||
        messages.slice((blocks[0].index ?? 0) + blocks[0][0].length).trim() ||
        (messages.match(/```evidence-review/g)?.length ?? 0) !== 1 ||
        blocks[0][1].length > 32768
      )
        return;
      let raw: unknown;
      try {
        raw = JSON.parse(blocks[0][1]);
      } catch {
        return;
      }
      const { body, items } = separateQuestions(raw);
      const parsed = ReviewSuggestionSchema.safeParse(body);
      if (!parsed.success) return;
      const suggestion = parsed.data;
      if (
        ((suggestion.kind === 'keep' || suggestion.kind === 'revise') &&
          !assumption) ||
        (suggestion.kind === 'proof' && !dispute)
      )
        return;
      const sources =
        'evidence' in suggestion ? suggestion.evidence.map(validSource) : [];
      if (sources.some((source) => !source)) return;
      let prepared: ReturnType<typeof prepareRewrite>;
      if (assumption && suggestion.kind === 'revise') {
        try {
          prepared = prepareRewrite(
            document,
            assumption,
            suggestion,
            discussion.revision,
            maintainReads,
          );
        } catch {
          // An unverified suggestion remains available for discussion only.
        }
      }
      const proposal: ReviewProposal = {
        requestId,
        rootPath,
        original,
        revision: discussion.revision,
        target,
        flowId,
        step: discussion.step,
        sequence: discussion.sequence,
        ...(assumption && { currentChoice: assumption.currentChoice }),
        suggestion,
        sources: sources.filter((source) => source !== undefined),
        ...(prepared && { preview: prepared.preview }),
      };
      const verified = ReviewProposalSchema.safeParse(proposal);
      return verified.success
        ? {
            proposal: verified.data,
            rewrite: prepared?.rewrite,
            items:
              suggestion.kind === 'explain' || suggestion.kind === 'clarify'
                ? items
                : undefined,
          }
        : undefined;
    },
  };
}

export type { Rewrite };

export type ReviewWrite = {
  request: StoryReviewRequest;
  rewrite?: Rewrite;
  applied?: boolean;
  rejected?: boolean;
};

type DisputeRequest = Extract<StoryReviewRequest, { kind: 'dispute' }>;

export function validateDisputeTarget(
  document: DomainModelDocument,
  request: DisputeRequest,
) {
  if (request.disputeId) {
    if (
      document.disputes?.find(({ id }) => id === request.disputeId)?.status !==
      'gap_reported'
    )
      throw new Error('请先报告所选争议的举证缺口。');
    return;
  }
  const { targetStepRef, fieldName } = request;
  if (!targetStepRef || !fieldName) throw new Error('请选择要质询的步骤字段。');
  const graph = createDomainGraph(document);
  const index = indexStoryReview(document, graph);
  const step = index.steps.get(stepKey(targetStepRef))?.step;
  if (
    !step ||
    (fieldName !== 'asOf' &&
      !graph
        .attributesOf(step.workObjectRef)
        .some(({ name }) => name === fieldName) &&
      index.sampleValue(
        targetStepRef.storyId,
        targetStepRef.stepId,
        fieldName,
      ) === undefined) ||
    document.disputes?.some(({ fieldTarget }) =>
      equalJsonData(fieldTarget, { targetStepRef, fieldName }),
    )
  )
    throw new Error('审阅字段已变化，请重新定位。');
}

export function disputeResult(
  before: DomainModelDocument,
  after: DomainModelDocument,
  request: DisputeRequest,
) {
  if (!request.disputeId) return;
  const previous = before.disputes?.find(({ id }) => id === request.disputeId);
  const next = after.disputes?.find(({ id }) => id === request.disputeId);
  if (!previous || !next || previous === next || equalJsonData(previous, next))
    return 'unchanged';
  return projectDisputeEvidenceChain(indexStoryReview(after), next).every(
    ({ status }) => status === 'supported',
  )
    ? 'ready'
    : 'incomplete';
}
