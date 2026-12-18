import { readFileSync } from 'node:fs';
import {
  loadApiProvider,
  type AssertionValueFunctionContext,
  type GradingResult,
  type ProviderResponse,
} from 'promptfoo';
import { z } from 'zod';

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
        (verdict === 'fail' &&
          failureKind != null &&
          failureKind !== (missing ? 'omission' : 'contradiction')) ||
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

/** @public Promptfoo assertion. Its native pass flag summarizes the recorded judgments. */
export default async function judgeAssert(
  output: unknown,
  context: AssertionValueFunctionContext,
): Promise<GradingResult> {
  let response: ProviderResponse | undefined;
  try {
    const answer = z.string().parse(output);
    const { request, turns, material, criterion } = projection.parse(
      context.vars.frozen ?? context.vars,
    );
    if (
      [request, criterion, material, ...turns].some((value) =>
        value?.startsWith('file://'),
      )
    )
      throw new Error('Unresolved judge inputs');
    const requirements = replyRequirements(criterion);
    const settings = providerSettings.parse(context.test.options?.provider);
    const provider = await loadApiProvider(settings.id, { options: settings });
    const messages = [
      { role: 'system', content: system },
      {
        role: 'user',
        content: JSON.stringify({
          requirements,
          request,
          material,
          turns,
          answer,
        }),
      },
    ];
    response = await provider.callApi(JSON.stringify(messages), undefined, {
      abortSignal: AbortSignal.timeout(60_000),
    });
    if (response.error || response.cached)
      throw new Error('Judge request failed or returned cached output');
    const checks = parseReplyJudgment(
      response.output,
      requirements.map(({ checkId }) => checkId),
      answer,
    );
    const verdict = checks.some((item) => item.verdict === 'fail')
      ? 'fail'
      : checks.some((item) => item.verdict === 'uncertain')
        ? 'uncertain'
        : 'pass';
    const expected = context.test.metadata?.expectedJudgeVerdict;
    const pass =
      expected === undefined
        ? verdict === 'pass'
        : ['pass', 'fail'].includes(expected) &&
          checks.every((item) => item.verdict !== 'uncertain') &&
          verdict === expected;
    return {
      pass,
      score: Number(pass),
      reason: `Reply judgment: ${verdict}`,
      tokensUsed: response.tokenUsage,
      metadata: {
        replyJudgment: { verdict, checks },
        ...usage(response, settings.id),
      },
    };
  } catch {
    return {
      pass: false,
      score: 0,
      reason: 'Invalid reply judgment',
      tokensUsed: response?.tokenUsage,
      metadata: {
        replyJudgment: {
          verdict: 'invalid',
          checks: [],
          raw: response?.output,
        },
        ...usage(response),
      },
    };
  }
}

function usage(response?: ProviderResponse, requestedModel?: string) {
  const headers = response?.metadata?.http?.headers;
  return {
    requestedModel,
    cachedResponse: response?.cached ?? false,
    judgeRoute: {
      provider: headers?.['x-magpie-provider'] ?? null,
      model: headers?.['x-magpie-model'] ?? response?.metadata?.model ?? null,
      version: headers?.['x-magpie-model-version'] ?? null,
    },
    judgeCost: response?.cost ?? null,
  };
}
