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

/** @public Promptfoo afterAll hook for the upgrade matrix. */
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
  const directory = path.resolve('dist/evals');
  await mkdir(directory, { recursive: true });
  const filename = `${evalId.replaceAll(':', '-')}-models-summary.json`;
  await writeFile(
    path.join(directory, filename),
    JSON.stringify({ evalId, columns }, null, 2) + '\n',
  );
  console.table(columns);
}
