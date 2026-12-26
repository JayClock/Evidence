import {
  fixedProblem,
  type FixedProblemCode,
} from '@evidence/delivery-contracts';
import type { DerivedRule } from './types.js';

export const FIXED_DERIVED_NEGATIVE_CODE = {
  'auth.unauthenticated': 'auth.unauthenticated',
  'auth.forbidden_role': 'role.forbidden',
  'input.missing_required': 'input.invalid',
  'input.forbidden_field': 'input.forbiddenField',
  'state.duplicate_singleton': 'state.conflict',
  'state.breach_not_open': 'state.conflict',
  'state.deadline_expired': 'state.conflict',
  'request.preconditionFailed': 'request.preconditionFailed',
  'resource.missing': 'resource.missing',
  'method.notAllowed': 'route.methodNotAllowed',
} as const satisfies Partial<Record<DerivedRule, FixedProblemCode>>;

export type FixedDerivedNegativeRule = keyof typeof FIXED_DERIVED_NEGATIVE_CODE;

export function derivedNegativeContract(rule: FixedDerivedNegativeRule) {
  return fixedProblem(FIXED_DERIVED_NEGATIVE_CODE[rule]);
}
