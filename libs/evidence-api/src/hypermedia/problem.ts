import type { CapabilityRef } from '@evidence/fulfillment';
import { escapeJsonPointerSegment } from '@evidence/schema';
import {
  HTTP_PROBLEM_TITLES,
  problemTypeUri,
  type ProblemCode,
  type ProblemHttpStatus,
} from '@evidence/delivery-contracts';

export {
  problemCategories,
  problemCodes,
  PROBLEM_MEDIA_TYPE,
} from '@evidence/delivery-contracts';

export const fieldProblem = (field: string, code: string) => ({
  pointer: `/${escapeJsonPointerSegment(field)}`,
  code,
});

export function problemBody(
  status: ProblemHttpStatus,
  code: ProblemCode,
  instance: string,
  options: {
    detail?: string;
    failedRuleRef?: string;
    capabilityRef?: CapabilityRef;
    errors?: readonly { pointer: string; code: string; detail?: string }[];
  } = {},
) {
  const title = HTTP_PROBLEM_TITLES[status];
  return {
    type: problemTypeUri(code),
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
