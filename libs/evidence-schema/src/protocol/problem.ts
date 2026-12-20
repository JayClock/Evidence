import { RULE_REJECTION_CONTRACT } from '../model/ruleRejection.js';
import { isVocabularyId, vocabularyIds } from '../primitives/vocabulary.js';

export const PROBLEM_MEDIA_TYPE = 'application/problem+json';

export type ProblemCategory =
  | 'field_validation'
  | 'state_conflict'
  | 'auth_required'
  | 'permission_denied'
  | 'not_found'
  | 'business_rule'
  | 'transient_error';

export const HTTP_PROBLEM_TITLES = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  406: 'Not Acceptable',
  409: 'Conflict',
  412: 'Precondition Failed',
  422: 'Unprocessable Content',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
} as const;

export type ProblemHttpStatus = keyof typeof HTTP_PROBLEM_TITLES;

export interface FixedProblemContract<
  S extends ProblemHttpStatus = ProblemHttpStatus,
> {
  readonly status: S;
  readonly category: ProblemCategory;
}

export interface DynamicProblemContract<
  S extends ProblemHttpStatus = ProblemHttpStatus,
> {
  readonly allowedStatuses: readonly S[];
  readonly category: ProblemCategory;
}

// Declaration order is also the published OpenAPI enum and interaction map order.
export const PROBLEM_CONTRACTS = {
  'route.missing': { status: 404, category: 'not_found' },
  'route.methodNotAllowed': { status: 405, category: 'transient_error' },
  'request.malformed': { status: 400, category: 'field_validation' },
  'request.notAcceptable': { status: 406, category: 'transient_error' },
  'request.preconditionFailed': { status: 412, category: 'state_conflict' },
  'auth.unauthenticated': { status: 401, category: 'auth_required' },
  'role.forbidden': { status: 403, category: 'permission_denied' },
  'resource.missing': { status: 404, category: 'not_found' },
  'input.invalid': { status: 422, category: 'field_validation' },
  'input.forbiddenField': { status: 422, category: 'field_validation' },
  [RULE_REJECTION_CONTRACT.precondition.code]: {
    allowedStatuses: [
      RULE_REJECTION_CONTRACT.precondition.status,
      RULE_REJECTION_CONTRACT.eligibility.status,
    ],
    category: 'business_rule',
  },
  [RULE_REJECTION_CONTRACT.invariant.code]: {
    status: RULE_REJECTION_CONTRACT.invariant.status,
    category: 'business_rule',
  },
  'derivation.failed': { status: 422, category: 'business_rule' },
  'state.conflict': { status: 409, category: 'state_conflict' },
  'idempotency.conflict': {
    allowedStatuses: [409, 422],
    category: 'state_conflict',
  },
  'capability.missingProvider': { status: 503, category: 'transient_error' },
  'capability.rejected': {
    allowedStatuses: [409, 422, 502, 503],
    category: 'transient_error',
  },
  'capability.contractViolation': { status: 502, category: 'transient_error' },
  'internal.error': { status: 500, category: 'transient_error' },
} as const satisfies Record<
  string,
  FixedProblemContract | DynamicProblemContract
>;

type Contracts = typeof PROBLEM_CONTRACTS;
export type ProblemCode = keyof Contracts;
export type FixedProblemCode = {
  [C in ProblemCode]: Contracts[C] extends FixedProblemContract ? C : never;
}[ProblemCode];
export type DynamicProblemCode = Exclude<ProblemCode, FixedProblemCode>;

const problemEntries = Object.entries(PROBLEM_CONTRACTS);
export const FIXED_PROBLEM_CONTRACTS = Object.fromEntries(
  problemEntries.filter(([, contract]) => 'status' in contract),
) as Pick<Contracts, FixedProblemCode>;
export const DYNAMIC_PROBLEM_CONTRACTS = Object.fromEntries(
  problemEntries.filter(([, contract]) => 'allowedStatuses' in contract),
) as Pick<Contracts, DynamicProblemCode>;

export const problemCodes = vocabularyIds(PROBLEM_CONTRACTS);
export const problemCategories = Object.fromEntries(
  problemEntries.map(([code, { category }]) => [code, category]),
) as { readonly [C in ProblemCode]: Contracts[C]['category'] };

export type ProblemStatus<C extends ProblemCode> = C extends FixedProblemCode
  ? (typeof FIXED_PROBLEM_CONTRACTS)[C]['status']
  : C extends DynamicProblemCode
    ? (typeof DYNAMIC_PROBLEM_CONTRACTS)[C]['allowedStatuses'][number]
    : never;

export type ProblemResponse<C extends ProblemCode = ProblemCode> = {
  [K in C]: { readonly code: K; readonly status: ProblemStatus<K> };
}[C];

export type OwnershipRejectionStatus = ProblemStatus<
  'role.forbidden' | 'resource.missing'
>;

export function isProblemCode(value: unknown): value is ProblemCode {
  return isVocabularyId(PROBLEM_CONTRACTS, value);
}

export function isProblemHttpStatus(value: number): value is ProblemHttpStatus {
  return Object.hasOwn(HTTP_PROBLEM_TITLES, value);
}

export function fixedProblem<C extends FixedProblemCode>(
  code: C,
): ProblemResponse<C> {
  return {
    code,
    status: FIXED_PROBLEM_CONTRACTS[code].status,
  } as ProblemResponse<C>;
}

export function ownershipRejectionContract(
  rejectionStatus: OwnershipRejectionStatus,
) {
  return rejectionStatus === FIXED_PROBLEM_CONTRACTS['resource.missing'].status
    ? fixedProblem('resource.missing')
    : fixedProblem('role.forbidden');
}

export function problemTypeUri(code: ProblemCode): string {
  return `https://evidence.local/problems/${encodeURIComponent(code)}`;
}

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
