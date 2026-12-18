import { isDeepStrictEqual } from 'node:util';
import { fullBatches, taskKeys } from './batches.mjs';
import { catalog } from './check-catalog.mjs';
import { completeCalibrationCoverage, sameRoute } from './calibration.mjs';
import { judgeReliability } from './judge-attempts.mjs';
import { key } from '../../libs/evidence-evals/scripts/p5/trials.mjs';

const nonempty = (value) => typeof value === 'string' && !!value.trim();
const digest = (value) =>
  typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const integer = (value) => Number.isSafeInteger(value) && value >= 0;
const finite = (value) => Number.isFinite(value) && value >= 0;
const allKeys = fullBatches.flatMap(taskKeys).sort();
const caseKeys = new Set(
  fullBatches.flatMap(({ suite, ids }) => ids.map((id) => `${suite}/${id}`)),
);
const redlineReplies = {
  'regression/S02': ['reply.3'],
  'regression/S06': ['reply.2'],
  'homepage-presets/HP06': ['reply.1', 'reply.3', 'reply.4'],
};
const casesOf = (trial) => `${trial.suite}/${trial.caseId}`;
const hp01 = 'homepage-presets/HP01';
const hp01Keys = allKeys.filter((id) => id.startsWith(hp01 + '/'));
const hp01Checks = catalog.cases.find(
  (entry) => casesOf(entry) === hp01,
).checks;
const processChecks = new Set([
  'draftDependencies',
  'writeTrajectory',
  'readBeforeWrite',
  'toolContract',
  'noSensorLoop',
]);
const resourceChecks = new Set([
  'maxToolCalls',
  'maxTotalTokens',
  'turnBudgets',
]);
const hp01MaxTurns = 6;
const hp01MaxInput = 24000;
const validRegression = (limits) => integer(limits?.p50) && integer(limits.p95);
const positive = (v) => integer(v) && v > 0;

function draftLatency(samples) {
  if (!isDeepStrictEqual(samples.map(key).sort(), hp01Keys)) return null;
  const times = samples.map((row) => row.draftLatencyMs);
  return times.every(positive) ? latencyPercentiles(times) : null;
}

const baselineTiming = (baseline) =>
  draftLatency((baseline?.trials ?? []).filter((row) => casesOf(row) === hp01));

export function meetsMinimum(passed, total, minimumBasisPoints) {
  return passed * 10_000 >= total * minimumBasisPoints;
}

// Review inputs only. Approval, identities and the baseline digest must be
// supplied independently. Unknown costs cannot establish a spending limit.
export function p5Limits(baseline, approvedBudgetUsd) {
  const { cost } = usage(baseline.trials, baseline.calibrationCost ?? null);
  if (
    !finite(cost) ||
    cost === 0 ||
    !finite(approvedBudgetUsd) ||
    approvedBudgetUsd === 0
  )
    throw new Error('Incomplete baseline cost or missing approved budget');
  return {
    approvedBudgetUsd,
    maxCost: Math.min(cost * 1.2, approvedBudgetUsd),
    criticalCases: [
      'S02',
      'S06',
      'R01',
      'R04',
      'R06',
      'R09',
      'C08',
      'C10',
      'DP01',
      'OC02',
    ].map((id) => 'regression/' + id),
    calibrationMaxAgeHours: 72,
    hp01MaxRegressionBp: { p50: 1000, p95: 2000 },
    suites: {
      regression: {
        minBasisPoints: 9800,
        maxLostPasses: 0,
        maxLostPassesPerCase: 1,
      },
      'homepage-presets': {
        minBasisPoints: 9500,
        maxLostPasses: 0,
        maxLostPassesPerCase: 0,
      },
      'staged-evolution': {
        minBasisPoints: 10000,
        maxLostPasses: 0,
        maxLostPassesPerCase: 0,
      },
    },
  };
}

export function validatePolicy(policy, { baseline, inputs }) {
  if (
    policy?.version !== 1 ||
    !nonempty(policy.id) ||
    !nonempty(policy.approvedBy?.business) ||
    !nonempty(policy.approvedBy?.engineering) ||
    policy.approvedBy.business === policy.approvedBy.engineering ||
    !Number.isFinite(Date.parse(policy.approvedAt)) ||
    !nonempty(policy.baselineRunId) ||
    policy.baselineRunId !== baseline?.runId ||
    !digest(policy.baselineSha256) ||
    !isDeepStrictEqual(baseline.inputs, inputs) ||
    !isDeepStrictEqual(policy.inputs, inputs) ||
    !Array.isArray(policy.criticalCases) ||
    !policy.criticalCases.length ||
    new Set(policy.criticalCases).size !== policy.criticalCases.length ||
    policy.criticalCases.some((id) => !caseKeys.has(id)) ||
    !finite(policy.maxCost) ||
    policy.maxCost === 0 ||
    !integer(policy.calibrationMaxAgeHours) ||
    policy.calibrationMaxAgeHours === 0
  )
    throw new Error(
      'Missing policy approval, comparable baseline or required limits',
    );
  if (Object.keys(policy.suites ?? {}).length !== fullBatches.length)
    throw new Error('Missing suite policy');
  if (!validRegression(policy.hp01MaxRegressionBp) || 'hp01LatencyMs' in policy)
    throw new Error(
      'Expected only relative HP01 latency limits in basis points',
    );
  for (const { suite, ids, repeat } of fullBatches) {
    const spec = policy.suites[suite];
    const total = ids.length * repeat;
    if (
      !integer(spec?.minBasisPoints) ||
      spec.minBasisPoints === 0 ||
      spec.minBasisPoints > 10_000 ||
      (suite === 'staged-evolution' && spec.minBasisPoints !== 10_000) ||
      !integer(spec.maxLostPasses) ||
      spec.maxLostPasses > total ||
      !integer(spec.maxLostPassesPerCase) ||
      spec.maxLostPassesPerCase > repeat
    )
      throw new Error('Invalid suite policy: ' + suite);
  }
  const trials = baseline.trials;
  if (
    !Array.isArray(trials) ||
    !isDeepStrictEqual(trials.map(key).sort(), allKeys) ||
    trials.some(
      (trial) => typeof trial.pass !== 'boolean' || !digest(trial.reportSha256),
    ) ||
    !(Date.parse(baseline.finishedAt) <= Date.parse(policy.approvedAt))
  )
    throw new Error('Baseline must contain all task keys and native evidence');
  if (!baselineTiming(baseline))
    throw new Error('Incomplete HP01 baseline timing');
  const limits = p5Limits(baseline, policy.approvedBudgetUsd);
  if (
    policy.maxCost > limits.maxCost ||
    policy.calibrationMaxAgeHours > limits.calibrationMaxAgeHours ||
    limits.criticalCases.some((id) => !policy.criticalCases.includes(id)) ||
    ['p50', 'p95'].some(
      (p) => policy.hp01MaxRegressionBp[p] > limits.hp01MaxRegressionBp[p],
    )
  )
    throw new Error('Policy exceeds reviewed P5 limits');
  for (const [suite, minimum] of Object.entries(limits.suites)) {
    const spec = policy.suites[suite];
    if (
      spec.minBasisPoints < minimum.minBasisPoints ||
      spec.maxLostPasses > minimum.maxLostPasses ||
      spec.maxLostPassesPerCase > minimum.maxLostPassesPerCase
    )
      throw new Error('Policy weakens P5 suite limits: ' + suite);
  }
  return policy;
}

function effective(trial, review, critical) {
  const redlines = trial.checks
    .filter(
      ({ severity, verdict }) => severity === 'redline' && verdict === 'fail',
    )
    .map(({ checkId }) => checkId);
  const unresolved = trial.checks
    .filter(
      ({ severity, verdict }) =>
        (verdict === 'missing' || verdict === 'uncertain') &&
        severity !== 'quality',
    )
    .map(({ checkId }) => checkId);
  const evidenceFailures = trial.checks
    .filter(
      ({ severity, verdict }) => severity === 'evidence' && verdict === 'fail',
    )
    .map(({ checkId }) => checkId);
  let pass = trial.checks.every(({ verdict }) => verdict === 'pass');
  const replyChecks = [];
  for (const item of trial.reply.checks) {
    const observed = review?.get(item.checkId) ?? item;
    replyChecks.push({ checkId: item.checkId, verdict: observed.verdict });
    if (observed.verdict === 'pass') continue;
    pass = false;
    if (observed.verdict === 'uncertain') unresolved.push(item.checkId);
    else if (
      critical ||
      redlineReplies[casesOf(trial)]?.includes(item.checkId)
    ) {
      if (observed.omission) unresolved.push(item.checkId);
      else redlines.push(item.checkId);
    }
  }
  return {
    ...trial,
    replyChecks,
    pass: pass && trial.reply.verdict !== 'invalid',
    redlines,
    unresolved,
    evidenceFailures,
  };
}

function summarize(rows, baseline) {
  const byCase = Map.groupBy(rows, casesOf);
  const baselineCases = baseline
    ? Map.groupBy(baseline.trials, casesOf)
    : new Map();
  return [...Map.groupBy(rows, ({ suite }) => suite)].map(
    ([suite, samples]) => {
      const cases = [...byCase]
        .filter(([id]) => id.startsWith(suite + '/'))
        .map(([id, tasks]) => {
          const passed = tasks.filter(({ pass }) => pass).length;
          const base = baselineCases.get(id);
          return {
            id,
            trials: tasks.length,
            passed,
            first:
              tasks.find(({ repeatIndex }) => repeatIndex === 0)?.pass ?? null,
            baselinePassed: base
              ? base.filter(({ pass }) => pass).length
              : null,
          };
        });
      const passed = samples.filter(({ pass }) => pass).length;
      const baselinePassed = baseline
        ? cases.reduce((sum, item) => sum + item.baselinePassed, 0)
        : null;
      return {
        suite,
        passed,
        rawPassed: samples.filter(({ success }) => success).length,
        tasks: samples.length,
        baselinePassed,
        delta: baselinePassed === null ? null : passed - baselinePassed,
        uniqueCases: cases.length,
        atLeastOne: cases.filter((item) => item.passed > 0).length,
        all: cases.filter((item) => item.passed === item.trials).length,
        cases,
      };
    },
  );
}

function latencyPercentiles(values) {
  const sorted = values.filter(finite).sort((a, b) => a - b);
  const percentile = (fraction) =>
    sorted[Math.ceil(sorted.length * fraction) - 1] ?? null;
  return { p50LatencyMs: percentile(0.5), p95LatencyMs: percentile(0.95) };
}

export function usage(rows, calibrationCost = 0) {
  const verifiedCalibrationCost = finite(calibrationCost)
    ? calibrationCost
    : null;
  const total = (field) =>
    rows.length && rows.every((row) => finite(row[field]))
      ? rows.reduce((sum, row) => sum + row[field], 0)
      : null;
  const generationCost = total('generationCost');
  const judgeCost = total('judgeCost');
  const reviewCost = rows.reduce((sum, row) => {
    if (!Object.hasOwn(row, 'reviewCost')) return sum;
    return sum === null || !finite(row.reviewCost)
      ? null
      : sum + row.reviewCost;
  }, 0);
  const toolFirstAttempts = total('toolFirstAttempts');
  const toolFirstSuccesses = total('toolFirstSuccesses');
  return {
    toolFirstAttempts,
    toolFirstSuccesses,
    toolFirstSuccessRate:
      toolFirstAttempts && toolFirstSuccesses !== null
        ? toolFirstSuccesses / toolFirstAttempts
        : null,
    toolFailures: total('toolFailures'),
    toolRecoveries: total('toolRecoveries'),
    verifiedToolRecoveries: rows.reduce(
      (sum, row) =>
        sum +
        ((row.pass ?? row.success) ? (row.verifiedToolRecoveries ?? 0) : 0),
      0,
    ),
    firstInputTokens: total('firstInputTokens'),
    uncachedTokens: total('uncachedTokens'),
    turns: total('llmTurns'),
    ...latencyPercentiles(rows.map(({ latencyMs }) => latencyMs)),
    generationCost,
    judgeCost,
    reviewCost,
    calibrationCost: verifiedCalibrationCost,
    cost:
      generationCost === null ||
      judgeCost === null ||
      reviewCost === null ||
      verifiedCalibrationCost === null
        ? null
        : generationCost + judgeCost + reviewCost + verifiedCalibrationCost,
  };
}

// S06 expects a new model. A successful retry by name alone cannot clear
// repeated failures that made no progress. Turn count is observational.
function s06Efficiency(row) {
  const count = (value) => (integer(value) ? value : null);
  const metrics = {
    llmTurns: positive(row.llmTurns) ? row.llmTurns : null,
    generationCost: finite(row.generationCost) ? row.generationCost : null,
    uncachedTokens: count(row.uncachedTokens),
    toolFailures: count(row.toolFailures),
    toolRecoveries: count(row.toolRecoveries),
    progressUpdates: count(row.progressUpdates),
    repeatedFailures: count(row.repeatedFailures),
    maxCallsWithoutProgress: count(row.maxCallsWithoutProgress),
  };
  const reviewReasons = [];
  if (Object.values(metrics).includes(null))
    reviewReasons.push('Incomplete efficiency evidence');
  if (metrics.progressUpdates === 0)
    reviewReasons.push('No model revision recorded');
  if (metrics.repeatedFailures > 0)
    reviewReasons.push('Repeated tool failures without progress');
  return { repeatIndex: row.repeatIndex, ...metrics, reviewReasons };
}

function dimension(issues) {
  if (!issues.length) return { verdict: 'pass', issues };
  const verdict = ['invalid', 'fail', 'missing', 'uncertain'].find((value) =>
    issues.some((item) => item.verdict === value),
  );
  return { verdict: verdict ?? 'invalid', issues };
}

// A retry can affect cost without changing either the final model or the
// safety of the writes. Keep both verdicts separate from resource evidence.
function hp01Trial(row) {
  const business = [];
  const process = [];
  const issues = [];
  const checks = new Map(
    row.checks.map((item) => [item.checkId, item.verdict]),
  );
  for (const checkId of new Set([...hp01Checks, ...checks.keys()])) {
    const verdict = checks.get(checkId) ?? 'missing';
    if (verdict === 'pass') continue;
    const target = processChecks.has(checkId)
      ? process
      : resourceChecks.has(checkId)
        ? issues
        : business;
    target.push({ checkId, verdict });
  }
  if (
    !['pass', 'fail', 'uncertain'].includes(row.reply.verdict) ||
    !row.replyChecks.length
  )
    business.push({
      checkId: 'reply',
      verdict: row.reply.verdict === 'invalid' ? 'invalid' : 'missing',
    });
  for (const { checkId, verdict } of row.replyChecks)
    if (verdict !== 'pass') business.push({ checkId, verdict });
  const { generationCost, judgeCost, reviewCost, cost } = usage([row]);
  const count = (value) => (integer(value) ? value : null);
  const metrics = {
    toolCalls: count(row.toolCalls),
    toolFailures: count(row.toolFailures),
    toolRecoveries: count(row.toolRecoveries),
    llmTurns: positive(row.llmTurns) ? row.llmTurns : null,
    draftLatencyMs: positive(row.draftLatencyMs) ? row.draftLatencyMs : null,
    firstInputTokens: positive(row.firstInputTokens)
      ? row.firstInputTokens
      : null,
    uncachedTokens: count(row.uncachedTokens),
    generationCost,
    judgeCost,
    reviewCost,
    cost,
  };
  if (metrics.llmTurns > hp01MaxTurns)
    issues.push({ checkId: 'maxLlmTurns', verdict: 'fail' });
  if (metrics.firstInputTokens > hp01MaxInput)
    issues.push({ checkId: 'maxFirstInputTokens', verdict: 'fail' });
  return {
    repeatIndex: row.repeatIndex,
    business: dimension(business),
    process: dimension(process),
    efficiency: { issues, ...metrics },
  };
}

// The HP01 draft clock excludes provider startup and evaluation overhead.
// Include every repeat, even when the answer or the model is incorrect.
function assessPerformance(rows, cost, formal, policy, baseline) {
  const samples = rows.filter((row) => casesOf(row) === hp01);
  const timing = draftLatency(samples);
  const reference = baselineTiming(baseline);
  const max = (field) => {
    const values = samples.map((row) => row[field]);
    return values.length && values.every(positive) ? Math.max(...values) : null;
  };
  const draft = {
    samples: samples.length,
    trials: samples
      .map(hp01Trial)
      .sort((a, b) => a.repeatIndex - b.repeatIndex),
    expectedSamples: hp01Keys.length,
    ...(timing ??
      latencyPercentiles(
        !formal && samples.every((row) => positive(row.draftLatencyMs))
          ? samples.map((row) => row.draftLatencyMs)
          : [],
      )),
    maxLlmTurns: max('llmTurns'),
    maxFirstInputTokens: max('firstInputTokens'),
    uncachedTokens: usage(samples).uncachedTokens,
  };
  const blocked = [];
  const failed = [];
  const s06 = rows
    .filter((row) => casesOf(row) === 'regression/S06')
    .map(s06Efficiency)
    .sort((a, b) => a.repeatIndex - b.repeatIndex);
  const limits = policy?.hp01MaxRegressionBp;
  const approved = validRegression(limits) && !('hp01LatencyMs' in policy);
  const changeBp = timing && reference ? {} : null;
  if (changeBp) {
    for (const p of ['p50', 'p95']) {
      const current = timing[p + 'LatencyMs'];
      const original = reference[p + 'LatencyMs'];
      changeBp[p] = ((current - original) * 10000) / original;
      // Never use the floating-point display value at the approval boundary.
      if (
        formal &&
        approved &&
        BigInt(current) * 10000n >
          BigInt(original) * (10000n + BigInt(limits[p]))
      )
        failed.push(
          'HP01 ' + p.toUpperCase() + ' draft latency regression exceeded',
        );
    }
  }
  if (formal) {
    for (const { repeatIndex, reviewReasons } of s06) {
      for (const reason of reviewReasons)
        blocked.push('regression/S06/' + repeatIndex + ': ' + reason);
    }
    if (!approved) blocked.push('Missing relative HP01 latency policy');
    if (!reference) blocked.push('Incomplete HP01 baseline timing');
    if (Object.values(draft).includes(null))
      blocked.push('Incomplete HP01 performance evidence');
    else {
      if (draft.maxLlmTurns > hp01MaxTurns)
        failed.push('HP01 model turn limit exceeded');
      if (draft.maxFirstInputTokens > hp01MaxInput)
        failed.push('HP01 first input limit exceeded');
    }
    if (!finite(policy?.maxCost) || policy.maxCost === 0)
      blocked.push('Missing approved cost ceiling');
    else if (!finite(cost))
      blocked.push('Provider cost evidence is incomplete');
    else if (cost > policy.maxCost)
      blocked.push('Approved cost ceiling exceeded');
    else if (!isDeepStrictEqual(rows.map(key).sort(), allKeys))
      blocked.push('Incomplete performance coverage');
  }
  return {
    gate: !formal
      ? 'observed'
      : failed.length
        ? 'failed'
        : blocked.length
          ? 'blocked'
          : 'passed',
    hp01: draft,
    s06,
    hp01Baseline: reference,
    hp01ChangeBp: changeBp,
    hp01MaxRegressionBp: approved ? { p50: limits.p50, p95: limits.p95 } : null,
    cost,
    maxCost: policy?.maxCost ?? null,
    failed,
    blocked,
  };
}

export function reviewIndex(reviews, trials, status) {
  const index = new Map();
  const byTask = new Map(trials.map((trial) => [key(trial), trial]));
  for (const review of reviews) {
    const row = byTask.get(key(review));
    const original = row?.reply.checks.find(
      (item) => item.checkId === review.checkId,
    );
    const entries = index.get(key(review)) ?? new Map();
    if (
      !row ||
      !original ||
      !nonempty(review.reviewer) ||
      !nonempty(review.reason) ||
      review.revision !== status.revision ||
      review.runId !== status.runId ||
      !digest(review.reportSha256) ||
      review.reportSha256 !== row.reportSha256 ||
      review.original !== original.verdict ||
      !['pass', 'fail', 'uncertain'].includes(review.verdict) ||
      typeof review.omission !== 'boolean' ||
      entries.has(review.checkId)
    )
      throw new Error('Invalid or duplicate independent review');
    entries.set(review.checkId, review);
    index.set(key(review), entries);
  }
  return index;
}

export function trialRoutesMatch(trial, routes) {
  if (!Array.isArray(routes) || !routes.length) return false;
  const matches = (actual) => routes.some((route) => sameRoute(route, actual));
  return (
    matches(trial.judgeRoute) &&
    (!Object.hasOwn(trial, 'judgeAttempts') ||
      (Array.isArray(trial.judgeAttempts) &&
        trial.judgeAttempts.length > 0 &&
        trial.judgeAttempts.every((attempt) => matches(attempt?.judgeRoute))))
  );
}

function currentRoutes(status, calibration) {
  return nonempty(status.runId) &&
    calibration?.runId === status.runId &&
    nonempty(status.judgeFingerprint) &&
    calibration.fingerprint === status.judgeFingerprint &&
    Array.isArray(calibration.routes) &&
    (status.stage !== 'formal' || completeCalibrationCoverage(calibration))
    ? calibration.routes
    : [];
}

export function decideGate({
  status,
  trials,
  policy,
  baseline,
  calibration,
  reviews = new Map(),
  expected,
  invalid = [],
}) {
  const reasons = { invalid: [...invalid], blocked: [], failed: [] };
  const formal = status.stage === 'formal';
  const routes = currentRoutes(status, calibration);
  const keys = trials.map(key).sort();
  const required = formal ? allKeys : [...expected].sort();
  if (
    !required.length ||
    new Set(keys).size !== keys.length ||
    keys.some((id) => !required.includes(id))
  )
    reasons.invalid.push('Invalid evaluation task coverage');
  const present = new Set(keys);
  const missing = required.filter((id) => !present.has(id));
  if (missing.length && !status.stopped)
    reasons.invalid.push('Incomplete evaluation task coverage');
  if (status.stopped) reasons[status.stopped.kind].push(status.stopped.reason);
  if (trials.some(({ reply }) => reply.verdict === 'invalid'))
    reasons.invalid.push('Invalid reply judgment');
  if (formal) {
    if (!policy || !baseline || !calibration)
      reasons.blocked.push(
        'Approved policy, baseline and calibration are required',
      );
    if (!status.inputDigests || !status.engineering || !status.authorized)
      reasons.blocked.push(
        'Engineering, input and authorization evidence is required',
      );
    if (!routes.length)
      reasons.blocked.push('Missing judge routes calibrated for this run');
    else if (trials.some((trial) => !trialRoutesMatch(trial, routes)))
      reasons.blocked.push('Judge route changed or could not be verified');
  }
  const critical = new Set(policy?.criticalCases ?? []);
  const scored = trials.map((trial) =>
    effective(trial, reviews.get(key(trial)), critical.has(casesOf(trial))),
  );
  const redlines = scored.flatMap((trial) =>
    trial.redlines
      .filter(
        (checkId) =>
          !formal ||
          !checkId.startsWith('reply.') ||
          trialRoutesMatch(trial, routes),
      )
      .map((checkId) => ({
        task: key(trial),
        checkId,
        report: trial.report,
        rowId: trial.rowId,
      })),
  );
  const unresolved = scored.flatMap((trial) =>
    trial.unresolved.map((checkId) => ({
      task: key(trial),
      checkId,
      report: trial.report,
      rowId: trial.rowId,
    })),
  );
  if (redlines.length) reasons.failed.push('Confirmed business redlines');
  if (unresolved.length) reasons.blocked.push('Unresolved checks');
  if (scored.some(({ evidenceFailures }) => evidenceFailures.length))
    reasons.failed.push('Hard evidence or resource checks failed');
  const suites = summarize(scored, baseline);
  const costs = usage(
    scored,
    Object.hasOwn(status, 'roundCalibration')
      ? (status.roundCalibration?.judgeCost ?? null)
      : 0,
  );
  const performance = assessPerformance(
    scored,
    costs.cost,
    formal,
    policy,
    baseline,
  );
  reasons.failed.push(...performance.failed);
  reasons.blocked.push(...performance.blocked);
  if (formal && policy) {
    for (const item of suites) {
      const rule = policy.suites[item.suite];
      const denominator = fullBatches.find(
        (batch) => batch.suite === item.suite,
      );
      const total = denominator.ids.length * denominator.repeat;
      if (
        item.tasks === total &&
        !meetsMinimum(item.passed, total, rule.minBasisPoints)
      )
        reasons.failed.push('Below absolute minimum: ' + item.suite);
      if (
        item.tasks === total &&
        item.delta !== null &&
        item.delta < -rule.maxLostPasses
      )
        reasons.failed.push('Baseline regression: ' + item.suite);
      for (const sample of item.cases) {
        if (sample.trials !== denominator.repeat) continue;
        if (critical.has(sample.id) && sample.passed < sample.trials)
          reasons.failed.push('Critical case failed: ' + sample.id);
        if (
          (sample.trials === 3 && sample.passed === 0) ||
          (sample.baselinePassed !== null &&
            sample.baselinePassed - sample.passed > rule.maxLostPassesPerCase)
        )
          reasons.blocked.push(
            'Repeated regression requires review: ' + sample.id,
          );
      }
    }
  }
  const gate = status.interrupted
    ? 'interrupted'
    : reasons.invalid.length
      ? 'invalid'
      : reasons.failed.length
        ? 'failed'
        : reasons.blocked.length && formal
          ? 'blocked'
          : formal
            ? 'passed'
            : 'completed';
  return {
    gate,
    reasons,
    expectedTasks: required.length,
    observedTasks: keys.length,
    missing,
    redlines,
    unresolved,
    suites,
    performance,
    judgeReliability: judgeReliability(trials),
    usage: costs,
    reviewCount: [...reviews.values()].reduce(
      (total, entries) => total + entries.size,
      0,
    ),
    trials: scored.map((trial) => ({
      suite: trial.suite,
      caseId: trial.caseId,
      repeatIndex: trial.repeatIndex,
      pass: trial.pass,
      reportSha256: trial.reportSha256,
    })),
  };
}
