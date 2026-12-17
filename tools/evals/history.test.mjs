import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  evidence,
  key,
  sha256,
} from '../../libs/evidence-evals/scripts/p5/trials.mjs';
import {
  classifyBatch,
  cutoff,
  readHistory,
  summarizeHistory,
} from './history.mjs';

const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const fixture = json(
  new URL('./fixtures/history-review.json', import.meta.url),
);
const catalog = json(new URL('./check-review.json', import.meta.url));

function reviewKey(row) {
  return `${row.suite}/${row.caseId}/${row.checkId}`;
}

test('counts formal starts separately from calibration and later activity', () => {
  const statuses = [...fixture.historicalRuns, ...fixture.subsequentRuns].map(
    (run) => ({
      ...run,
      batches: run.batchOrder.map((name) => ({ name })),
    }),
  );
  assert.deepEqual(summarizeHistory([...statuses, statuses[0]]).counts, {
    formal: 26,
    A: 18,
    B: 2,
    full: 0,
  });
  assert.throws(
    () => summarizeHistory([...statuses, { ...statuses[0], revision: cutoff }]),
    /Conflicting journals/,
  );
  assert.equal(classifyBatch(undefined), 'not-started');
  assert.equal(classifyBatch({ startedAt: 'start' }), 'running');
  assert.equal(classifyBatch({ signal: 'SIGTERM' }), 'interrupted');
  assert.equal(
    classifyBatch({
      finishedAt: 'end',
      exitCode: 100,
      invalid: 'missing report',
    }),
    'execution-error',
  );
  assert.equal(
    classifyBatch({ finishedAt: 'end', exitCode: 100, counts: { failed: 1 } }),
    'failed',
  );
});

test('indexes the reviewed checks and keeps the fixed-answer judge flip separate', () => {
  const checks = new Set(catalog.map(reviewKey));
  assert.equal(checks.size, catalog.length);
  for (const entry of catalog) {
    assert.ok(['redline', 'quality'].includes(entry.severity));
    for (const field of [
      'owner',
      'basis',
      'evidenceRef',
      'positive',
      'negative',
    ])
      assert.ok(entry[field].trim());
  }
  const rows = new Set();
  const counts = Object.fromEntries(
    Object.keys(fixture.counts).map((kind) => [kind, 0]),
  );
  for (const row of fixture.rows) {
    const id = `${row.runId}/${key(row)}/${row.checkId}`;
    assert.ok(!rows.has(id));
    rows.add(id);
    assert.ok(checks.has(reviewKey(row)));
    assert.ok(row.review);
    if (row.attribution) counts[row.attribution]++;
  }
  assert.deepEqual(counts, fixture.counts);
  const [prior, flipped] = fixture.rows.find((row) => row.fixed).fixed;
  assert.match(prior.answerSha, /^[a-f0-9]{64}$/);
  assert.equal(prior.answerSha, flipped.answerSha);
  assert.deepEqual(prior.source, flipped.source);
  assert.equal(prior.original.pass, true);
  assert.deepEqual(prior.original, flipped.original);
  assert.equal(prior.judge.pass, true);
  assert.equal(flipped.judge.pass, false);
});

const archiveRoot = process.env.EVIDENCE_HISTORY_ROOT;
test(
  'rechecks local historical report hashes, assertions and receipts',
  { skip: !archiveRoot },
  () => {
    const history = readHistory(archiveRoot);
    assert.deepEqual(history.counts, fixture.coverage);
    for (const row of fixture.rows) {
      if (row.fixed) {
        for (const item of row.fixed) {
          const dir = join(archiveRoot, item.archive);
          const bytes = readFileSync(join(dir, item.file));
          assert.equal(sha256(bytes), item.digest);
          const fixed = JSON.parse(bytes).results.find(
            (trial) => key(trial) === key(row),
          );
          assert.deepEqual(fixed.original.judge, item.original);
          const echo = json(join(dir, 'echo/echo.json')).results.results.find(
            (trial) =>
              trial.testCase?.description ===
              JSON.stringify([row.suite, row.caseId, row.repeatIndex]),
          );
          assert.equal(sha256(echo?.response?.output ?? ''), item.answerSha);
        }
        continue;
      }
      const dir = join(archiveRoot, row.source.archive);
      const status = json(join(dir, 'status.json'));
      assert.equal(status.runId, row.runId);
      const bytes = readFileSync(join(dir, row.source.file));
      assert.equal(sha256(bytes), row.source.digest);
      const report = JSON.parse(bytes);
      const trial = report.results.results.find(
        (item) => item.id === row.source.rowId,
      );
      assert.equal(trial.testCase.description.split(' ')[0], row.caseId);
      assert.equal(trial.repeatIndex ?? 0, row.repeatIndex);
      const assertion = trial.gradingResult.componentResults.find(
        (entry) => entry.assertion.type === row.original.type,
      );
      assert.equal(assertion.pass, row.original.pass);
      if (!assertion.pass) assert.equal(assertion.reason, row.original.reason);
      if (row.suite !== 'grader-calibration') evidence(trial);
    }
  },
);
