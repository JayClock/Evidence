import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { sha256 } from '../p5/trials.mjs';
import { homepagePresetsFile, materialFiles } from '../p5/inputs.mjs';

const project = 'libs/evidence-evals/';
const dependencies = [
  'dist/promptfoo/judgeAssert.js',
  'dist/promptfoo/magpieReceipt.js',
  'promptfoo/defaults.yaml',
  'promptfoo/rubric-prompt.txt',
  'promptfoo/grader-calibration.yaml',
  'promptfoo/grader-holdout.yaml',
  'promptfoo/homepageCases.mjs',
  ...materialFiles.map((file) => `promptfoo/${file}`),
];

export function judgeFingerprint(root, { endpoint, grader, promptfooVersion }) {
  // A business criterion can be inline in a suite case or loaded from a file.
  const cases = ['promptfoo/cases', 'promptfoo/criteria'].flatMap((dir) =>
    readdirSync(join(root, project, dir))
      .filter((name) => /\.(yaml|txt)$/u.test(name))
      .sort()
      .map((name) => dir + '/' + name),
  );
  return sha256(
    JSON.stringify({
      endpoint,
      grader,
      promptfooVersion,
      dependencies: [
        ...[...dependencies, ...cases].map((file) => project + file),
        homepagePresetsFile,
      ].map((file) => [file, sha256(readFileSync(join(root, file)))]),
    }),
  );
}

const businessGrade = (row) =>
  row.gradingResult.componentResults.find(
    (component) => component.assertion?.metric === 'Business response',
  );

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
    const grade = businessGrade(row);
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
  nonempty(route?.provider) &&
  nonempty(route.model) &&
  (route.version === null || nonempty(route.version));
export function sameRoute(left, right) {
  return (
    knownRoute(left) &&
    knownRoute(right) &&
    ['provider', 'model', 'version'].every(
      (field) => left[field] === right[field],
    )
  );
}

const suites = { development: 11, holdout: 4 };
const routeId = ({ provider, model, version }) =>
  JSON.stringify({ provider, model, version });

export function summarizeCalibrationRoutes(trials) {
  const groups = new Map();
  for (const trial of trials) {
    const route = businessGrade(trial.row)?.metadata?.judgeRoute ?? {
      provider: null,
      model: null,
      version: null,
    };
    const id = routeId(route);
    const group = groups.get(id) ?? { route, rows: [] };
    group.rows.push(trial);
    groups.set(id, group);
  }
  return [...groups.values()].map(
    ({ route: { provider, model, version }, rows }) => ({
      provider,
      model,
      version,
      counts: summarizeCalibration(rows),
    }),
  );
}

export function calibrationEvidence(status) {
  const record = {
    version: 2,
    runId: status.runId,
    fingerprint: status.judgeFingerprint,
  };
  for (const item of status.batches) {
    const { name, sha256, calibration, calibrationRoutes } = item;
    if (!Object.hasOwn(suites, name)) continue;
    if (Object.hasOwn(record, name))
      throw new Error('Duplicate calibration suite: ' + name);
    record[name] = { sha256, counts: calibration, routes: calibrationRoutes };
  }
  return record;
}

export function calibrationRoutes(record) {
  const routes = new Map();
  for (const suite of Object.keys(suites)) {
    for (const route of record?.[suite]?.routes ?? []) {
      const { provider, model, version } = route;
      routes.set(routeId(route), { provider, model, version });
    }
  }
  return [...routes.values()];
}

// Call only after verifyRound has checked both splits and their per-route totals.
// Each native report has one trial per label. A split routed across backends
// cannot prove full coverage for either of them, even if every verdict agrees.
export function calibrationCoverage(record) {
  return calibrationRoutes(record).map((route) => ({
    ...route,
    ...Object.fromEntries(
      Object.keys(suites).map((suite) => [
        suite,
        record[suite].routes.find((entry) => sameRoute(route, entry))?.counts
          .correct ?? 0,
      ]),
    ),
  }));
}

export function completeCalibrationCoverage(round) {
  const { routes, coverage } = round ?? {};
  return (
    Array.isArray(routes) &&
    routes.length > 0 &&
    routes.every(knownRoute) &&
    new Set(routes.map(routeId)).size === routes.length &&
    Array.isArray(coverage) &&
    coverage.length === routes.length &&
    routes.every((route) =>
      coverage.some(
        (entry) =>
          sameRoute(route, entry) &&
          Object.entries(suites).every(
            ([suite, size]) => entry[suite] === 2 * size,
          ),
      ),
    )
  );
}

export function requireCompleteCoverage(round) {
  if (!completeCalibrationCoverage(round))
    throw new Error(
      'Each judge route requires 22 development and 8 holdout judgments in the same round',
    );
}

// All labels must agree. An individual route may receive just one polarity.
function correctCounts(counts) {
  return (
    [counts?.positive, counts?.negative].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) &&
    counts.correct > 0 &&
    counts.correct === counts.positive + counts.negative &&
    ['falsePass', 'falseFail', 'invalid', 'uncertain'].every(
      (key) => counts[key] === 0,
    ) &&
    (counts.consistency === undefined ||
      (counts.consistency?.repeated === 0 &&
        counts.consistency.unanimous === 0))
  );
}

export function verifyRound(record, fingerprint) {
  if (
    record?.version !== 2 ||
    record.fingerprint !== fingerprint ||
    !digest(record.fingerprint) ||
    !nonempty(record.runId)
  )
    throw new Error('Judge calibration is missing or changed');
  for (const [suite, size] of Object.entries(suites)) {
    const item = record[suite];
    const stats = item?.counts;
    if (
      !digest(item?.sha256) ||
      !correctCounts(stats) ||
      stats.positive !== size ||
      stats.negative !== size ||
      !Array.isArray(item.routes) ||
      !item.routes.length
    )
      throw new Error(
        'Calibration evidence is incomplete or disagrees with labels: ' + suite,
      );
    const seen = new Set();
    let positive = 0;
    let negative = 0;
    for (const route of item.routes) {
      if (!knownRoute(route) || seen.has(routeId(route)))
        throw new Error('Unverified or duplicate calibration route: ' + suite);
      seen.add(routeId(route));
      if (!correctCounts(route.counts))
        throw new Error('Calibration route disagrees with labels: ' + suite);
      positive += route.counts.positive;
      negative += route.counts.negative;
    }
    if (positive !== stats.positive || negative !== stats.negative)
      throw new Error('Calibration route totals disagree: ' + suite);
  }
  return record;
}

export function verifyCalibration(record, fingerprint, at = Date.now()) {
  verifyRound(record, fingerprint);
  requireCompleteCoverage({
    routes: calibrationRoutes(record),
    coverage: calibrationCoverage(record),
  });
  const issued = Date.parse(record.approvedAt);
  const expires = Date.parse(record.expiresAt);
  if (
    !nonempty(record.reviewer) ||
    record.drift !== false ||
    !(issued <= at && at < expires)
  )
    throw new Error(
      'Judge calibration approval is missing, changed or expired',
    );
  return record;
}
