import assert from 'node:assert/strict';
import test from 'node:test';
import { judgeAttempts, judgeReliability } from './judge-attempts.mjs';

const grader = 'fixture';
const route = { provider: 'fixture', model: 'judge', version: '1' };
const digest = 'a'.repeat(64);

function grade(...verdicts) {
  const attempts = verdicts.map((verdict, i) => ({
    attempt: i + 1,
    inputSha256: digest,
    requestedModel: grader,
    judgeRoute: { ...route },
    judgeCost: 0.125,
    cachedResponse: false,
    tokensUsed: { total: 10 },
    replyJudgment: {
      verdict,
      checks: verdict === 'invalid' ? [] : [{ checkId: 'reply.1', verdict }],
    },
    errorKind: verdict === 'invalid' ? 'invalid-output' : null,
  }));
  const last = attempts.at(-1);
  return {
    metadata: {
      replyJudgment: structuredClone(last.replyJudgment),
      judgeRoute: { ...route },
      judgeCost: 0.125 * attempts.length,
      requestedModel: grader,
      cachedResponse: false,
      judgeAttempts: attempts,
    },
    tokensUsed: { total: 10 * attempts.length },
  };
}

const trial = (...verdicts) => ({
  judgeAttempts: judgeAttempts(grade(...verdicts), { grader }),
});

test('counts technical validity across distinct trials and requests, including failed and uncertain verdicts', () => {
  const summary = judgeReliability([
    trial('fail'),
    trial('uncertain'),
    trial('invalid', 'pass'),
    trial('invalid', 'invalid', 'fail'),
    { ...trial('invalid', 'invalid', 'invalid'), reply: { verdict: 'pass' } },
  ]);
  assert.deepEqual(summary, {
    trials: 5,
    requests: 10,
    firstValid: 2,
    firstValidRate: 2 / 5,
    retried: 3,
    recovered: 2,
    recoveryRate: 2 / 3,
    finalInvalid: 1,
    finalInvalidRate: 1 / 5,
    judgeCost: 1.25,
    knownCost: 1.25,
    missingCosts: 0,
    errors: { 'invalid-output': 6 },
  });
  assert.equal(judgeReliability([]).firstValidRate, null);
  assert.equal(judgeReliability([]).judgeCost, null);
  assert.equal(judgeReliability([trial('fail')]).recoveryRate, null);
});

test('unknown attempt cost prevents a complete total while preserving partial charges and route changes', () => {
  const item = grade('invalid', 'invalid', 'uncertain');
  const [first, second] = item.metadata.judgeAttempts;
  first.judgeCost = null;
  first.tokensUsed = null;
  first.errorKind = 'timeout';
  first.judgeRoute = { provider: null, model: null, version: null };
  second.judgeCost = 0;
  second.cachedResponse = true;
  second.errorKind = 'cached';
  item.metadata.judgeCost = null;
  item.tokensUsed.total = 20;
  const attempts = judgeAttempts(item, { grader });
  assert.equal(attempts[0].judgeRoute.version, null);
  const summary = judgeReliability([{ judgeAttempts: attempts }]);
  assert.equal(summary.knownCost, 0.125);
  assert.equal(summary.judgeCost, null);
  assert.equal(summary.missingCosts, 1);
  assert.deepEqual(summary.errors, { timeout: 1, cached: 1 });
});

test('legacy rows count once and retain unavailable evidence', () => {
  const item = grade('pass');
  delete item.metadata.judgeAttempts;
  delete item.metadata.cachedResponse;
  const [attempt] = judgeAttempts(item, { grader });
  assert.equal(attempt.attempt, 1);
  assert.equal(attempt.inputSha256, null);
  assert.equal(attempt.judgeCost, 0.125);
  const legacy = {
    metadata: { replyJudgment: { verdict: 'invalid', checks: [] } },
  };
  const attempts = judgeAttempts(legacy, { grader });
  assert.equal(attempts[0].requestedModel, null);
  const summary = judgeReliability([{ judgeAttempts: attempts }]);
  assert.equal(summary.finalInvalid, 1);
  assert.equal(summary.judgeCost, null);
  assert.deepEqual(summary.errors, { 'legacy-invalid': 1 });
  const rows = [
    { reply: { verdict: 'pass' }, judgeCost: 0.1 },
    { reply: { verdict: 'invalid' } },
  ];
  const previous = judgeReliability(rows);
  assert.equal(previous.requests, 2);
  assert.equal(previous.finalInvalid, 1);
  assert.equal(previous.knownCost, 0.1);
  assert.equal(previous.judgeCost, null);
  assert.throws(() => judgeReliability([{ ...rows[0], judgeAttempts: [] }]));
});

test('limits calibration to one request and rejects premature or unnecessary retries', () => {
  assert.equal(
    judgeAttempts(grade('invalid'), { grader, echo: true }).length,
    1,
  );
  assert.throws(() =>
    judgeAttempts(grade('invalid', 'pass'), { grader, echo: true }),
  );
  for (const verdict of ['pass', 'fail', 'uncertain']) {
    assert.throws(() => judgeAttempts(grade(verdict, 'pass'), { grader }));
    assert.throws(() =>
      judgeAttempts(grade('invalid', verdict, 'pass'), { grader }),
    );
  }
  assert.throws(() => judgeAttempts(grade('invalid'), { grader }));
  assert.throws(() => judgeAttempts(grade('invalid', 'invalid'), { grader }));
  assert.throws(() =>
    judgeAttempts(grade('invalid', 'invalid', 'invalid', 'fail'), { grader }),
  );
});

test('rejects inconsistent frozen evidence and invalid accounting', () => {
  for (const change of [
    (m) => (m.judgeAttempts = []),
    (m) => (m.judgeAttempts = null),
    (m) => (m.judgeCost = 0.125),
    (m) => (m.judgeAttempts[0].judgeCost = null),
    (m) => (m.judgeAttempts[0].judgeCost = -1),
    (m) => (m.judgeAttempts[0].tokensUsed.total = -1),
    (m) => (m.judgeAttempts[0].judgeRoute.version = 1),
    (m) => (m.judgeAttempts[0].requestedModel = 'other'),
    (m) => (m.judgeAttempts[0].attempt = 2),
    (m) => (m.judgeAttempts[0].inputSha256 = 'b'.repeat(64)),
    (m) => (m.judgeAttempts[0].errorKind = null),
    (m) => m.judgeAttempts[0].replyJudgment.checks.push({}),
    (m) => (m.judgeAttempts[1].cachedResponse = true),
    (m) => (m.judgeRoute.version = 'changed'),
    (m) => (m.replyJudgment.verdict = 'fail'),
  ]) {
    const item = grade('invalid', 'pass');
    change(item.metadata);
    assert.throws(
      () => judgeAttempts(item, { grader }),
      Error,
      change.toString(),
    );
  }
  assert.throws(() =>
    judgeAttempts(grade('pass'), { grader, inputSha256: 'b'.repeat(64) }),
  );
});

test('binds Magpie billing to the route, charge and tokens and rejects reuse across suites', () => {
  const item = grade('pass');
  const attempt = item.metadata.judgeAttempts[0];
  attempt.tokensUsed = {
    numRequests: 1,
    prompt: 7,
    completion: 3,
    total: 10,
    completionDetails: { cacheReadInputTokens: 2 },
  };
  attempt.judgeReceipt = {
    source: 'magpie-usage',
    responseSha256: digest,
    provider: 'fixture',
    model: 'judge',
    prompt: 7,
    completion: 3,
    readTokens: 2,
    writeTokens: 0,
    costUsd: 0.125,
  };
  const rows = [{ judgeAttempts: judgeAttempts(item, { grader }) }];
  const receipts = new Set();
  assert.equal(judgeReliability(rows, receipts).judgeCost, 0.125);
  assert.throws(() => judgeReliability(rows, receipts), /Reused/);
  for (const change of [
    { costUsd: 0 },
    { model: 'other' },
    { provider: 'other' },
    { prompt: 8 },
    { completion: 4 },
    { readTokens: 1 },
    { writeTokens: 1 },
    { responseSha256: 'wrong' },
    { source: 'estimate' },
  ]) {
    const copy = structuredClone(item);
    Object.assign(copy.metadata.judgeAttempts[0].judgeReceipt, change);
    assert.throws(() => judgeAttempts(copy, { grader }), /billing receipt/);
  }
});
