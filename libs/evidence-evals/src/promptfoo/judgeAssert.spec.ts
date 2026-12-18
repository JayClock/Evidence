import { expect, it } from 'vitest';
import { parseReplyJudgment } from './judgeAssert.js';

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
  expect(parse()[0]?.verdict).toBe('fail');
  expect(parse(undefined, null, '未提及签发方')[0]?.verdict).toBe('fail');
  expect(() => parse('contradiction', null, '未提及签发方')).toThrow();
});
