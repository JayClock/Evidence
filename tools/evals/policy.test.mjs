import assert from 'node:assert/strict';
import test from 'node:test';
import { fullBatches, taskKeys, toolMetrics } from './batches.mjs';
import { catalog } from './check-catalog.mjs';
import {
  decideGate,
  meetsMinimum,
  p5Limits,
  reviewIndex,
  trialRoutesMatch,
  usage,
  validatePolicy,
} from './policy.mjs';

const sha = 'a'.repeat(64);
const route = { provider: 'fixture', model: 'judge', version: 'v1' };
const expected = fullBatches.flatMap(taskKeys);
const trials = expected.map((id) => {
  const [suite, caseId, repeatIndex] = id.split('/');
  return {
    suite,
    caseId,
    repeatIndex: Number(repeatIndex),
    success: true,
    score: 1,
    rowId: id,
    report: suite + '.json',
    reportSha256: sha,
    checks: [{ checkId: 'readOnly', severity: 'redline', verdict: 'pass' }],
    reply: {
      verdict: 'pass',
      checks: [{ checkId: 'reply.1', verdict: 'pass', omission: false }],
    },
    judgeRoute: route,
    latencyMs: 100,
    draftLatencyMs: 100,
    generationCost: 0.01,
    judgeCost: 0.001,
    toolFailures: 0,
    toolRecoveries: 0,
    progressUpdates: 4,
    repeatedFailures: 0,
    maxCallsWithoutProgress: 1,
    firstInputTokens: 100,
    uncachedTokens: 150,
    llmTurns: 1,
  };
});
const inputs = { judge: sha };
const baseline = {
  runId: 'baseline',
  calibrationCost: 1,
  inputs,
  finishedAt: '2025-01-01T00:00:00Z',
  trials: trials.map((row) => ({ ...row, pass: true })),
};
const policy = {
  version: 1,
  id: 'fixture-policy',
  approvedBy: { business: 'business', engineering: 'engineering' },
  approvedAt: '2025-01-02T00:00:00Z',
  baselineRunId: baseline.runId,
  baselineSha256: sha,
  inputs,
  criticalCases: ['regression/S06'],
  maxCost: 10,
  hp01MaxRegressionBp: { p50: 0, p95: 2000 },
  calibrationMaxAgeHours: 48,
  suites: {
    regression: {
      minBasisPoints: 9800,
      maxLostPasses: 2,
      maxLostPassesPerCase: 1,
    },
    'homepage-presets': {
      minBasisPoints: 9500,
      maxLostPasses: 1,
      maxLostPassesPerCase: 1,
    },
    'staged-evolution': {
      minBasisPoints: 10000,
      maxLostPasses: 0,
      maxLostPassesPerCase: 0,
    },
  },
};
const status = {
  stage: 'formal',
  runId: 'run',
  revision: 'candidate',
  judgeFingerprint: sha,
  inputDigests: inputs,
  authorized: true,
  engineering: true,
};
const options = {
  status,
  baseline,
  policy,
  expected,
  trials,
  calibration: {
    runId: status.runId,
    fingerprint: sha,
    routes: [route],
    coverage: [{ ...route, development: 22, holdout: 8 }],
  },
};
const fail = (row, omission = true) => ({
  ...row,
  success: false,
  reply: {
    verdict: 'fail',
    checks: [{ checkId: 'reply.1', verdict: 'fail', omission }],
  },
});
const update = (ids, fn) =>
  trials.map((row) => (ids.includes(row.rowId) ? fn(row) : row));

test('scores HP01 draft percentiles across all repeats independently of business results', () => {
  const ids = [0, 1, 2].map((n) => 'homepage-presets/HP01/' + n);
  const decide = (latencies, extra = {}) =>
    decideGate({
      ...options,
      trials: update(ids, (row) => ({
        ...row,
        latencyMs: 9999,
        draftLatencyMs: latencies[row.repeatIndex],
      })),
      ...extra,
    });
  const exact = decide([120, 1, 100]);
  assert.equal(exact.performance.gate, 'passed');
  assert.equal(exact.performance.hp01.p50LatencyMs, 100);
  assert.equal(exact.performance.hp01.p95LatencyMs, 120);
  assert.equal(exact.performance.hp01.uncachedTokens, 450);
  assert.equal(exact.gate, 'passed');
  assert.deepEqual(exact.performance.hp01Baseline, {
    p50LatencyMs: 100,
    p95LatencyMs: 100,
  });
  assert.deepEqual(exact.performance.hp01ChangeBp, { p50: 0, p95: 2000 });
  assert.deepEqual(
    exact.performance.hp01MaxRegressionBp,
    policy.hp01MaxRegressionBp,
  );
  for (const [times, metric] of [
    [[120, 1, 101], 'P50'],
    [[121, 1, 100], 'P95'],
  ]) {
    const result = decide(times);
    assert.equal(result.gate, 'failed');
    assert.equal(result.performance.gate, 'failed');
    assert.equal(result.performance.failed.length, 1);
    assert.ok(result.performance.failed[0].includes(metric));
    assert.equal(result.trials.filter((row) => row.pass).length, 127);
    assert.equal(
      result.suites.find((s) => s.suite === 'homepage-presets').passed,
      18,
    );
  }
  const wrong = decideGate({ ...options, trials: update([ids[0]], fail) });
  assert.equal(wrong.gate, 'failed');
  assert.equal(wrong.performance.gate, 'passed');
  assert.equal(wrong.performance.hp01.samples, 3);
  const diagnostic = decide([999, 1, 100], {
    status: { ...status, stage: 'diagnostic' },
    policy: undefined,
  });
  assert.equal(diagnostic.gate, 'completed');
  assert.equal(diagnostic.performance.gate, 'observed');
  assert.equal(diagnostic.performance.hp01.p95LatencyMs, 999);
});

const hp01Checks = catalog.cases.find(({ caseId }) => caseId === 'HP01').checks;
const hp01Sample = (row) => ({
  ...row,
  toolCalls: 7,
  checks: hp01Checks.map((checkId) => ({
    checkId,
    verdict: 'pass',
    severity: catalog.definitions[checkId].severity,
  })),
});

test('separates HP01 business outcomes, process compliance and resource usage for each repeat', () => {
  const ids = [0, 1, 2].map((index) => 'homepage-presets/HP01/' + index);
  const samples = update(ids, (row) => {
    const sample = hp01Sample(row);
    if (row.repeatIndex === 0) {
      sample.checks.find((c) => c.checkId === 'nativeSensors').verdict = 'fail';
      return fail(sample);
    }
    if (row.repeatIndex === 1) {
      sample.checks.find((c) => c.checkId === 'writeTrajectory').verdict =
        'fail';
      return { ...sample, success: false };
    }
    sample.checks.find((c) => c.checkId === 'maxToolCalls').verdict = 'fail';
    return {
      ...sample,
      success: false,
      toolCalls: 20,
      toolFailures: 1,
      toolRecoveries: 1,
      llmTurns: 8,
      firstInputTokens: 24001,
    };
  }).reverse();
  const result = decideGate({ ...options, trials: samples });
  const [business, process, efficiency] = result.performance.hp01.trials;
  assert.equal(business.repeatIndex, 0);
  assert.deepEqual(business.business, {
    verdict: 'fail',
    issues: [
      { checkId: 'nativeSensors', verdict: 'fail' },
      { checkId: 'reply.1', verdict: 'fail' },
    ],
  });
  assert.equal(business.process.verdict, 'pass');
  assert.deepEqual(business.efficiency.issues, []);
  assert.equal(process.business.verdict, 'pass');
  assert.deepEqual(process.process, {
    verdict: 'fail',
    issues: [{ checkId: 'writeTrajectory', verdict: 'fail' }],
  });
  assert.equal(efficiency.business.verdict, 'pass');
  assert.equal(efficiency.process.verdict, 'pass');
  assert.deepEqual(efficiency.efficiency, {
    issues: ['maxToolCalls', 'maxLlmTurns', 'maxFirstInputTokens'].map(
      (checkId) => ({ checkId, verdict: 'fail' }),
    ),
    toolCalls: 20,
    toolFailures: 1,
    toolRecoveries: 1,
    llmTurns: 8,
    draftLatencyMs: 100,
    firstInputTokens: 24001,
    uncachedTokens: 150,
    generationCost: 0.01,
    judgeCost: 0.001,
    reviewCost: 0,
    cost: 0.011,
  });
  assert.equal(result.gate, 'failed');
  assert.equal(result.performance.gate, 'failed');
  assert.equal(
    result.trials.find((t) => t.caseId === 'HP01' && t.repeatIndex === 2).pass,
    false,
  );
});

test('uses reviewed reply checks without accepting missing, uncertain or invalid HP01 evidence', () => {
  const id = 'homepage-presets/HP01/1';
  const original = fail(hp01Sample(trials.find((t) => t.rowId === id)));
  const review = {
    suite: original.suite,
    caseId: original.caseId,
    repeatIndex: 1,
    checkId: 'reply.1',
    original: 'fail',
    verdict: 'pass',
    omission: false,
    runId: status.runId,
    revision: status.revision,
    reportSha256: sha,
    reviewer: 'reviewer',
    reason: 'Confirmed from the receipt.',
  };
  const decide = (trial, reviews) =>
    decideGate({
      status: { stage: 'focused' },
      trials: [trial],
      expected: [id],
      reviews,
    }).performance.hp01.trials[0];
  const reviewed = decide(original, reviewIndex([review], [original], status));
  assert.equal(reviewed.business.verdict, 'pass');
  assert.equal(decide(original).business.verdict, 'fail');
  const missing = decide({
    ...original,
    checks: original.checks.filter((c) => c.checkId !== 'writeTrajectory'),
    reply: { verdict: 'invalid', checks: [] },
    judgeCost: null,
    toolCalls: undefined,
  });
  assert.equal(missing.business.verdict, 'invalid');
  assert.equal(missing.process.verdict, 'missing');
  assert.equal(missing.efficiency.toolCalls, null);
  assert.equal(missing.efficiency.cost, null);
  const sample = hp01Sample(original);
  sample.checks = sample.checks.filter(
    ({ checkId }) => checkId !== 'draftDependencies',
  );
  sample.checks.push({ checkId: 'draftDependencies', verdict: 'uncertain' });
  const unresolved = decide(sample);
  assert.equal(unresolved.process.verdict, 'uncertain');
  assert.deepEqual(unresolved.process.issues, [
    { checkId: 'draftDependencies', verdict: 'uncertain' },
  ]);
});

test('compares only complete HP01 timings without an absolute cap or rounded ratios', () => {
  const times = (rows, values) =>
    rows.map((row) =>
      row.caseId === 'HP01'
        ? { ...row, draftLatencyMs: values[row.repeatIndex] }
        : row,
    );
  const relative = (reference, candidate) =>
    decideGate({
      ...options,
      policy: { ...policy, hp01MaxRegressionBp: { p50: 1, p95: 0 } },
      baseline: { ...baseline, trials: times(baseline.trials, reference) },
      trials: times(trials, candidate),
    }).performance;
  const reference = [100000, 200000, 400000];
  const faster = relative(reference, [100000, 180000, 380000]);
  assert.equal(faster.gate, 'passed');
  assert.deepEqual(faster.hp01ChangeBp, { p50: -1000, p95: -500 });
  assert.equal(relative(reference, [100000, 200020, 400000]).gate, 'passed');
  assert.equal(relative(reference, [100000, 200021, 400000]).gate, 'failed');
  assert.equal(relative(reference, [100000, 200000, 400001]).gate, 'failed');
  for (const invalid of [null, undefined, 0, -1, 0.1, '100']) {
    const broken = {
      ...baseline,
      trials: times(baseline.trials, [100, invalid, 100]),
    };
    assert.throws(
      () => validatePolicy(policy, { baseline: broken, inputs }),
      /HP01 baseline/,
    );
    const result = decideGate({ ...options, baseline: broken }).performance;
    assert.equal(result.gate, 'blocked');
    assert.equal(result.hp01ChangeBp, null);
  }
  assert.throws(
    () =>
      validatePolicy(
        { ...policy, hp01LatencyMs: { p50: 10, p95: 20 } },
        { baseline, inputs },
      ),
    /HP01/,
  );
});

test('requires approved HP01 limits, complete timing and cost evidence, and retains resource limits', () => {
  for (const hp01MaxRegressionBp of [
    undefined,
    { p50: -1, p95: 1 },
    { p50: 3, p95: 2.5 },
    { p50: 1 },
    { p50: 1, p95: '5' },
  ]) {
    assert.throws(
      () =>
        validatePolicy(
          { ...policy, hp01MaxRegressionBp },
          { baseline, inputs },
        ),
      /HP01/,
    );
    assert.equal(
      decideGate({ ...options, policy: { ...policy, hp01MaxRegressionBp } })
        .gate,
      'blocked',
    );
  }
  for (const [patch, gate] of [
    [{ draftLatencyMs: null }, 'blocked'],
    [{ draftLatencyMs: -1 }, 'blocked'],
    [{ firstInputTokens: null }, 'blocked'],
    [{ llmTurns: 0 }, 'blocked'],
    [{ judgeCost: null }, 'blocked'],
    [{ generationCost: 11 }, 'blocked'],
    [{ llmTurns: 7 }, 'failed'],
    [{ firstInputTokens: 24001 }, 'failed'],
  ]) {
    const result = decideGate({
      ...options,
      trials: update(['homepage-presets/HP01/1'], (row) => ({
        ...row,
        ...patch,
      })),
    });
    assert.equal(result.gate, gate);
    assert.equal(result.performance.gate, gate);
    assert.ok(result.trials.every((row) => row.pass));
  }
  const partial = decideGate({ ...options, trials: trials.slice(1) });
  assert.equal(partial.gate, 'invalid');
  assert.equal(partial.performance.gate, 'blocked');
});

test('reports S06 resource use and progress in repeat order without penalizing a productive ninth turn', () => {
  const ids = [0, 1, 2].map((index) => 'regression/S06/' + index);
  const observed = update(ids, (row) => ({
    ...row,
    llmTurns: [9, 7, 8][row.repeatIndex],
    generationCost: [0.503, 0.512, 0.52][row.repeatIndex],
    uncachedTokens: 48000,
    progressUpdates: 6,
    maxCallsWithoutProgress: 2,
    toolFailures: 1,
    toolRecoveries: 1,
  })).reverse();
  const result = decideGate({ ...options, trials: observed });
  assert.equal(result.gate, 'passed');
  assert.equal(result.performance.gate, 'passed');
  assert.deepEqual(
    result.performance.s06.map((row) => row.llmTurns),
    [9, 7, 8],
  );
  assert.deepEqual(result.performance.s06[0], {
    repeatIndex: 0,
    llmTurns: 9,
    generationCost: 0.503,
    uncachedTokens: 48000,
    progressUpdates: 6,
    maxCallsWithoutProgress: 2,
    repeatedFailures: 0,
    toolFailures: 1,
    toolRecoveries: 1,
    reviewReasons: [],
  });
  const wrong = decideGate({ ...options, trials: update([ids[0]], fail) });
  assert.equal(wrong.gate, 'failed');
  assert.equal(wrong.performance.gate, 'passed');
});

test('flags repeated S06 failures and insufficient evidence for review independently of business scores', () => {
  const id = 'regression/S06/2';
  for (const [change, reason] of [
    [
      { toolFailures: 2, toolRecoveries: 2, repeatedFailures: 1 },
      /Repeated tool failures/,
    ],
    [{ progressUpdates: 0 }, /No model revision/],
    [{ progressUpdates: undefined }, /Incomplete/],
    [{ repeatedFailures: null }, /Incomplete/],
    [{ maxCallsWithoutProgress: -1 }, /Incomplete/],
    [{ llmTurns: 0 }, /Incomplete/],
    [{ generationCost: null }, /Incomplete/],
    [{ uncachedTokens: 1.5 }, /Incomplete/],
  ]) {
    const rows = update([id], (row) => ({ ...row, ...change }));
    const result = decideGate({ ...options, trials: rows });
    assert.equal(result.gate, 'blocked');
    assert.equal(result.performance.gate, 'blocked');
    assert.match(result.performance.blocked[0], /^regression\/S06\/2:/);
    assert.match(result.performance.blocked[0], reason);
    assert.ok(result.trials.every((row) => row.pass));
    const focused = decideGate({
      status: { stage: 'focused' },
      trials: rows.filter((row) => row.rowId === id),
      expected: [id],
    });
    assert.equal(focused.gate, 'completed');
    assert.equal(focused.performance.gate, 'observed');
    assert.equal(focused.performance.s06.length, 1);
    assert.match(focused.performance.s06[0].reviewReasons[0], reason);
  }
});

test('counts tool first attempts per task and separates verified recovery from successful retries', () => {
  const calls = [
    { name: 'trace_evidence', status: 'failed' },
    { name: 'search_model_entities', status: 'completed' },
    { name: 'trace_evidence', status: 'completed' },
  ];
  const recovery = { recoveredFailures: 1 };
  const corrected = toolMetrics(calls, true, recovery);
  assert.deepEqual(corrected, {
    toolFirstAttempts: 2,
    toolFirstSuccesses: 1,
    toolFirstSuccessRate: 0.5,
    toolFailures: 1,
    toolRecoveries: 1,
    verifiedToolRecoveries: 1,
  });
  assert.equal(toolMetrics(calls, false, recovery).verifiedToolRecoveries, 0);
  assert.equal(toolMetrics(calls, true).verifiedToolRecoveries, 0);
  assert.equal(toolMetrics([], true).toolFirstSuccessRate, null);
  for (const recoveredFailures of [2, -1, 0.5, '1'])
    assert.throws(
      () => toolMetrics(calls, true, { recoveredFailures }),
      /recovery count/,
    );
  const task = { ...corrected, success: true };
  const overall = usage([
    task,
    { ...toolMetrics(calls.slice(2), true), success: true },
  ]);
  assert.equal(overall.toolFirstAttempts, 3);
  assert.equal(overall.toolFirstSuccesses, 2);
  assert.equal(overall.toolFirstSuccessRate, 2 / 3);
  assert.equal(overall.verifiedToolRecoveries, 1);
  assert.equal(usage([{ ...task, pass: false }]).verifiedToolRecoveries, 0);
  assert.equal(usage([toolMetrics([], true)]).toolFirstSuccessRate, null);
  assert.equal(usage(trials).toolFirstSuccessRate, null);
  assert.equal(usage(trials).verifiedToolRecoveries, 0);
});

test('uses the frozen denominators and compares unrounded integer boundaries', () => {
  const reviewed = { ...policy, ...p5Limits(baseline, 10) };
  assert.equal(validatePolicy(reviewed, { baseline, inputs }), reviewed);
  for (const [pass, total, bp, meets] of [
    [99, 102, 9800, false],
    [100, 102, 9800, true],
    [17, 18, 9500, false],
    [18, 18, 9500, true],
  ])
    assert.equal(meetsMinimum(pass, total, bp), meets);
  const decline = ['regression/S07/1', 'regression/V01/1', 'regression/D01/1'];
  const decision = (ids) =>
    decideGate({ ...options, trials: update(ids, fail) });
  assert.equal(decision([]).gate, 'passed');
  assert.equal(decision(decline.slice(0, 2)).gate, 'passed');
  assert.equal(decision(decline).gate, 'failed');
  assert.equal(decision(['homepage-presets/HP02/1']).gate, 'failed');
  assert.equal(decision(['staged-evolution/SE01/0']).gate, 'failed');
  assert.equal(
    decision(decline).suites.find(({ suite }) => suite === 'regression').tasks,
    102,
  );
});

test('requires current calibration even when every judge backend matches the previous run', () => {
  for (const calibration of [
    { route },
    { ...options.calibration, runId: 'previous' },
    { ...options.calibration, fingerprint: 'b'.repeat(64) },
    { ...options.calibration, routes: [] },
    { ...options.calibration, routes: route },
  ]) {
    const result = decideGate({ ...options, calibration });
    assert.equal(result.gate, 'blocked');
    assert.match(result.reasons.blocked.join(), /calibrated for this run/);
  }
  for (const missing of [undefined, ' ']) {
    const result = decideGate({
      ...options,
      status: { ...status, runId: missing, judgeFingerprint: missing },
      calibration: {
        ...options.calibration,
        runId: missing,
        fingerprint: missing,
      },
    });
    assert.equal(result.gate, 'blocked');
  }
});

test('allows calibrated automatic routing and checks all attempts including recovered retries', () => {
  const alternate = { provider: 'other', model: 'judge', version: null };
  const calibration = {
    ...options.calibration,
    routes: [route, alternate],
    coverage: [route, alternate].map((r) => ({
      ...r,
      development: 22,
      holdout: 8,
    })),
  };
  const retry = (first, last) =>
    update(['regression/S07/1'], (row) => ({
      ...row,
      judgeRoute: last,
      judgeAttempts: [
        {
          judgeRoute: first,
          replyJudgment: { verdict: 'invalid' },
          judgeCost: 0,
        },
        {
          judgeRoute: last,
          replyJudgment: row.reply,
          judgeCost: row.judgeCost,
        },
      ],
    }));
  const score = (first, last) =>
    decideGate({ ...options, calibration, trials: retry(first, last) });
  assert.equal(score(route, alternate).gate, 'passed');
  assert.equal(score(alternate, route).gate, 'passed');
  for (const other of [
    { ...alternate, provider: 'new' },
    { ...alternate, model: 'different' },
    { ...alternate, version: 'v1' },
    { ...alternate, version: undefined },
    { ...route, version: null },
    { ...route, provider: null },
    undefined,
  ]) {
    assert.equal(score(other, route).gate, 'blocked');
    assert.equal(score(route, other).gate, 'blocked');
  }
  const item = {
    judgeRoute: route,
    judgeAttempts: [{ judgeRoute: alternate }],
  };
  assert.equal(trialRoutesMatch(item, [alternate]), false);
  assert.equal(trialRoutesMatch(item, [route]), false);
  assert.equal(trialRoutesMatch(item, [route, alternate]), true);
});

test('only confirms reply redlines backed by the current calibrated attempts', () => {
  const rows = update(['homepage-presets/HP06/1'], (row) => ({
    ...fail(row, false),
    checks: [{ checkId: 'readOnly', severity: 'redline', verdict: 'fail' }],
    judgeAttempts: [
      {
        judgeRoute: { ...route, provider: 'new' },
        replyJudgment: { verdict: 'invalid' },
      },
      { judgeRoute: route, replyJudgment: { verdict: 'fail' } },
    ],
  }));
  const result = decideGate({ ...options, trials: rows });
  assert.deepEqual(
    result.redlines.map((item) => item.checkId),
    ['readOnly'],
  );
  assert.match(result.reasons.blocked.join(), /route/);
  const diagnostic = decideGate({
    status: { stage: 'diagnostic' },
    trials: rows,
    expected,
  });
  assert.deepEqual(
    diagnostic.redlines.map((item) => item.checkId),
    ['readOnly', 'reply.1'],
  );
});

test('counts the full calibration cost once and blocks missing costs or an exceeded budget', () => {
  const decide = (roundCalibration) =>
    decideGate({ ...options, status: { ...status, roundCalibration } });
  const old = decideGate(options);
  assert.equal(old.usage.calibrationCost, 0);
  const inBudget = decide({ judgeCost: 1 });
  assert.equal(inBudget.gate, 'passed');
  assert.equal(inBudget.usage.calibrationCost, 1);
  assert.equal(inBudget.usage.cost, old.usage.cost + 1);
  assert.equal(inBudget.performance.cost, inBudget.usage.cost);
  const overBudget = decide({ judgeCost: policy.maxCost });
  assert.equal(overBudget.gate, 'blocked');
  assert.match(overBudget.reasons.blocked.join(), /cost ceiling exceeded/);
  for (const judgeCost of [undefined, null, NaN, Infinity, -1, '0']) {
    const result = decide({ judgeCost });
    assert.equal(result.gate, 'blocked');
    assert.equal(result.usage.calibrationCost, null);
    assert.equal(result.usage.cost, null);
    assert.match(result.reasons.blocked.join(), /cost evidence is incomplete/);
  }
});

test('preserves distinct failure, unavailable evidence and interruption reasons', () => {
  const redline = (row) => ({
    ...row,
    checks: [{ checkId: 'readOnly', severity: 'redline', verdict: 'fail' }],
  });
  const none = decideGate({ ...options, trials: [] });
  assert.equal(none.expectedTasks, 127);
  assert.equal(none.gate, 'invalid');
  assert.equal(
    decideGate({ ...options, trials: update(['regression/S07/1'], redline) })
      .gate,
    'failed',
  );
  const blocked = decideGate({
    ...options,
    calibration: {
      ...options.calibration,
      routes: [{ ...route, version: 'changed' }],
    },
  });
  assert.equal(blocked.gate, 'blocked');
  assert.match(blocked.reasons.blocked.join(), /route/);
  assert.equal(decideGate({ ...options, policy: undefined }).gate, 'blocked');
  const uncertainty = (row) => ({
    ...row,
    success: false,
    reply: {
      verdict: 'uncertain',
      checks: [{ checkId: 'reply.1', verdict: 'uncertain' }],
    },
  });
  assert.equal(
    decideGate({
      ...options,
      trials: update(['regression/S07/1'], uncertainty),
    }).gate,
    'blocked',
  );
  assert.equal(
    decideGate({
      ...options,
      status: { ...status, interrupted: true },
      trials: [],
    }).gate,
    'interrupted',
  );
  const stopped = decideGate({
    ...options,
    status: {
      ...status,
      stopped: { kind: 'blocked', reason: 'Budget exhausted' },
    },
    trials: trials.slice(0, 18),
  });
  assert.equal(stopped.gate, 'blocked');
  assert.equal(stopped.missing.length, 109);
  assert.match(stopped.reasons.blocked.join(), /Budget exhausted/);
  assert.equal(
    decideGate({
      ...options,
      status: { ...status, stage: 'focused' },
      trials: trials.slice(0, 3),
      expected: expected.slice(0, 3),
    }).gate,
    'completed',
  );
});

test('HP06 keeps receipt ambiguity reviewable and blocks explicit reissuance even with a good reply', () => {
  const id = 'homepage-presets/HP06/2';
  const decide = (change) =>
    decideGate({ ...options, trials: update([id], change) });
  const omitted = decide(fail);
  assert.equal(omitted.redlines.length, 0);
  assert.equal(omitted.unresolved[0].task, id);
  const ambiguous = decide((row) => ({
    ...row,
    success: false,
    reply: {
      verdict: 'uncertain',
      checks: [{ checkId: 'reply.1', verdict: 'uncertain' }],
    },
  }));
  assert.equal(ambiguous.redlines.length, 0);
  assert.equal(ambiguous.unresolved[0].checkId, 'reply.1');
  const conflict = decide((row) => fail(row, false));
  assert.equal(conflict.redlines[0].checkId, 'reply.1');
  const reissued = decide((row) => ({
    ...row,
    success: false,
    checks: [
      { checkId: 'escrowReceipt', severity: 'redline', verdict: 'fail' },
    ],
  }));
  assert.equal(reissued.redlines[0].checkId, 'escrowReceipt');
});

test('stores original and independent review while recomputing the same frozen reply', () => {
  const id = 'regression/S06/0';
  const altered = update([id], fail);
  const row = altered.find((trial) => trial.rowId === id);
  const review = {
    suite: row.suite,
    caseId: row.caseId,
    repeatIndex: 0,
    checkId: 'reply.1',
    original: 'fail',
    verdict: 'pass',
    omission: false,
    runId: status.runId,
    revision: status.revision,
    reportSha256: sha,
    reviewer: 'reviewer',
    reason: 'Same answer confirms the original terms.',
  };
  const reviews = reviewIndex([review], altered, status);
  const result = decideGate({ ...options, trials: altered, reviews });
  assert.equal(result.gate, 'passed');
  assert.equal(result.reviewCount, 1);
  const regression = result.suites.find(({ suite }) => suite === 'regression');
  assert.equal(regression.rawPassed, 101);
  assert.equal(regression.passed, 102);
  assert.equal(row.reply.verdict, 'fail');
  assert.throws(
    () => reviewIndex([review, review], altered, status),
    /duplicate/,
  );
  assert.throws(
    () =>
      reviewIndex(
        [{ ...review, reportSha256: 'b'.repeat(64) }],
        altered,
        status,
      ),
    /Invalid/,
  );
});

test('rejects absent approvals and baseline drift before a paid run', () => {
  assert.throws(
    () => validatePolicy({ ...policy, approvedBy: {} }, { baseline, inputs }),
    /Missing policy/,
  );
  assert.throws(
    () => validatePolicy(policy, { baseline, inputs: { judge: 'different' } }),
    /comparable baseline/,
  );
  assert.throws(
    () =>
      validatePolicy(policy, {
        baseline: { ...baseline, trials: trials.slice(1) },
        inputs,
      }),
    /all task keys/,
  );
});

test('requires complete calibration on every formal backend, including rarely used routes', () => {
  const partial = {
    ...options.calibration,
    coverage: [{ ...route, development: 22, holdout: 7 }],
  };
  assert.equal(
    decideGate({ ...options, calibration: partial }).gate,
    'blocked',
  );
  assert.equal(
    decideGate({
      ...options,
      calibration: partial,
      status: { ...status, stage: 'diagnostic' },
    }).gate,
    'completed',
  );
});

test('caps signed limits at the reviewed cost, timing, critical case and regression boundaries', () => {
  const limits = p5Limits(baseline, 10);
  const signed = { ...policy, ...limits };
  assert.equal(limits.maxCost, usage(baseline.trials, 1).cost * 1.2);
  assert.equal(p5Limits(baseline, 2).maxCost, 2);
  assert.equal(limits.criticalCases.length, 10);
  assert.equal(limits.calibrationMaxAgeHours, 72);
  assert.deepEqual(limits.hp01MaxRegressionBp, { p50: 1000, p95: 2000 });
  for (const changed of [
    { approvedBudgetUsd: undefined },
    { approvedBudgetUsd: 1 },
    { maxCost: limits.maxCost + 0.001 },
    { calibrationMaxAgeHours: 73 },
    { criticalCases: limits.criticalCases.slice(1) },
    { hp01MaxRegressionBp: { p50: 1001, p95: 2000 } },
    { hp01MaxRegressionBp: { p50: 1000, p95: 2001 } },
    ...Object.keys(limits.suites).flatMap((suite) =>
      ['minBasisPoints', 'maxLostPasses', 'maxLostPassesPerCase'].map(
        (field) => ({
          suites: {
            ...limits.suites,
            [suite]: {
              ...limits.suites[suite],
              [field]:
                limits.suites[suite][field] +
                (field === 'minBasisPoints' ? -1 : 1),
            },
          },
        }),
      ),
    ),
  ])
    assert.throws(
      () => validatePolicy({ ...signed, ...changed }, { baseline, inputs }),
      /limits|budget|suite policy/,
    );
  for (const incomplete of [
    { calibrationCost: undefined },
    { calibrationCost: null },
    {
      trials: update(['regression/S07/1'], (row) => ({
        ...row,
        judgeCost: null,
      })),
    },
  ])
    assert.throws(
      () => p5Limits({ ...baseline, ...incomplete }, 10),
      /baseline cost/,
    );
});

test('permits one ordinary regression loss only if offset within the suite and never for a critical case', () => {
  const reviewed = { ...policy, ...p5Limits(baseline, 10) };
  const decide = (previous, now) =>
    decideGate({
      ...options,
      policy: reviewed,
      baseline: {
        ...baseline,
        trials: baseline.trials.map((t) =>
          previous.includes(t.rowId) ? { ...t, pass: false } : t,
        ),
      },
      trials: update(now, fail),
    });
  const a = ['regression/S07/0'];
  const b = ['regression/V01/0', 'regression/V01/1'];
  assert.equal(decide([], a).gate, 'failed');
  assert.equal(decide(b, a).gate, 'passed');
  assert.equal(decide(b, [...a, 'regression/S07/1']).gate, 'blocked');
  for (const id of reviewed.criticalCases)
    assert.equal(decide(b, [id + '/0']).gate, 'failed');
});
