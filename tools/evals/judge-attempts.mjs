import { isDeepStrictEqual } from 'node:util';

const record = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value) => typeof value === 'string' && value.trim().length > 0;
const cost = (value) => Number.isFinite(value) && value >= 0;
const valid = (verdict) => ['pass', 'fail', 'uncertain'].includes(verdict);

function legacyAttempt({ metadata, tokensUsed }) {
  const reply = metadata.replyJudgment;
  return {
    attempt: 1,
    inputSha256: null,
    requestedModel: metadata.requestedModel ?? null,
    judgeRoute: metadata.judgeRoute ?? {
      provider: null,
      model: null,
      version: null,
    },
    judgeCost: metadata.judgeCost ?? null,
    cachedResponse: metadata.cachedResponse ?? false,
    tokensUsed: tokensUsed ?? null,
    replyJudgment: reply,
    errorKind: reply?.verdict === 'invalid' ? 'legacy-invalid' : null,
  };
}

function validateReceipt(entry) {
  const {
    judgeRoute,
    judgeCost,
    cachedResponse,
    tokensUsed,
    replyJudgment,
    errorKind,
  } = entry;
  if (
    !record(judgeRoute) ||
    ['provider', 'model', 'version'].some(
      (key) => judgeRoute[key] !== null && !text(judgeRoute[key]),
    ) ||
    (judgeCost !== null && !cost(judgeCost)) ||
    typeof cachedResponse !== 'boolean' ||
    (tokensUsed !== null &&
      (!record(tokensUsed) ||
        ['prompt', 'completion', 'total', 'cached', 'numRequests'].some(
          (key) =>
            tokensUsed[key] !== undefined &&
            (!Number.isSafeInteger(tokensUsed[key]) || tokensUsed[key] < 0),
        ))) ||
    !Array.isArray(replyJudgment?.checks)
  )
    throw new Error('Invalid judge receipt');
  const receipt = entry.judgeReceipt;
  if (
    receipt !== undefined &&
    (!record(receipt) ||
      receipt.source !== 'magpie-usage' ||
      typeof receipt.responseSha256 !== 'string' ||
      !/^[a-f0-9]{64}$/.test(receipt.responseSha256) ||
      cachedResponse ||
      !cost(judgeCost) ||
      receipt.costUsd !== judgeCost ||
      !text(receipt.provider) ||
      receipt.provider !== judgeRoute.provider ||
      !text(receipt.model) ||
      receipt.model !== judgeRoute.model ||
      tokensUsed?.numRequests !== 1 ||
      ['prompt', 'completion', 'readTokens', 'writeTokens'].some(
        (key) => !Number.isSafeInteger(receipt[key]) || receipt[key] < 0,
      ) ||
      receipt.prompt !== tokensUsed.prompt ||
      receipt.completion !== tokensUsed.completion ||
      receipt.prompt + receipt.completion !== tokensUsed.total ||
      receipt.readTokens + receipt.writeTokens > receipt.prompt ||
      receipt.readTokens !==
        (tokensUsed.completionDetails?.cacheReadInputTokens ?? 0) ||
      receipt.writeTokens !==
        (tokensUsed.completionDetails?.cacheCreationInputTokens ?? 0))
  )
    throw new Error('Invalid Magpie billing receipt');
  if (replyJudgment.verdict === 'invalid') {
    if (
      replyJudgment.checks.length ||
      !text(errorKind) ||
      !/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(errorKind)
    )
      throw new Error('Invalid judge error evidence');
  } else if (
    !valid(replyJudgment.verdict) ||
    !replyJudgment.checks.length ||
    cachedResponse ||
    errorKind !== null
  ) {
    throw new Error('Invalid or cached judge verdict');
  }
}

/** Validate attempt order before using the final verdict or billing summary. */
export function judgeAttempts(
  grade,
  { grader, echo, inputSha256, maxAttempts },
) {
  const metadata = grade?.metadata;
  if (!metadata?.replyJudgment) throw new Error('Missing reply judgment');
  if (!Object.hasOwn(metadata, 'judgeAttempts')) {
    const attempt = legacyAttempt(grade);
    validateReceipt(attempt);
    if (
      attempt.requestedModel !== grader &&
      !(attempt.requestedModel === null && attempt.errorKind)
    )
      throw new Error('Unexpected legacy judge model');
    return [attempt];
  }
  const attempts = metadata.judgeAttempts;
  const limit = maxAttempts ?? (echo ? 1 : 3);
  if (![1, 2, 3].includes(limit) || (echo && limit !== 1))
    throw new Error('Invalid judge attempt limit');
  if (!Array.isArray(attempts) || !attempts.length || attempts.length > limit)
    throw new Error('Invalid judge attempt count');
  const digest = inputSha256 ?? attempts[0]?.inputSha256;
  if (typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest))
    throw new Error('Invalid judge input digest');
  let total = 0;
  for (const [index, attempt] of attempts.entries()) {
    if (
      attempt?.attempt !== index + 1 ||
      attempt.inputSha256 !== digest ||
      attempt.requestedModel !== grader ||
      !text(grader)
    )
      throw new Error(
        'Judge retry changed the input, model or attempt sequence',
      );
    validateReceipt(attempt);
    const shouldRetry =
      attempt.replyJudgment.verdict === 'invalid' && attempt.attempt < limit;
    const hasNext = attempt.attempt < attempts.length;
    if (shouldRetry !== hasNext)
      throw new Error('Unexpected judge retry or premature stop');
    if (total !== null)
      total = attempt.judgeCost === null ? null : total + attempt.judgeCost;
  }
  const last = attempts.at(-1);
  if (
    metadata.requestedModel !== grader ||
    metadata.judgeCost !== total ||
    (total !== null && !cost(total)) ||
    metadata.cachedResponse !== last.cachedResponse ||
    !isDeepStrictEqual(metadata.judgeRoute, last.judgeRoute) ||
    !isDeepStrictEqual(metadata.replyJudgment, last.replyJudgment)
  )
    throw new Error('Judge summary disagrees with attempts');
  return attempts;
}

/** Count technical validity even when a valid verdict fails the business check.
 * Blind reviews never change the original judge's reliability. */
export function judgeReliability(trials, receipts = new Set()) {
  let requests = 0;
  let firstValid = 0;
  let retried = 0;
  let recovered = 0;
  let finalInvalid = 0;
  let knownCost = 0;
  let missingCosts = 0;
  const errors = new Map();
  for (const trial of trials) {
    const { reply, judgeCost } = trial;
    const attempts = Object.hasOwn(trial, 'judgeAttempts')
      ? trial.judgeAttempts
      : [legacyAttempt({ metadata: { replyJudgment: reply, judgeCost } })];
    if (
      !Array.isArray(attempts) ||
      !attempts.length ||
      attempts.some(
        ({ replyJudgment }) =>
          !valid(replyJudgment?.verdict) &&
          replyJudgment?.verdict !== 'invalid',
      )
    )
      throw new Error('Missing judge attempts');
    requests += attempts.length;
    if (valid(attempts[0].replyJudgment.verdict)) firstValid++;
    if (attempts.length > 1) retried++;
    if (!valid(attempts.at(-1).replyJudgment.verdict)) finalInvalid++;
    else if (attempts.length > 1) recovered++;
    for (const { judgeCost, errorKind, judgeReceipt } of attempts) {
      if (judgeReceipt) {
        const id = judgeReceipt.responseSha256;
        if (receipts.has(id)) throw new Error('Reused Magpie billing receipt');
        receipts.add(id);
      }
      if (cost(judgeCost)) knownCost += judgeCost;
      else missingCosts++;
      if (errorKind) errors.set(errorKind, (errors.get(errorKind) ?? 0) + 1);
    }
  }
  return {
    trials: trials.length,
    requests,
    firstValid,
    firstValidRate: trials.length ? firstValid / trials.length : null,
    retried,
    recovered,
    recoveryRate: retried ? recovered / retried : null,
    finalInvalid,
    finalInvalidRate: trials.length ? finalInvalid / trials.length : null,
    judgeCost: requests && !missingCosts ? knownCost : null,
    knownCost,
    missingCosts,
    errors: Object.fromEntries(errors),
  };
}
