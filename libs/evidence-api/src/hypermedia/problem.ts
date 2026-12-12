import type { CapabilityRef } from '@evidence/fulfillment';
import { escapeJsonPointerSegment } from '@evidence/schema';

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
  'guard.rejected',
  'invariant.violated',
  'derivation.failed',
  'state.conflict',
  'idempotency.conflict',
  'capability.missingProvider',
  'capability.rejected',
  'capability.contractViolation',
  'internal.error',
] as const;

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
