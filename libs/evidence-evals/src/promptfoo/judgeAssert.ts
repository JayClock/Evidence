import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  loadApiProvider,
  type AssertionValueFunctionContext,
  type GradingResult,
  type ProviderResponse,
  type TokenUsage,
} from 'promptfoo';
import { z } from 'zod';
import { magpieReceipt } from './magpieReceipt.js';

const system = readFileSync(
  new URL('../../promptfoo/rubric-prompt.txt', import.meta.url),
  'utf8',
).trim();
const text = z
  .string()
  .min(1)
  .refine((value) => !!value.trim());
const check = z.strictObject({
  checkId: text,
  verdict: z.enum(['pass', 'fail', 'uncertain']),
  excerpt: text.nullable(),
  missing: text.nullable(),
  failureKind: z.enum(['omission', 'contradiction']).nullish(),
  reason: text,
});
const result = z.strictObject({ checks: z.array(check).min(1) });
const projection = z.object({
  request: text,
  criterion: text,
  material: z.string().optional(),
  turns: z.array(z.string()).default([]),
});

export function replyRequirements(criterion: string) {
  const trimmed = criterion.trim();
  return trimmed
    .split(trimmed.includes('\n') ? /\n+/u : /(?<=[。！？])(?=\S)/u)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((requirement, index) => ({
      checkId: `reply.${index + 1}`,
      requirement,
    }));
}

export function parseReplyJudgment(
  raw: unknown,
  ids: string[],
  answer: string,
) {
  if (typeof raw !== 'string')
    throw new Error('Judge output must be JSON text');
  const { checks } = result.parse(JSON.parse(raw));
  const expected = new Set(ids);
  if (
    checks.length !== ids.length ||
    checks.some(
      ({ checkId, verdict, excerpt, missing, failureKind }) =>
        !expected.delete(checkId) ||
        (verdict === 'fail'
          ? failureKind !== (missing ? 'omission' : 'contradiction')
          : failureKind != null) ||
        (excerpt === null) === (missing === null) ||
        (excerpt !== null && !answer.includes(excerpt)) ||
        (verdict === 'pass' && excerpt === null),
    )
  )
    throw new Error(
      'Judge output has missing or duplicate checks or unsupported excerpts',
    );
  return checks;
}

const providerSettings = z.object({
  id: text,
  config: z.record(z.string(), z.unknown()).optional(),
});

/** Serialize once so retries and independent reviewers can verify the frozen input. */
export function judgeInput(answer: string, vars: unknown) {
  const { request, turns, material, criterion } = projection.parse(vars);
  if (
    [request, criterion, material, ...turns].some((value) =>
      value?.startsWith('file://'),
    )
  )
    throw new Error('Unresolved judge inputs');
  const input = {
    requirements: replyRequirements(criterion),
    request,
    material,
    turns,
    answer: text.parse(answer),
  };
  const messages = JSON.stringify([
    { role: 'system', content: system },
    { role: 'user', content: JSON.stringify(input) },
  ]);
  return { ...input, messages };
}

function usage(response?: ProviderResponse) {
  const headers = response?.metadata?.http?.headers;
  const cost = response?.cost;
  return {
    cachedResponse: response?.cached === true,
    judgeRoute: {
      provider: headers?.['x-magpie-provider'] ?? null,
      model: headers?.['x-magpie-model'] ?? response?.metadata?.model ?? null,
      version: headers?.['x-magpie-model-version'] ?? null,
    },
    judgeCost:
      cost !== undefined && Number.isFinite(cost) && cost >= 0 ? cost : null,
  };
}

function sumUsage(values: TokenUsage[]): TokenUsage | undefined {
  if (values.length < 2) return values[0];
  const totals: TokenUsage = {};
  for (const value of values) {
    for (const field of [
      'prompt',
      'completion',
      'total',
      'cached',
      'numRequests',
    ] as const) {
      const count = value[field];
      if (count !== undefined) totals[field] = (totals[field] ?? 0) + count;
    }
    if (value.completionDetails) {
      const details = (totals.completionDetails ??= {});
      for (const field of [
        'reasoning',
        'acceptedPrediction',
        'rejectedPrediction',
        'cacheReadInputTokens',
        'cacheCreationInputTokens',
      ] as const) {
        const count = value.completionDetails[field];
        if (count !== undefined) details[field] = (details[field] ?? 0) + count;
      }
    }
  }
  return totals;
}

const invalid = { verdict: 'invalid', checks: [] };

function readJudgment(
  response: ProviderResponse | undefined,
  ids: string[],
  answer: string,
) {
  if (!response || response.error)
    return { replyJudgment: invalid, errorKind: 'provider' };
  if (response.cached) return { replyJudgment: invalid, errorKind: 'cached' };
  try {
    const checks = parseReplyJudgment(response.output, ids, answer);
    const verdict = checks.some((item) => item.verdict === 'fail')
      ? 'fail'
      : checks.some((item) => item.verdict === 'uncertain')
        ? 'uncertain'
        : 'pass';
    return { replyJudgment: { verdict, checks }, errorKind: null };
  } catch {
    return {
      replyJudgment: {
        ...invalid,
        raw: typeof response.output === 'string' ? response.output : undefined,
      },
      errorKind: 'invalid-output',
    };
  }
}

export async function judgeFrozenReply(
  output: unknown,
  context: Pick<AssertionValueFunctionContext, 'vars' | 'test'>,
  maxAttempts: 1 | 2 | 3,
): Promise<GradingResult> {
  const expected = context.test?.metadata?.expectedJudgeVerdict;
  let input: ReturnType<typeof judgeInput>;
  let settings: z.infer<typeof providerSettings>;
  let provider: Awaited<ReturnType<typeof loadApiProvider>>;
  try {
    if (
      ![1, 2, 3].includes(maxAttempts) ||
      (expected !== undefined && expected !== 'pass' && expected !== 'fail')
    )
      throw new Error('Invalid judge settings');
    const frozen = context.vars.frozen;
    if (
      frozen !== undefined &&
      z.object({ answer: text }).parse(frozen).answer !== output
    )
      throw new Error('Frozen answer changed');
    input = judgeInput(z.string().parse(output), frozen ?? context.vars);
    settings = providerSettings.parse(context.test.options?.provider);
    provider = await loadApiProvider(settings.id, { options: settings });
  } catch {
    return {
      pass: false,
      score: 0,
      reason: 'Invalid reply judgment',
      metadata: { replyJudgment: invalid, ...usage(), judgeAttempts: [] },
    };
  }
  const { messages, requirements, answer } = input;
  const ids = requirements.map(({ checkId }) => checkId);
  const inputSha256 = createHash('sha256').update(messages).digest('hex');
  const judgeAttempts = [];
  // Calibration measures the first verdict even if it is invalid.
  const limit = expected === undefined ? maxAttempts : 1;
  let judgeCost: number | null = 0;
  const tokenUsage: TokenUsage[] = [];
  const localBilling = process.env.EVIDENCE_EVAL_MAGPIE_USAGE === '1';
  for (let attempt = 1; attempt <= limit; attempt++) {
    // A late response may still carry billing evidence. Never count it as a verdict.
    const deadline = AbortSignal.timeout(60_000);
    const abortSignal = localBilling ? AbortSignal.timeout(90_000) : deadline;
    let response: ProviderResponse | undefined;
    try {
      response = await provider.callApi(messages, undefined, { abortSignal });
    } catch {
      // Provider exceptions can contain request headers, URLs and credentials.
    }
    const grade =
      deadline.aborted || abortSignal.aborted
        ? { replyJudgment: invalid, errorKind: 'timeout' }
        : readJudgment(response, ids, answer);
    const native = usage(response);
    const receipt =
      localBilling &&
      response &&
      (native.judgeCost === null || !native.judgeRoute.provider)
        ? await magpieReceipt(response)
        : undefined;
    const recorded = {
      attempt,
      inputSha256,
      requestedModel: settings.id,
      ...native,
      ...(receipt && {
        judgeReceipt: receipt,
        judgeCost: receipt.costUsd,
        judgeRoute: {
          ...native.judgeRoute,
          provider: receipt.provider,
          model: receipt.model,
        },
      }),
      tokensUsed: response?.tokenUsage ?? null,
      ...grade,
    };
    judgeAttempts.push(recorded);
    if (recorded.tokensUsed) tokenUsage.push(recorded.tokensUsed);
    if (judgeCost !== null)
      judgeCost =
        recorded.judgeCost === null ? null : judgeCost + recorded.judgeCost;
    if (recorded.errorKind === null) break;
  }
  const last = judgeAttempts.at(-1);
  if (!last) throw new Error('Missing judge attempt');
  const { replyJudgment, cachedResponse, judgeRoute } = last;
  const { verdict, checks } = replyJudgment;
  const pass =
    expected === undefined
      ? verdict === 'pass'
      : verdict === expected &&
        checks.every((item) => item.verdict !== 'uncertain');
  return {
    pass,
    score: Number(pass),
    reason:
      verdict === 'invalid'
        ? 'Invalid reply judgment'
        : 'Reply judgment: ' + verdict,
    tokensUsed: sumUsage(tokenUsage),
    metadata: {
      replyJudgment,
      requestedModel: settings.id,
      cachedResponse,
      judgeRoute,
      judgeCost,
      judgeAttempts,
    },
  };
}

/** @public Promptfoo assertion. Its native pass flag summarizes the recorded judgments. */
export default function judgeAssert(
  output: unknown,
  context: AssertionValueFunctionContext,
): Promise<GradingResult> {
  return judgeFrozenReply(output, context, 3);
}
