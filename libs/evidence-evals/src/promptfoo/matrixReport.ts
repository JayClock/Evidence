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
  limit = 10,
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
          const toolCheck =
            /^(readBeforeWrite|requiredTools|forbiddenTools)$/.test(check);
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
    .slice(0, limit)
    .map(([reason, failedTrials]) => ({ reason, failedTrials }));
}

// Promptfoo reports assertion usage separately. Compare only the modeling provider's responses.
export function columnMetrics(trials: EvaluateResult[]) {
  const total = (values: (number | undefined)[]) =>
    values.length &&
    values.every(
      (n): n is number => typeof n === 'number' && Number.isFinite(n),
    )
      ? values.reduce((sum, n) => sum + n, 0)
      : null;
  const mean = (value: number | null) =>
    value === null ? null : value / trials.length;
  const modelTokens = total(trials.map((t) => t.response?.tokenUsage?.total));
  const modelCostUsd = total(trials.map((t) => t.response?.cost ?? t.cost));
  return {
    trials: trials.length,
    passRate: trials.length
      ? trials.filter((t) => t.success).length / trials.length
      : null,
    ...threeRunRates(trials),
    modelTokens,
    modelCostUsd,
    meanTokens: mean(modelTokens),
    meanCostUsd: mean(modelCostUsd),
    meanLatencyMs: mean(total(trials.map((t) => t.latencyMs))),
  };
}

type Comparison = { passRate: number | null; meanTokens: number | null };
export function ablationDecision(
  full: Comparison,
  omit: Comparison,
  redLine: boolean,
  complete = true,
) {
  const deltaPassRate =
    full.passRate === null || omit.passRate === null
      ? null
      : full.passRate - omit.passRate;
  const deltaMeanTokensPct =
    full.meanTokens === null || !omit.meanTokens
      ? null
      : (full.meanTokens - omit.meanTokens) / omit.meanTokens;
  let decision = 'keep';
  if (complete && deltaPassRate !== null) {
    if (
      deltaMeanTokensPct !== null &&
      deltaMeanTokensPct > 0.25 &&
      deltaPassRate < 0.05
    )
      decision = 'rewrite_candidate';
    else if (!redLine && deltaPassRate < 0.02) decision = 'retire_candidate';
  }
  return { deltaPassRate, deltaMeanTokensPct, redLine, decision };
}

/** @public Promptfoo afterAll hook shared by all evaluation suites. */
export async function afterAll({
  evalId,
  config,
  prompts,
  results,
}: AfterAllExtensionHookContext) {
  const metrics = prompts.map((prompt, index) => {
    const trials = results.filter((result) => result.promptIdx === index);
    const reasons = trials.flatMap((trial) =>
      topFailureReasons([trial], Infinity).map((r) => r.reason),
    );
    return {
      provider: trials[0]?.provider.label || prompt.provider,
      ...columnMetrics(trials),
      errors: prompt.metrics?.testErrorCount,
      graderErrors: trials.filter((t) =>
        t.gradingResult?.componentResults?.some((a) => a.metadata?.graderError),
      ).length,
      redLine: reasons.some((r) =>
        /^(noWriteToolsCalled|forbiddenTools|zeroSensorBlocks|expectedStoryBlocker)(:|$)/.test(
          r,
        ),
      ),
    };
  });
  const full = metrics.find((c) => c.provider === 'baseline-full');
  const columns = metrics.map((c) =>
    full && c.provider.startsWith('omit-')
      ? {
          ...c,
          ...ablationDecision(
            full,
            c,
            c.redLine,
            [full, c].every(
              (column) =>
                column['pass^3'] !== null &&
                !column.errors &&
                !column.graderErrors,
            ) && c.trials === full.trials,
          ),
        }
      : c,
  );
  const suite = config.tags?.suite;
  if (!suite || !/^[a-z-]+$/.test(suite))
    throw new Error('Missing or invalid suite tag');
  const failureReasons = topFailureReasons(results);
  const directory = path.resolve('dist/evals');
  await mkdir(directory, { recursive: true });
  await writeFile(
    path.join(directory, `${suite}-summary.json`),
    JSON.stringify({ evalId, columns, failureReasons }, null, 2) + '\n',
  );
  console.table(columns);
  if (failureReasons.length) console.table(failureReasons);
}
