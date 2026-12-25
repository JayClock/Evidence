import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import {
  evaluateWhatIfTrigger,
  WhatIfDispatchError,
  type WhatIfTriggerEvaluation,
} from '@evidence/fulfillment';
import { whatIfRulesForStep } from '@evidence/model-core';
import {
  readWorkspaceJson,
  workspacePaths,
  writeWorkspaceFile,
} from '@evidence/model-io';
import {
  businessCounterexampleSchema,
  businessRegressionSetSchema,
  type BusinessCounterexample,
  type BusinessExpectation,
  type BusinessRegressionResult,
  type SaveBusinessCounterexample,
} from '@evidence/protocol';
import { equalJsonData } from '@evidence/schema';
import type { StoryReader } from './storyService.js';

const regressionPath = (root: string) =>
  join(workspacePaths(root).evidence, 'business-regression.json');

export function listBusinessCounterexamples(root: string) {
  return (
    readWorkspaceJson(root, regressionPath(root), businessRegressionSetSchema)
      ?.cases ?? []
  );
}

export async function writeBusinessCounterexamples(
  root: string,
  cases: readonly BusinessCounterexample[],
) {
  if (cases.length === 0) return;
  const content = JSON.stringify({ version: 1, cases }, null, 2);
  await writeWorkspaceFile(root, regressionPath(root), `${content}\n`);
}

export async function saveBusinessCounterexample(
  root: string,
  reader: StoryReader,
  { flowId, stepRef, triggerId, name, expected }: SaveBusinessCounterexample,
) {
  const { graph } = reader.index;
  const { flow, step } = reader.index.step(flowId, stepRef);
  const trigger = reader
    .step(flowId, stepRef)
    .triggers.find(({ id }) => id === triggerId);
  if (!trigger || trigger.mode === 'structural')
    throw Error('EXECUTABLE_HYPOTHESIS_REQUIRED');
  if (
    expected.kind === 'rule' &&
    !whatIfRulesForStep(graph, step.entityId).some(
      ({ id }) => id === expected.ruleId,
    )
  )
    throw Error('EXPECTED_RULE_NOT_FOUND');
  if (expected.kind === 'rejection') {
    const rule = graph.getRule(expected.ruleId);
    if (
      !rule ||
      rule.trigger?.subjectRef !== expected.entityRef ||
      (rule.kind !== 'eligibility' &&
        rule.kind !== 'precondition' &&
        rule.kind !== 'invariant')
    )
      throw Error('EXPECTED_REJECTION_RULE_NOT_FOUND');
  }

  const cases = listBusinessCounterexamples(root);
  const snapshot = {
    name,
    source: {
      kind: 'what_if',
      flowId,
      flowTitle: flow.flowTitle,
      stepRef,
      entityRef: step.entityId,
      entityLabel: step.entityLabel,
      triggerId,
      category: trigger.category,
      label: trigger.label,
      summary: trigger.triggerSummary,
      ...(trigger.targetedRuleId && { targetedRuleId: trigger.targetedRuleId }),
    },
    input: trigger.hypothesis,
    expected,
  } as const;
  const existing = cases.find((saved) =>
    equalJsonData(saved, { ...snapshot, id: saved.id }),
  );
  if (existing) return existing;
  const saved = businessCounterexampleSchema.parse({
    id: randomUUID(),
    ...snapshot,
  });
  cases.push(saved);
  await writeBusinessCounterexamples(root, cases);
  return saved;
}

type Attempt = NonNullable<WhatIfTriggerEvaluation['attempts']>[number];

function replayCase(
  reader: StoryReader,
  { id, source, input, expected }: BusinessCounterexample,
): BusinessRegressionResult {
  const compare = (actual: BusinessExpectation): BusinessRegressionResult => ({
    id,
    actual,
    verdict: equalJsonData(actual, expected) ? 'matched' : 'mismatch',
  });
  const failed = (
    message: string,
    stage: 'rule' | 'scenario' = 'scenario',
  ): BusinessRegressionResult => ({
    id,
    verdict: 'execution_failed',
    stage,
    message,
  });
  const rejection = ({
    entityRef,
    rejectionRuleId,
  }: Attempt): BusinessExpectation | undefined =>
    rejectionRuleId
      ? { kind: 'rejection', entityRef, ruleId: rejectionRuleId }
      : undefined;

  try {
    const { graph } = reader.index;
    const { flow, step } = reader.index.step(source.flowId, source.stepRef);
    if (
      step.entityId !== source.entityRef ||
      step.entityKind !== 'fulfillment_request'
    )
      return failed('来源步骤对应的履约申请已变更。');
    if (!graph.fulfillmentPair(step.entityId))
      return failed('当前模型缺少该请求的履约关系。');
    const evaluation = evaluateWhatIfTrigger(
      graph,
      flow,
      step,
      {
        id: source.triggerId,
        label: source.label,
        triggerSummary: source.summary,
        category: source.category,
        targetedRuleId: source.targetedRuleId,
        hypothesis: input,
        expectedItems: [],
      },
      { collectRuleErrors: true },
    );
    const attempts = evaluation.attempts ?? [];
    const invalid = attempts.find(
      (attempt) => !attempt.ok && !attempt.rejectionRuleId,
    );
    if (invalid)
      return failed(
        invalid.ruleError ?? invalid.message ?? invalid.entityLabel,
        invalid.ruleError ? 'rule' : 'scenario',
      );
    if (expected.kind === 'rule') {
      const observed = evaluation.ruleOutcomes.find(
        ({ ruleId }) => ruleId === expected.ruleId,
      );
      if (observed)
        return compare({
          kind: 'rule',
          ruleId: observed.ruleId,
          value: observed.result,
        });
      const error = evaluation.unevaluatedRules?.find(
        ({ ruleId }) => ruleId === expected.ruleId,
      );
      return failed(
        error?.reason ?? `当前模型未执行规则「${expected.ruleId}」。`,
        'rule',
      );
    }
    const rejections = attempts.flatMap((attempt) => rejection(attempt) ?? []);
    const refused =
      rejections.find((item) => equalJsonData(item, expected)) ?? rejections[0];
    if (refused) return compare(refused);
    const errors = evaluation.unevaluatedRules?.filter(
      ({ ruleId }) => !evaluation.breached || ruleId === source.targetedRuleId,
    );
    if (errors?.length)
      return failed(
        errors.map(({ label, reason }) => `${label} · ${reason}`).join('\n'),
        'rule',
      );
    return compare({
      kind: 'result',
      value: evaluation.breached ? 'breached' : 'not_breached',
    });
  } catch (cause) {
    if (cause instanceof WhatIfDispatchError) {
      const refused = rejection(cause.attempt);
      if (refused) return compare(refused);
      if (cause.attempt.ruleError)
        return failed(cause.attempt.ruleError, 'rule');
    }
    if (cause instanceof Error && cause.message === 'STEP_NOT_FOUND')
      return failed('当前模型中找不到来源流程或步骤。');
    return failed(cause instanceof Error ? cause.message : String(cause));
  }
}

export function runBusinessCounterexamples(
  root: string,
  reader: StoryReader,
  id?: string,
) {
  const cases = listBusinessCounterexamples(root);
  if (id === undefined) return cases.map((item) => replayCase(reader, item));
  const selected = cases.find((item) => item.id === id);
  if (!selected) throw Error('BUSINESS_COUNTEREXAMPLE_NOT_FOUND');
  return [replayCase(reader, selected)];
}
