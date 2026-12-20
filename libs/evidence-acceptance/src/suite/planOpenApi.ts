import {
  AcceptancePlanError,
  openApiResponseDigests,
  type AcceptancePlan,
} from '@evidence/acceptance-compiler';
import { equalJsonData } from '@evidence/schema';

export function validatePlanOpenApi(
  plan: AcceptancePlan,
  openApi: object,
): void {
  const actual = openApiResponseDigests(openApi, plan.data.flows);
  if (!equalJsonData(actual, plan.data.openApiResponses))
    throw new AcceptancePlanError(
      'BINDING',
      'OpenAPI responses do not match the plan',
    );
}
