import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { AfterAllExtensionHookContext, EvaluateResult } from 'promptfoo';

type Trial = Pick<EvaluateResult, 'repeatGroupId' | 'repeatIndex' | 'success'>;

export function threeRunRates(trials: readonly Trial[]) {
  const cases = new Map<string, Trial[]>();
  for (const trial of trials) {
    if (trial.repeatGroupId === undefined) continue;
    const group = cases.get(trial.repeatGroupId) ?? [];
    group.push(trial);
    cases.set(trial.repeatGroupId, group);
  }
  const groups = [...cases.values()];
  const complete =
    groups.length > 0 &&
    trials.length === groups.length * 3 &&
    groups.every(
      (group) =>
        group.length === 3 &&
        [0, 1, 2].every((index) =>
          group.some((trial) => trial.repeatIndex === index),
        ),
    );
  return {
    'pass@3': complete
      ? groups.filter((group) => group.some((trial) => trial.success)).length /
        groups.length
      : null,
    'pass^3': complete
      ? groups.filter((group) => group.every((trial) => trial.success)).length /
        groups.length
      : null,
  };
}

export function topFailureReasons(
  trials: readonly Pick<EvaluateResult, 'success' | 'gradingResult'>[],
) {
  const counts = new Map<string, number>();
  for (const { success, gradingResult } of trials) {
    if (success || !gradingResult) continue;
    const reasons = new Set<string>();
    for (const result of gradingResult.componentResults ?? [gradingResult]) {
      if (result.pass) continue;
      if (result.metadata?.graderError) {
        reasons.add('Grader error');
      } else if (result.assertion?.type === 'javascript') {
        // The sensor assertion joins its individual check failures with '; '.
        for (const reason of result.reason.split('; ')) {
          const [check] = reason.split(':', 1);
          const toolCheck = /^(firstTool|requiredTools|forbiddenTools)$/.test(
            check,
          );
          reasons.add(toolCheck ? reason : check);
        }
      } else {
        reasons.add(result.assertion?.metric ?? result.reason);
      }
    }
    for (const reason of reasons)
      counts.set(reason, (counts.get(reason) ?? 0) + 1);
  }
  return [...counts]
    .sort(([a, aCount], [b, bCount]) => bCount - aCount || a.localeCompare(b))
    .slice(0, 10)
    .map(([reason, failedTrials]) => ({ reason, failedTrials }));
}

/** @public Promptfoo afterAll hook shared by all evaluation suites. */
export async function afterAll({
  evalId,
  prompts,
  results,
}: AfterAllExtensionHookContext) {
  const columns = prompts.map((prompt, index) => {
    const trials = results.filter((result) => result.promptIdx === index);
    const metrics = prompt.metrics;
    return {
      provider: prompt.provider,
      trials: trials.length,
      errors: metrics?.testErrorCount,
      graderErrors: trials.filter((trial) =>
        trial.gradingResult?.componentResults?.some(
          (assertion) => assertion.metadata?.graderError,
        ),
      ).length,
      passRate: trials.length
        ? trials.filter((trial) => trial.success).length / trials.length
        : null,
      ...threeRunRates(trials),
      meanLatencyMs:
        trials.length && metrics
          ? metrics.totalLatencyMs / trials.length
          : null,
      modelTokens: metrics?.tokenUsage.total,
      modelCostUsd: metrics?.cost,
    };
  });
  const failureReasons = topFailureReasons(results);
  const directory = path.resolve('dist/evals');
  await mkdir(directory, { recursive: true });
  const filename = `${evalId.replaceAll(':', '-')}-models-summary.json`;
  await writeFile(
    path.join(directory, filename),
    JSON.stringify({ evalId, columns, failureReasons }, null, 2) + '\n',
  );
  console.table(columns);
  if (failureReasons.length) {
    console.log('Top 10 assertion failure reasons (failed trials):');
    console.table(failureReasons);
  }
}
