import {
  storyLineageSteps,
  type DomainModelDocument,
  type StoryStepAST,
} from '@evidence-poc/evidence-schema';
import type { SensorIssue } from '@evidence-poc/evidence-model-core';

const signature = ({ workObjectRef, actorRef }: StoryStepAST) =>
  `${workObjectRef}/${actorRef}`;
const pairs = (steps: readonly StoryStepAST[]) =>
  steps.slice(1).map((step, i) => `${signature(steps[i]!)}>${signature(step)}`);

export function runNativeStoryComplexity(
  model: DomainModelDocument,
): SensorIssue[] {
  const stories = new Map(model.stories.map((story) => [story.id, story]));
  return model.stories.flatMap((story) => {
    const issues: SensorIssue[] = [];
    const add = (
      code: string,
      title: string,
      message: string,
      suggestion: string,
    ) =>
      issues.push({
        issueId: `audit_story_complexity:${code}:${story.id}`,
        source: 'audit_story_complexity',
        severity: 'warn',
        code,
        title,
        message,
        suggestion,
        contextRef: story.primaryContextRef,
      });
    const local = [...story.steps].sort((a, b) => a.sequence - b.sequence);
    const localPairs = pairs(local);
    if (story.kind === 'primary') {
      if (local.length > 14)
        add(
          'STORY_TOO_LONG',
          `「${story.title}」有 ${local.length} 个自有步骤`,
          '主故事超过 14 个自有步骤。',
          '沿合同或履约目标拆分，使用 prerequisites 引用上游凭证。',
        );
      const firstOccurrence = new Map<string, number>();
      const repeated = localPairs.some((pair, i) => {
        const first = firstOccurrence.get(pair);
        if (first === undefined) firstOccurrence.set(pair, i);
        return first !== undefined && first < i - 1;
      });
      if (repeated)
        add(
          'STORY_REPEATED_SEGMENT',
          `「${story.title}」有重复步骤段`,
          '相同经办方连续出具同类凭证的步骤段出现多次。',
          '复用前置故事，需要重复实例时给每次实例分配 alias。',
        );
    } else {
      try {
        const prior = new Map<string, StoryStepAST[]>();
        for (const { origin, ref, step } of storyLineageSteps(
          stories,
          story.id,
        )) {
          if (origin === 'local') continue;
          const key = ref.split('#', 1)[0]!;
          const group = prior.get(key) ?? [];
          group.push(step);
          prior.set(key, group);
        }
        const priorPairs = new Set([...prior.values()].flatMap(pairs));
        const priorIds = new Set(
          [...prior.values()].flatMap((steps) =>
            steps
              .map(({ values }) => values.id)
              .filter((id) => typeof id === 'string'),
          ),
        );
        if (
          localPairs.some((pair) => priorPairs.has(pair)) ||
          local.some(
            ({ values }) =>
              typeof values.id === 'string' && priorIds.has(values.id),
          )
        )
          add(
            'STORY_BRANCH_REPLAYS_PREFIX',
            `「${story.title}」重演前置步骤`,
            '分支包含已有的前置凭证或重复的步骤段。',
            '保留异常触发后的动作，通过 forkedFrom 和 prerequisites 引用既有凭证。',
          );
      } catch {
        // Static validation reports broken dependencies and cycles.
      }
    }
    return issues;
  });
}
