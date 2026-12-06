import {
  canonicalStepRef,
  isCapabilityRole,
  isTimestampText,
  timeAttributeOf,
  type StoryStepAST,
} from '@evidence-poc/evidence-schema';
import type { DomainGraph } from './graph.js';

export interface NegativeCoverageGap {
  id: string;
  code:
    | 'negative_guard_uncovered'
    | 'negative_deadline_uncovered'
    | 'negative_capability_uncovered';
  title: string;
  message: string;
  suggestion: string;
  targetNodeId: string;
  contextRef?: string;
  ruleRef?: string;
  capabilityOperation?: string;
}

type AuthoredStep = { storyId: string; step: StoryStepAST };

function hasOverdueRequest(
  steps: ReadonlyMap<string, AuthoredStep>,
  attempt: AuthoredStep,
  requestRef: string,
  deadlineAttribute: string | undefined,
) {
  const dependencies = ({ storyId, step }: AuthoredStep) =>
    [
      ...step.basedOn,
      ...Object.values(step.pathParameters ?? {}).map(({ stepRef }) => stepRef),
    ].map((ref) => canonicalStepRef(storyId, ref));
  const pending = dependencies(attempt);
  const seen = new Set<string>();
  while (pending.length) {
    const ref = pending.pop()!;
    if (seen.has(ref)) continue;
    seen.add(ref);
    const source = steps.get(ref);
    if (!source) continue;
    if (
      source.step.workObjectRef === requestRef &&
      (source.step.expectedStatus ?? 0) < 400
    ) {
      const deadline =
        deadlineAttribute && source.step.values[deadlineAttribute];
      // A derived deadline may be absent from the story's authored values.
      if (
        !isTimestampText(deadline) ||
        Date.parse(attempt.step.asOf) > Date.parse(deadline)
      )
        return true;
    }
    pending.push(...dependencies(source));
  }
  return false;
}

/** Use authored stories for coverage hints. Acceptance separately replays the steps. */
export function negativeCoverageGaps(
  graph: DomainGraph,
): NegativeCoverageGap[] {
  const stories = graph.document.stories;
  const steps = new Map<string, AuthoredStep>();
  const rejections: AuthoredStep[] = [];
  const rejectedSubjects = new Set<string>();
  const capabilityErrors = new Set<string>();
  for (const { id: storyId, steps: local } of stories) {
    for (const step of local) {
      const authored = { storyId, step };
      steps.set(canonicalStepRef(storyId, step.id), authored);
      if ((step.expectedStatus ?? 0) < 400) continue;
      rejections.push(authored);
      rejectedSubjects.add(step.workObjectRef);
      const error = step.expect?.capabilityError;
      if (error)
        capabilityErrors.add(
          `${error.roleKey}:${error.operation}:${error.errorCode}`,
        );
    }
  }

  const remediedRules = new Set<string>();
  const remediedRequests = new Set<string>();
  for (const { kind, forkedFrom } of stories) {
    if (kind !== 'breach_branch' || !forkedFrom) continue;
    const anchor = steps.get(
      canonicalStepRef(forkedFrom.storyId, forkedFrom.stepId),
    );
    if (!anchor) continue;
    if (forkedFrom.triggerRuleRef) remediedRules.add(forkedFrom.triggerRuleRef);
    else remediedRequests.add(anchor.step.workObjectRef);
  }

  const gaps: NegativeCoverageGap[] = [];
  for (const { id, kind, label, trigger, contextRef } of graph.rules()) {
    if (!trigger) continue;
    const targetNodeId = trigger.subjectRef;
    const target = graph.getEntity(targetNodeId);
    if (!target) continue;
    if (
      kind === 'precondition' ||
      kind === 'eligibility' ||
      kind === 'invariant'
    ) {
      if (rejectedSubjects.has(targetNodeId)) continue;
      const code = 'negative_guard_uncovered';
      gaps.push({
        id: `${code}:${id}`,
        code,
        targetNodeId,
        contextRef,
        ruleRef: id,
        title: `规则「${label}」缺少拒收反例`,
        message:
          '尚未在业务故事中演练触发该规则被拒的场景，建议补充一条反例验证拒收结果。',
        suggestion: '补充反例场景',
      });
    } else if (kind === 'breach' && trigger.event === 'on_deadline') {
      if (remediedRules.has(id) || remediedRequests.has(targetNodeId)) continue;
      const pair = graph.fulfillmentPair(targetNodeId);
      if (!pair) continue;
      const confirmations = new Set(pair.confirmations.map(({ id }) => id));
      const deadline = timeAttributeOf(pair.request, 'deadline')?.name;
      if (
        rejections.some(
          (attempt) =>
            attempt.step.expectedStatus === 409 &&
            !attempt.step.expect?.capabilityError &&
            confirmations.has(attempt.step.workObjectRef) &&
            hasOverdueRequest(steps, attempt, targetNodeId, deadline),
        )
      )
        continue;
      const code = 'negative_deadline_uncovered';
      gaps.push({
        id: `${code}:${id}`,
        code,
        targetNodeId,
        contextRef,
        ruleRef: id,
        title: `「${target.label}」超时后尚未明确处理方式`,
        message:
          '尚未记录超期后是直接拒收还是转入违约处置，可在异常探问中补充对应场景。',
        suggestion: '去异常探问补充',
      });
    }
  }
  for (const role of graph.entities()) {
    if (!isCapabilityRole(role)) continue;
    // Route capability requirements are projected from these role operations.
    for (const { name: operation, errors } of role.capabilities ?? []) {
      for (const { code: errorCode } of errors) {
        if (capabilityErrors.has(`${role.key}:${operation}:${errorCode}`))
          continue;
        const code = 'negative_capability_uncovered';
        gaps.push({
          id: `${code}:${role.id}:${operation}:${errorCode}`,
          code,
          targetNodeId: role.id,
          contextRef: role.contextRef,
          capabilityOperation: operation,
          title: `未演练外部调用失败：${errorCode}`,
          message:
            '该能力错误尚未在业务故事中验证，建议补充失败场景确认拒收与重试表现。',
          suggestion: 'AI 起草失败场景',
        });
      }
    }
  }
  return gaps;
}
