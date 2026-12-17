import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sha256 } from '../../libs/evidence-evals/scripts/p5/trials.mjs';

const project = 'libs/evidence-evals/';
const dependencies = [
  'dist/promptfoo/judgeAssert.js',
  'promptfoo/defaults.yaml',
  'promptfoo/rubric-prompt.txt',
  'promptfoo/grader-calibration.yaml',
  'promptfoo/grader-holdout.yaml',
  'promptfoo/cases/grader-calibration.yaml',
  'promptfoo/cases/grader-holdout.yaml',
  ...['HP06', 'S02', 'S06', 'V01'].map((id) => `promptfoo/criteria/${id}.txt`),
];

export function judgeFingerprint(root, { endpoint, grader, promptfooVersion }) {
  return sha256(
    JSON.stringify({
      endpoint,
      grader,
      promptfooVersion,
      dependencies: dependencies.map((file) => [
        file,
        sha256(readFileSync(join(root, project, file))),
      ]),
    }),
  );
}

export function summarizeCalibration(trials) {
  if (!trials.length) throw new Error('Empty calibration results');
  const counts = {
    positive: 0,
    negative: 0,
    falsePass: 0,
    falseFail: 0,
    uncertain: 0,
    invalid: 0,
    correct: 0,
  };
  const groups = new Map();
  for (const { row, caseId } of trials) {
    const expected = row.testCase.metadata?.expectedJudgeVerdict;
    if (!['pass', 'fail'].includes(expected))
      throw new Error('Missing calibration label');
    counts[expected === 'pass' ? 'positive' : 'negative']++;
    const grade = row.gradingResult.componentResults.find(
      (component) => component.assertion?.metric === 'Business response',
    );
    const { verdict = 'invalid', checks = [] } =
      grade?.metadata?.replyJudgment ?? {};
    const item =
      verdict === 'invalid' || !['pass', 'fail', 'uncertain'].includes(verdict)
        ? 'invalid'
        : verdict === 'uncertain' ||
            checks.some((check) => check.verdict === 'uncertain')
          ? 'uncertain'
          : verdict === expected
            ? 'correct'
            : verdict === 'pass'
              ? 'falsePass'
              : 'falseFail';
    counts[item]++;
    const repeats = groups.get(caseId) ?? [];
    repeats.push(item);
    groups.set(caseId, repeats);
  }
  const repeated = [...groups.values()].filter((items) => items.length > 1);
  return {
    ...counts,
    consistency: {
      repeated: repeated.length,
      unanimous: repeated.filter((items) => new Set(items).size === 1).length,
    },
  };
}

const nonempty = (value) => typeof value === 'string' && !!value.trim();
const digest = (value) =>
  typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
export const knownRoute = (route) =>
  [route?.provider, route?.model, route?.version].every(nonempty);
export function sameRoute(left, right) {
  return (
    knownRoute(left) &&
    knownRoute(right) &&
    ['provider', 'model', 'version'].every(
      (field) => left[field] === right[field],
    )
  );
}

export function verifyCalibration(record, fingerprint, at = Date.now()) {
  const issued = Date.parse(record?.approvedAt);
  const expires = Date.parse(record?.expiresAt);
  if (
    record?.version !== 1 ||
    record.fingerprint !== fingerprint ||
    !digest(record.fingerprint) ||
    !nonempty(record.reviewer) ||
    !nonempty(record.runId) ||
    record.drift !== false ||
    !(issued <= at && at < expires) ||
    !knownRoute(record.route)
  )
    throw new Error(
      'Judge calibration is missing, changed, expired or has an unverified route',
    );
  for (const [suite, size] of [
    ['development', 11],
    ['holdout', 4],
  ]) {
    const item = record[suite];
    const stats = item?.counts;
    if (
      !digest(item?.sha256) ||
      stats?.positive !== size ||
      stats.negative !== size ||
      stats.correct !== 2 * size ||
      ['falsePass', 'falseFail', 'invalid', 'uncertain'].some(
        (key) => stats[key] !== 0,
      )
    )
      throw new Error(
        'Calibration evidence is incomplete or disagrees with labels: ' + suite,
      );
  }
  return record;
}
