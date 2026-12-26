import {
  problemTypeUri,
  type ProblemCode,
  type ProblemHttpStatus,
} from '@evidence/delivery-contracts';

export function problemAssertions(contract: {
  readonly status: ProblemHttpStatus;
  readonly code: ProblemCode;
  readonly failedRuleRef?: string;
}): Record<string, unknown> {
  return {
    '$.status': contract.status,
    '$.code': contract.code,
    '$.type': problemTypeUri(contract.code),
    ...(contract.failedRuleRef && {
      '$.failedRuleRef': contract.failedRuleRef,
    }),
  };
}
