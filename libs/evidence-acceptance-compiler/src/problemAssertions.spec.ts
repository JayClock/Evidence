import { expect, expectTypeOf, it } from 'vitest';
import { fixedProblem } from '@evidence/delivery-contracts';
import { RULE_REJECTION_CONTRACT } from '@evidence/schema';
import { problemAssertions } from './problemAssertions.js';

it('derives typed fixed problems and formats their assertions', () => {
  const problem = fixedProblem('request.notAcceptable');
  expectTypeOf(problem.status).toEqualTypeOf<406>();
  expect(problemAssertions(problem)).toEqual({
    '$.status': 406,
    '$.code': 'request.notAcceptable',
    '$.type': 'https://evidence.local/problems/request.notAcceptable',
  });
  expect(
    problemAssertions({
      ...RULE_REJECTION_CONTRACT.invariant,
      failedRuleRef: 'rule.balance',
    }),
  ).toEqual({
    '$.status': 409,
    '$.code': 'invariant.violated',
    '$.type': 'https://evidence.local/problems/invariant.violated',
    '$.failedRuleRef': 'rule.balance',
  });
});
