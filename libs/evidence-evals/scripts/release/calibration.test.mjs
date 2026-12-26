import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { homepagePresetsFile } from '../p5/inputs.mjs';
import {
  calibrationCoverage,
  calibrationEvidence,
  calibrationRoutes,
  completeCalibrationCoverage,
  judgeFingerprint,
  knownRoute,
  sameRoute,
  summarizeCalibration,
  summarizeCalibrationRoutes,
  verifyCalibration,
  verifyRound,
} from './calibration.mjs';

const counts = (positive, negative = positive) => ({
  positive,
  negative,
  correct: positive + negative,
  falsePass: 0,
  falseFail: 0,
  invalid: 0,
  uncertain: 0,
});
const route = { provider: 'fixture', model: 'judge', version: '1.2' };
const alternate = { provider: 'other', model: 'judge', version: null };
const fingerprint = 'f'.repeat(64);

function status() {
  return {
    runId: 'reference',
    judgeFingerprint: fingerprint,
    batches: [
      { name: 'build' },
      {
        name: 'development',
        sha256: 'a'.repeat(64),
        calibration: counts(11),
        calibrationRoutes: [
          { ...route, counts: counts(11, 10) },
          { ...alternate, counts: counts(0, 1) },
        ],
      },
      {
        name: 'holdout',
        sha256: 'b'.repeat(64),
        calibration: counts(4),
        calibrationRoutes: [{ ...route, counts: counts(4) }],
      },
    ],
  };
}

test('requires approval for the matching calibration fingerprint', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'evidence-calibration-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const lib = join(root, 'libs/evidence-evals');
  mkdirSync(join(lib, 'dist/promptfoo'), { recursive: true });
  cpSync(new URL('../../promptfoo', import.meta.url), join(lib, 'promptfoo'), {
    recursive: true,
  });
  const homepagePresets = join(root, homepagePresetsFile);
  mkdirSync(dirname(homepagePresets), { recursive: true });
  writeFileSync(homepagePresets, 'homepage material');
  writeFileSync(join(lib, 'dist/promptfoo/judgeAssert.js'), 'fixture parser');
  writeFileSync(
    join(lib, 'dist/promptfoo/magpieReceipt.js'),
    'fixture receipt',
  );
  const settings = {
    endpoint: 'https://judge.example/v1',
    grader: 'judge',
    promptfooVersion: '0.127.0',
  };
  const fingerprint = judgeFingerprint(root, settings);
  const journal = status();
  journal.batches[1].calibrationRoutes = [{ ...route, counts: counts(11) }];
  const record = {
    ...calibrationEvidence(journal),
    fingerprint,
    reviewer: 'domain reviewer',
    drift: false,
    approvedAt: '2025-01-01T00:00:00Z',
    expiresAt: '2025-02-01T00:00:00Z',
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
  for (const change of [
    { version: 1, route },
    { reviewer: ' ' },
    { approvedAt: '2025-01-16' },
  ])
    assert.throws(() =>
      verifyCalibration({ ...record, ...change }, fingerprint, date),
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
  const changed = judgeFingerprint(root, settings);
  assert.notEqual(changed, fingerprint);
  writeFileSync(
    join(lib, 'promptfoo/cases/staged-evolution.yaml'),
    'updated inline criterion',
  );
  const changedInline = judgeFingerprint(root, settings);
  assert.notEqual(changedInline, changed);
  writeFileSync(join(lib, 'promptfoo/materials/S06.txt'), 'updated terms');
  const changedMaterial = judgeFingerprint(root, settings);
  assert.notEqual(changedMaterial, changedInline);
  writeFileSync(homepagePresets, 'updated homepage material');
  const changedHomepage = judgeFingerprint(root, settings);
  assert.notEqual(changedHomepage, changedMaterial);
  assert.throws(
    () =>
      verifyCalibration(
        { ...record, fingerprint: changedMaterial },
        changedHomepage,
        date,
      ),
    /changed/,
  );
});

test('diagnoses mixed routes but refuses approval even if all labels agree', () => {
  const journal = status();
  const record = calibrationEvidence(journal);
  assert.equal(record.version, 2);
  assert.equal(record.runId, journal.runId);
  assert.equal(record.build, undefined);
  assert.equal(verifyRound(record, fingerprint), record);
  assert.deepEqual(calibrationRoutes(record), [route, alternate]);
  assert.deepEqual(calibrationCoverage(record), [
    { ...route, development: 21, holdout: 8 },
    { ...alternate, development: 1, holdout: 0 },
  ]);
  assert.throws(
    () =>
      verifyCalibration(
        {
          ...record,
          reviewer: 'domain',
          drift: false,
          approvedAt: '2025-01-01',
          expiresAt: '2025-02-01',
        },
        fingerprint,
        Date.parse('2025-01-10'),
      ),
    /22 development and 8 holdout/,
  );
  assert.ok(knownRoute(alternate));
  assert.ok(sameRoute(alternate, { ...alternate }));
  for (const change of [
    { provider: ' ' },
    { model: null },
    { version: undefined },
    { version: '' },
  ]) {
    const unknown = { ...alternate, ...change };
    assert.ok(!knownRoute(unknown));
    assert.ok(!sameRoute(unknown, unknown));
  }
  journal.batches.push(journal.batches[2]);
  assert.throws(() => calibrationEvidence(journal), /Duplicate/);
});

test('requires both complete splits for every backend and version', () => {
  const routes = [route, alternate];
  const coverage = routes.map((r) => ({ ...r, development: 22, holdout: 8 }));
  assert.ok(completeCalibrationCoverage({ routes, coverage }));
  for (const faulty of [
    undefined,
    [],
    [coverage[0]],
    [coverage[0], coverage[0]],
    [coverage[0], { ...coverage[1], development: 21 }],
    [coverage[0], { ...coverage[1], holdout: 7 }],
    [coverage[0], { ...coverage[1], version: 'other' }],
  ])
    assert.ok(!completeCalibrationCoverage({ routes, coverage: faulty }));
});

test('blocks changed labels, missing evidence, duplicate routes and inconsistent per-route totals', () => {
  for (const mutate of [
    (record) => (record.version = 1),
    (record) => (record.runId = ''),
    (record) => delete record.holdout,
    (record) => (record.development.sha256 = 'bad'),
    (record) => (record.holdout.counts = counts(4, 3)),
    (record) => (record.holdout.routes = []),
    (record) => (record.holdout.routes = null),
    (record) => delete record.holdout.routes[0].version,
    (record) => (record.development.routes[0].model = ' '),
    (record) => (record.development.routes[1].provider = null),
    (record) => Object.assign(record.development.routes[1], route),
    (record) => (record.development.routes[1].counts = counts(1, 0)),
    (record) => (record.development.routes[1].counts = counts(-1, 2)),
    (record) => (record.development.routes[1].counts = counts(0.5, 0.5)),
    (record) => (record.development.routes[1].counts.correct = 2),
    (record) => record.holdout.routes.push({ ...alternate, counts: counts(0) }),
    (record) =>
      (record.holdout.routes[0].counts.consistency = {
        repeated: 1,
        unanimous: 0,
      }),
    ...['falsePass', 'falseFail', 'uncertain', 'invalid'].map(
      (field) => (record) => record.holdout.routes[0].counts[field]++,
    ),
  ]) {
    const record = calibrationEvidence(status());
    mutate(record);
    assert.throws(
      () => verifyRound(record, fingerprint),
      Error,
      mutate.toString(),
    );
  }
});

test('reports per-backend labels and keeps unknown and versioned routes distinct', () => {
  const unversioned = { ...route, version: null };
  const trials = [
    [route, 'pass', 'pass'],
    [alternate, 'fail', 'pass'],
    [route, 'fail', 'fail'],
    [unversioned, 'pass', 'uncertain'],
    [undefined, 'fail', 'invalid'],
  ].map(([judgeRoute, expectedJudgeVerdict, verdict], i) => ({
    caseId: 'case' + i,
    row: {
      testCase: { metadata: { expectedJudgeVerdict } },
      gradingResult: {
        componentResults: [
          {
            assertion: { metric: 'Business response' },
            metadata: { judgeRoute, replyJudgment: { verdict } },
          },
        ],
      },
    },
  }));
  const groups = summarizeCalibrationRoutes(trials);
  assert.deepEqual(groups, [
    { ...route, counts: summarizeCalibration([trials[0], trials[2]]) },
    { ...alternate, counts: summarizeCalibration([trials[1]]) },
    { ...unversioned, counts: summarizeCalibration([trials[3]]) },
    {
      provider: null,
      model: null,
      version: null,
      counts: summarizeCalibration([trials[4]]),
    },
  ]);
  assert.equal(groups[1].counts.falsePass, 1);
  assert.equal(groups[2].counts.uncertain, 1);
  assert.equal(groups[3].counts.invalid, 1);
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
