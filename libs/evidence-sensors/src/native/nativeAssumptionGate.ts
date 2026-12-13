import {
  computeSubgraphDependencyClosure,
  indexStoryReview,
  isBlockingAssumption,
  type SensorIssue,
} from '@evidence/model-core';
import type { DomainModelDocument } from '@evidence/schema';

export function runNativeAssumptionGate(
  model: DomainModelDocument,
  scopeRefs?: readonly string[],
): SensorIssue[] {
  if (!model.assumptions?.length) return [];
  const review = indexStoryReview(model);
  const source = 'audit_story_complexity';
  const scope = scopeRefs?.length ? new Set(scopeRefs) : undefined;
  const issues = new Map<string, SensorIssue>();
  for (const story of model.stories) {
    if (scope && !scope.has(story.primaryContextRef)) continue;
    for (const step of story.steps) {
      const closure = computeSubgraphDependencyClosure(
        review,
        story.id,
        step.id,
      );
      if (!closure?.assumptions.length) continue;
      const pending = closure.assumptions.filter(isBlockingAssumption);
      for (const assumption of pending) {
        const code = 'ASSUMPTION_UNRESOLVED';
        const issueId = `${source}:${code}:${assumption.id}`;
        issues.set(issueId, {
          issueId,
          code,
          source,
          severity: 'block',
          message: assumption.summary,
          contextRef: story.primaryContextRef,
          targetNodeId: step.workObjectRef,
        });
      }
      if (
        !pending.length &&
        story.deliveryRevisions?.[step.id] !== closure.revision
      ) {
        const code = 'STORY_HARDENING_REQUIRED';
        const issueId = `${source}:${code}:${story.id}#${step.id}`;
        issues.set(issueId, {
          issueId,
          code,
          source,
          severity: 'block',
          message: `「${story.title}」第 ${step.sequence} 步等待契约校验。`,
          contextRef: story.primaryContextRef,
          targetNodeId: step.workObjectRef,
        });
      }
    }
  }
  return [...issues.values()];
}
