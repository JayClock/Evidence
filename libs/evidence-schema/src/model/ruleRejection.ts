export const RULE_REJECTION_CONTRACT = {
  eligibility: { status: 422, code: 'guard.rejected' },
  precondition: { status: 409, code: 'guard.rejected' },
  invariant: { status: 409, code: 'invariant.violated' },
} as const;

export type GuardRuleKind = keyof typeof RULE_REJECTION_CONTRACT;
export type RuleRejectionContract =
  (typeof RULE_REJECTION_CONTRACT)[GuardRuleKind];
