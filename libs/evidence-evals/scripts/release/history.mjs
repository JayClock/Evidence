import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const cutoff = '55c2bbeeebc65104236a7bc42b0974dd66354eef';
const onlineBatches = [
  'fixed',
  'development',
  'holdout',
  'A-regression',
  'B-homepage',
  'homepage-presets',
  'regression',
  'staged-evolution',
];

export function classifyBatch(batch) {
  if (!batch) return 'not-started';
  if (batch.signal) return 'interrupted';
  if (!batch.finishedAt) return 'running';
  if (
    batch.invalid ||
    batch.counts?.errors ||
    ![0, 100].includes(batch.exitCode)
  )
    return 'execution-error';
  if (batch.counts?.failed) return 'failed';
  return batch.exitCode === 0 ? 'completed' : 'execution-error';
}

export function summarizeHistory(statuses) {
  const byId = new Map();
  for (const status of statuses) {
    if (
      !status.runId ||
      !status.revision ||
      !status.startedAt ||
      !Array.isArray(status.batches)
    )
      throw new Error('Invalid historical journal');
    const prior = byId.get(status.runId);
    if (prior && JSON.stringify(prior) !== JSON.stringify(status))
      throw new Error('Conflicting journals for ' + status.runId);
    byId.set(status.runId, status);
  }
  const runs = [...byId.values()].sort((a, b) =>
    a.startedAt.localeCompare(b.startedAt),
  );
  const cutoffRun = runs.findLast(
    (run) => run.stage === 'formal' && run.revision === cutoff,
  );
  if (!cutoffRun) throw new Error('Historical cutoff is missing');
  const formal = runs.filter(
    (run) => run.stage === 'formal' && run.startedAt <= cutoffRun.startedAt,
  );
  const reached = (names) =>
    formal.filter((run) => run.batches.some((b) => names.includes(b.name)))
      .length;
  return {
    counts: {
      formal: formal.length,
      A: reached(['A-regression']),
      B: reached(['B-homepage']),
      full: reached(onlineBatches.slice(5)),
    },
    runs: runs.map(({ runId, stage, revision, startedAt, gate, batches }) => ({
      runId,
      stage,
      revision,
      startedAt,
      gate,
      afterCutoff: startedAt > cutoffRun.startedAt,
      batchOrder: batches.map(({ name }) => name),
      batches: Object.fromEntries(
        onlineBatches.map((name) => [
          name,
          classifyBatch(batches.find((b) => b.name === name)),
        ]),
      ),
    })),
  };
}

export function readHistory(root) {
  const statuses = [];
  const missingStatus = [];
  for (const dir of readdirSync(root).filter((name) =>
    name.startsWith('p5-g1-'),
  )) {
    try {
      statuses.push(
        JSON.parse(readFileSync(join(root, dir, 'status.json'), 'utf8')),
      );
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      missingStatus.push(dir);
    }
  }
  return { ...summarizeHistory(statuses), missingStatus };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  console.log(
    JSON.stringify(readHistory(process.argv[2] ?? 'dist/evals'), null, 2),
  );
