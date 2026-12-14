import type { CapabilityRef } from '@evidence/fulfillment';
import {
  escapeJsonPointerSegment,
  RULE_REJECTION_CONTRACT,
} from '@evidence/schema';

export const PROBLEM_MEDIA_TYPE = 'application/problem+json';
export const problemCodes = [
  'route.missing',
  'route.methodNotAllowed',
  'request.malformed',
  'request.notAcceptable',
  'request.preconditionFailed',
  'auth.unauthenticated',
  'role.forbidden',
  'resource.missing',
  'input.invalid',
  'input.forbiddenField',
  ...new Set(Object.values(RULE_REJECTION_CONTRACT).map(({ code }) => code)),
  'derivation.failed',
  'state.conflict',
  'idempotency.conflict',
  'capability.missingProvider',
  'capability.rejected',
  'capability.contractViolation',
  'internal.error',
] as const;

type ProblemCategory =
  | 'field_validation'
  | 'state_conflict'
  | 'auth_required'
  | 'permission_denied'
  | 'not_found'
  | 'business_rule'
  | 'transient_error';

export const problemCategories = {
  'route.missing': 'not_found',
  'route.methodNotAllowed': 'transient_error',
  'request.malformed': 'field_validation',
  'request.notAcceptable': 'transient_error',
  'request.preconditionFailed': 'state_conflict',
  'auth.unauthenticated': 'auth_required',
  'role.forbidden': 'permission_denied',
  'resource.missing': 'not_found',
  'input.invalid': 'field_validation',
  'input.forbiddenField': 'field_validation',
  [RULE_REJECTION_CONTRACT.precondition.code]: 'business_rule',
  [RULE_REJECTION_CONTRACT.invariant.code]: 'business_rule',
  'derivation.failed': 'business_rule',
  'state.conflict': 'state_conflict',
  'idempotency.conflict': 'state_conflict',
  'capability.missingProvider': 'transient_error',
  'capability.rejected': 'transient_error',
  'capability.contractViolation': 'transient_error',
  'internal.error': 'transient_error',
} as const satisfies Record<(typeof problemCodes)[number], ProblemCategory>;

const titles: Record<number, string> = {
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
};

export const fieldProblem = (field: string, code: string) => ({
  pointer: `/${escapeJsonPointerSegment(field)}`,
  code,
});

export function problemBody(
  status: number,
  code: string,
  instance: string,
  options: {
    detail?: string;
    failedRuleRef?: string;
    capabilityRef?: CapabilityRef;
    errors?: readonly { pointer: string; code: string; detail?: string }[];
  } = {},
) {
  const title = titles[status] ?? 'Request failed';
  return {
    type: `https://evidence.local/problems/${encodeURIComponent(code)}`,
    title,
    status,
    detail: options.detail || title,
    instance,
    code,
    ...(options.failedRuleRef && { failedRuleRef: options.failedRuleRef }),
    ...(options.capabilityRef && { capabilityRef: options.capabilityRef }),
    ...(options.errors?.length && { errors: options.errors }),
  };
}
