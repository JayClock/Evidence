import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  judgeFingerprint,
  sameRoute,
  summarizeCalibration,
  verifyCalibration,
} from './calibration.mjs';

const counts = (size) => ({
  positive: size,
  negative: size,
  correct: size * 2,
  falsePass: 0,
  falseFail: 0,
  invalid: 0,
  uncertain: 0,
});
const route = { provider: 'fixture', model: 'judge', version: '1.2' };

test('reuses a signed calibration only for identical judge inputs and known routes', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'evidence-calibration-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const lib = join(root, 'libs/evidence-evals');
  mkdirSync(join(lib, 'dist/promptfoo'), { recursive: true });
  cpSync(
    new URL('../../libs/evidence-evals/promptfoo', import.meta.url),
    join(lib, 'promptfoo'),
    { recursive: true },
  );
  writeFileSync(join(lib, 'dist/promptfoo/judgeAssert.js'), 'fixture parser');
  const settings = {
    endpoint: 'https://judge.example/v1',
    grader: 'judge',
    promptfooVersion: '0.127.0',
  };
  const fingerprint = judgeFingerprint(root, settings);
  const record = {
    version: 1,
    fingerprint,
    route,
    reviewer: 'domain reviewer',
    runId: 'reference',
    drift: false,
    approvedAt: '2025-01-01T00:00:00Z',
    expiresAt: '2025-02-01T00:00:00Z',
    development: { sha256: 'a'.repeat(64), counts: counts(11) },
    holdout: { sha256: 'b'.repeat(64), counts: counts(4) },
  };
  const date = Date.parse('2025-01-15');
  assert.equal(verifyCalibration(record, fingerprint, date), record);
  mkdirSync(join(root, 'libs/evidence-agent'));
  writeFileSync(join(root, 'libs/evidence-agent/prompt.txt'), 'new generator');
  assert.equal(judgeFingerprint(root, settings), fingerprint);
  assert.notEqual(
    judgeFingerprint(root, {
      ...settings,
      endpoint: 'https://other.example/v1',
    }),
    fingerprint,
  );
  assert.ok(sameRoute(route, { ...route }));
  assert.ok(!sameRoute(route, { ...route, version: '1.3' }));
  assert.ok(!sameRoute(route, { ...route, version: null }));
  assert.throws(
    () => verifyCalibration(record, fingerprint, Date.parse(record.expiresAt)),
    /expired/,
  );
  assert.throws(
    () => verifyCalibration({ ...record, drift: true }, fingerprint, date),
    /changed/,
  );
  assert.throws(
    () =>
      verifyCalibration(
        {
          ...record,
          holdout: {
            ...record.holdout,
            counts: { ...counts(4), falsePass: 1 },
          },
        },
        fingerprint,
        date,
      ),
    /disagrees/,
  );
  writeFileSync(join(lib, 'promptfoo/criteria/HP06.txt'), 'updated criterion');
  assert.throws(
    () => verifyCalibration(record, judgeFingerprint(root, settings), date),
    /changed/,
  );
});

test('reports uncertain and invalid negatives without counting them as correct', () => {
  const trials = ['pass', 'fail', 'uncertain', 'invalid'].map(
    (verdict, repeatIndex) => ({
      caseId: 'negative',
      repeatIndex,
      row: {
        testCase: { metadata: { expectedJudgeVerdict: 'fail' } },
        gradingResult: {
          componentResults: [
            {
              assertion: { metric: 'Business response' },
              metadata: { replyJudgment: { verdict } },
            },
          ],
        },
      },
    }),
  );
  assert.deepEqual(summarizeCalibration(trials), {
    positive: 0,
    negative: 4,
    falsePass: 1,
    falseFail: 0,
    uncertain: 1,
    invalid: 1,
    correct: 1,
    consistency: { repeated: 1, unanimous: 0 },
  });
});
