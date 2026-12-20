import type { SuiteProjection } from '@evidence/acceptance-compiler';

export const brunoInitialRequestRef = (ref: string) => `${ref}#initial`;

export function brunoProjectionOf(
  projection: SuiteProjection,
): SuiteProjection {
  // Replay and races still need the native runner. Bruno uses two ordered GETs.
  return {
    ...projection,
    flows: projection.flows
      .filter(
        ({ steps }) =>
          !steps.some((step) => step.idempotencyMode || step.raceCount),
      )
      .map((flow) => ({
        ...flow,
        steps: flow.steps.flatMap((step) =>
          step.conditionalGet
            ? [
                {
                  ...step,
                  ref: brunoInitialRequestRef(step.ref),
                  conditionalGet: undefined,
                  status: 200,
                },
                step,
              ]
            : [step],
        ),
      })),
  };
}
