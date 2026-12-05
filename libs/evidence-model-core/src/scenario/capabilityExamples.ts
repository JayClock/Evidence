import type { StoryStepAST } from '@evidence-poc/evidence-schema';
import type { DeliveryCapabilityRequirement } from '../delivery/capabilities.js';
import type { CapabilityCallResult } from '../runtime/types.js';

type Expectation = StoryStepAST['expect'];
/** Each observed output belongs to the operation that produced it, including output aliases. */
export function exampleCapabilityResults(
  contracts: readonly DeliveryCapabilityRequirement[],
  values: Readonly<Record<string, unknown>>,
  expect?: Expectation,
) {
  const results: Record<string, CapabilityCallResult> = {};
  for (const { roleKey, operation, bindings } of contracts) {
    const error = expect?.capabilityError;
    results[`${roleKey}.${operation}`] =
      error?.roleKey === roleKey && error.operation === operation
        ? { ok: false, errorCode: error.errorCode }
        : {
            ok: true,
            outputs: Object.fromEntries(
              bindings
                .filter((b) => Object.hasOwn(values, b.attribute))
                .map((b) => [b.output, values[b.attribute]]),
            ),
          };
  }
  return results;
}

/** Translate the story directive into the same wire assertions for rehearsal, OpenAPI and Bruno. */
export function storyResponseAssertions(
  expect: Expectation,
  contracts: readonly DeliveryCapabilityRequirement[],
): Record<string, unknown> {
  const { capabilityError, ...paths } = expect ?? {};
  if (!capabilityError) return paths;
  const { roleKey, operation, errorCode } = capabilityError;
  const contract = contracts.find(
    (c) => c.roleKey === roleKey && c.operation === operation,
  );
  const error = contract?.errors.find((e) => e.code === errorCode);
  if (!contract || !error)
    throw new Error(
      `Unknown capability rejection '${roleKey}.${operation}.${errorCode}'.`,
    );
  const rejection = {
    '$.code': 'capability.rejected',
    '$.capabilityRef.roleRef': contract.roleRef,
    '$.capabilityRef.operation': operation,
    '$.capabilityRef.errorCode': errorCode,
    '$.capabilityRef.retryable': error.retryable,
  };
  for (const [path, value] of Object.entries(rejection))
    if (Object.hasOwn(paths, path) && paths[path] !== value)
      throw new Error(`Conflicting capability assertion '${path}'.`);
  return { ...paths, ...rejection };
}
