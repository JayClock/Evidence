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
  for (const { id, kind, trigger, contextRef } of graph.rules()) {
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
        title: '守卫或不变量缺少负向故事',
        message: `「${target.label}」的规则 ${id} 尚无负向步骤覆盖。`,
        suggestion: '请确认触发拒绝的业务输入，并记录预期状态与错误码。',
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
        title: '到期违约缺少拒收或处置故事',
        message: `「${target.label}」的规则 ${id} 尚无超时拒收负向故事或违约处置分支覆盖。`,
        suggestion:
          '请确认超时后的业务决定，补充拒收尝试或对应的违约处置故事。',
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
          title: '能力错误缺少负向故事',
          message: `「${role.label}」的能力 ${operation} 声明的错误 ${errorCode} 尚无负向步骤覆盖。`,
          suggestion:
            '请记录调用失败的业务场景，并在拒绝步骤的 expect.capabilityError 中引用该错误。',
        });
      }
    }
  }
  return gaps;
}
