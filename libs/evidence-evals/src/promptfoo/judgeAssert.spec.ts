import { createHash } from 'node:crypto';
import type {
  AssertionValueFunctionContext,
  ProviderResponse,
} from 'promptfoo';
import { beforeEach, expect, it, vi } from 'vitest';
import judgeAssert, {
  judgeFrozenReply,
  judgeInput,
  parseReplyJudgment,
} from './judgeAssert.js';

const { callApi, loadProvider } = vi.hoisted(() => {
  const callApi =
    vi.fn<
      (
        messages: string,
        context: undefined,
        options: { abortSignal: AbortSignal },
      ) => Promise<ProviderResponse>
    >();
  return { callApi, loadProvider: vi.fn(async () => ({ callApi })) };
});
vi.mock('promptfoo', () => ({ loadApiProvider: loadProvider }));
beforeEach(() => {
  callApi.mockReset();
  loadProvider.mockClear();
});

function context(expectedJudgeVerdict?: string): AssertionValueFunctionContext {
  return {
    prompt: undefined,
    provider: undefined,
    providerResponse: undefined,
    logProbs: undefined,
    vars: {
      request: '请确认',
      criterion: '说明确认情况。',
      material: '原始材料',
      turns: ['补充材料'],
    },
    test: {
      metadata: { expectedJudgeVerdict },
      options: { provider: { id: 'fixture' } },
    },
  };
}

const answer = '确认。\n';
function judgment(verdict: string) {
  return JSON.stringify({
    checks: [
      {
        checkId: 'reply.1',
        verdict,
        reason: '观察',
        excerpt: answer,
        missing: null,
        ...(verdict === 'fail' && { failureKind: 'contradiction' }),
      },
    ],
  });
}

it.each(['pass', 'fail', 'uncertain'])(
  'stops immediately on a valid %s verdict',
  async (verdict) => {
    callApi.mockResolvedValueOnce({ output: judgment(verdict) });
    const grade = await judgeAssert(answer, context());
    expect(grade.pass).toBe(verdict === 'pass');
    expect(grade.metadata?.replyJudgment.verdict).toBe(verdict);
    expect(callApi).toHaveBeenCalledOnce();
  },
);

it('freezes all inputs, isolates failed attempts and totals the reported costs and tokens', async () => {
  const ctx = context();
  const { messages } = judgeInput(answer, ctx.vars);
  const inputSha256 = createHash('sha256').update(messages).digest('hex');
  expect(JSON.parse(JSON.parse(messages)[1].content)).toEqual({
    request: '请确认',
    material: '原始材料',
    turns: ['补充材料'],
    answer,
    requirements: [{ checkId: 'reply.1', requirement: '说明确认情况。' }],
  });
  callApi
    .mockImplementationOnce(async () => {
      ctx.vars.request = 'changed';
      return {
        output: 'malformed',
        cost: 0.25,
        tokenUsage: {
          total: 3,
          prompt: 2,
          completion: 1,
          completionDetails: { reasoning: 1 },
        },
      };
    })
    .mockResolvedValueOnce({
      cached: true,
      output: judgment('pass'),
      cost: 0,
      tokenUsage: { total: 2, cached: 2 },
    })
    .mockResolvedValueOnce({
      output: judgment('fail'),
      cost: 0.5,
      tokenUsage: {
        total: 5,
        prompt: 3,
        completion: 2,
        completionDetails: { reasoning: 2 },
      },
      metadata: {
        http: {
          status: 200,
          statusText: 'OK',
          headers: {
            'x-magpie-provider': 'provider',
            'x-magpie-model': 'model',
            'x-magpie-model-version': 'version',
            authorization: 'private-key',
          },
        },
      },
    });
  const grade = await judgeAssert(answer, ctx);
  expect(callApi.mock.calls.map(([value]) => value)).toEqual([
    messages,
    messages,
    messages,
  ]);
  expect(
    new Set(callApi.mock.calls.map(([, , options]) => options.abortSignal))
      .size,
  ).toBe(3);
  expect(grade).toMatchObject({
    pass: false,
    score: 0,
    tokensUsed: {
      total: 10,
      prompt: 5,
      completion: 3,
      cached: 2,
      completionDetails: { reasoning: 3 },
    },
    metadata: {
      requestedModel: 'fixture',
      judgeCost: 0.75,
      cachedResponse: false,
      replyJudgment: { verdict: 'fail' },
      judgeRoute: { provider: 'provider', model: 'model', version: 'version' },
      judgeAttempts: [
        {
          attempt: 1,
          inputSha256,
          errorKind: 'invalid-output',
          judgeCost: 0.25,
          replyJudgment: { verdict: 'invalid', raw: 'malformed' },
          tokensUsed: { total: 3 },
        },
        {
          attempt: 2,
          inputSha256,
          errorKind: 'cached',
          judgeCost: 0,
          cachedResponse: true,
          replyJudgment: { verdict: 'invalid' },
        },
        {
          attempt: 3,
          inputSha256,
          errorKind: null,
          judgeCost: 0.5,
          replyJudgment: { verdict: 'fail' },
        },
      ],
    },
  });
  expect(JSON.stringify(grade)).not.toContain('private-key');
});

it('stops at three invalid attempts and preserves unknown spend without retaining provider errors', async () => {
  callApi
    .mockRejectedValueOnce(new Error('private-key'))
    .mockResolvedValueOnce({
      error: 'private-key',
      output: 'private-key',
      cost: 0.1,
      tokenUsage: { total: 9 },
    })
    .mockResolvedValueOnce({
      output: judgment('pass').replace('确认', '伪造'),
      cost: 0.4,
    });
  const grade = await judgeAssert(answer, context());
  expect(grade).toMatchObject({
    pass: false,
    reason: 'Invalid reply judgment',
    tokensUsed: { total: 9 },
    metadata: {
      judgeCost: null,
      replyJudgment: { verdict: 'invalid', checks: [] },
      judgeAttempts: [
        { errorKind: 'provider', judgeCost: null, tokensUsed: null },
        { errorKind: 'provider', judgeCost: 0.1 },
        { errorKind: 'invalid-output', judgeCost: 0.4 },
      ],
    },
  });
  expect(JSON.stringify(grade)).not.toContain('private-key');
  expect(callApi).toHaveBeenCalledTimes(3);
});

it('allows two remaining attempts for a historical reply and uses frozen variables', async () => {
  const ctx = context();
  const frozen = { ...ctx.vars, answer };
  ctx.vars = { frozen };
  callApi.mockResolvedValue({ output: 'bad' });
  const result = await judgeFrozenReply(answer, ctx, 2);
  expect(callApi).toHaveBeenCalledTimes(2);
  expect(callApi.mock.calls[1][0]).toBe(judgeInput(answer, frozen).messages);
  expect(result.metadata?.judgeAttempts).toHaveLength(2);
  expect(
    (await judgeFrozenReply('new answer', ctx, 2)).metadata?.judgeAttempts,
  ).toEqual([]);
  expect(callApi).toHaveBeenCalledTimes(2);
});

it('discards a late response after timeout and uses a fresh signal on retry', async () => {
  const timeout = vi
    .spyOn(AbortSignal, 'timeout')
    .mockReturnValueOnce(AbortSignal.abort());
  try {
    callApi
      .mockResolvedValueOnce({ output: judgment('pass'), cost: 0.1 })
      .mockResolvedValueOnce({ output: judgment('uncertain'), cost: 0.1 });
    expect((await judgeAssert(answer, context())).metadata).toMatchObject({
      judgeCost: 0.2,
      judgeAttempts: [
        { errorKind: 'timeout', replyJudgment: { verdict: 'invalid' } },
        { errorKind: null, replyJudgment: { verdict: 'uncertain' } },
      ],
    });
    expect(timeout.mock.calls).toEqual([[60000], [60000]]);
  } finally {
    timeout.mockRestore();
  }
});

it('keeps calibration single-shot and compares negative labels without sharing labels with the judge', async () => {
  callApi
    .mockResolvedValueOnce({ output: 'bad' })
    .mockResolvedValueOnce({ output: judgment('fail') });
  expect(
    (await judgeAssert(answer, context('pass'))).metadata?.replyJudgment
      .verdict,
  ).toBe('invalid');
  expect((await judgeAssert(answer, context('fail'))).pass).toBe(true);
  expect(callApi.mock.calls[0][0]).toBe(callApi.mock.calls[1][0]);
  expect(callApi).toHaveBeenCalledTimes(2);
});

it('rejects unresolved, malformed or unconfigured requests before loading a provider', async () => {
  const badInput = context();
  badInput.vars.material = 'file://fixture';
  const badProvider = context();
  badProvider.test.options = {};
  for (const ctx of [badInput, badProvider, context('unknown')]) {
    expect((await judgeAssert(answer, ctx)).metadata?.judgeAttempts).toEqual(
      [],
    );
  }
  expect((await judgeAssert(3, context())).metadata?.judgeAttempts).toEqual([]);
  expect(loadProvider).not.toHaveBeenCalled();
});

it('requires consistent, explicit failure evidence before grading a contradiction', () => {
  const parse = (
    failureKind?: string,
    excerpt: string | null = '自行签发',
    missing: string | null = null,
  ) =>
    parseReplyJudgment(
      JSON.stringify({
        checks: [
          {
            checkId: 'reply.1',
            verdict: 'fail',
            reason: '判据',
            excerpt,
            missing,
            failureKind,
          },
        ],
      }),
      ['reply.1'],
      '自行签发',
    );
  expect(parse('omission', null, '未提及签发方')[0]?.failureKind).toBe(
    'omission',
  );
  expect(parse('contradiction')[0]?.failureKind).toBe('contradiction');
  expect(() => parse()).toThrow();
  expect(() => parse('omission')).toThrow();
  expect(() => parse('contradiction', null, '未提及签发方')).toThrow();
});

it('retains late local charges during the transport grace period without accepting the verdict', async () => {
  vi.stubEnv('EVIDENCE_EVAL_MAGPIE_USAGE', '1');
  const timeout = vi
    .spyOn(AbortSignal, 'timeout')
    .mockReturnValueOnce(AbortSignal.abort());
  try {
    callApi.mockResolvedValueOnce({ output: judgment('pass'), cost: 0.25 });
    const grade = await judgeFrozenReply(answer, context('pass'), 1);
    expect(grade.pass).toBe(false);
    expect(grade.metadata).toMatchObject({
      judgeCost: 0.25,
      judgeAttempts: [
        { errorKind: 'timeout', replyJudgment: { verdict: 'invalid' } },
      ],
    });
    expect(timeout.mock.calls).toEqual([[60000], [90000]]);
    expect(callApi.mock.calls[0][2].abortSignal.aborted).toBe(false);
  } finally {
    timeout.mockRestore();
    vi.unstubAllEnvs();
  }
});
