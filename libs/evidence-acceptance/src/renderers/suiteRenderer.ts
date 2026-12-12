import type { SuiteProjection } from '@evidence/acceptance-compiler';
import { parseSuite, suiteManifest } from '../suite/schema.js';
import { compactCanonicalJson } from '@evidence/schema';
import { renderBruno } from './bruno/brunoRenderer.js';
import {
  renderBrunoContractIndex,
  type BrunoIndexContext,
} from './bruno/contractIndexRenderer.js';

export function renderAcceptanceSuite(
  projection: SuiteProjection,
  {
    indexContext,
  }: {
    readonly indexContext?: BrunoIndexContext;
  } = {},
): Record<string, string> {
  const snapshot = {
    projection: {
      modelId: projection.modelId,
      execution: projection.execution,
      skippedDerivations: projection.skippedDerivations,
      stages: projection.stages,
      responseSchemas: projection.responseSchemas,
      ...(projection.networkCoverage && {
        networkCoverage: projection.networkCoverage,
      }),
      flows: projection.flows.map((flow) => ({
        ...flow,
        steps: flow.steps.map(
          ({
            route: {
              method,
              path,
              operationId,
              requiresAuth,
              cacheContract,
              idempotencyHeader,
            },
            ...step
          }) => ({
            ...step,
            route: {
              method,
              path,
              operationId,
              requiresAuth,
              cacheContract,
              idempotencyHeader,
            },
          }),
        ),
      })),
    },
  };
  // Round-trip the canonical representation so native bytes and the metadata
  // always agree, including the order of keys in rendered request bodies.
  const text = compactCanonicalJson(snapshot);
  const parsed = parseSuite(text);
  // Replay and races still need the native runner. Bruno uses two ordered GETs.
  const brunoProjection = {
    ...parsed,
    flows: parsed.flows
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
                  ref: `${step.ref}#initial`,
                  conditionalGet: undefined,
                  status: 200,
                },
                step,
              ]
            : [step],
        ),
      })),
  };
  const brunoFiles = renderBruno(brunoProjection, {
    delivery: indexContext?.delivery,
    // Project the final cache contract without repeating it in the execution manifest.
    cacheByPath: new Map(
      (
        indexContext?.delivery?.routes ??
        projection.flows.flatMap(({ steps }) => steps.map(({ route }) => route))
      )
        .filter(
          ({ method, cacheContract }) => method === 'GET' && cacheContract,
        )
        .map(({ path, cacheContract }) => [path, cacheContract]),
    ),
  });
  return {
    ...brunoFiles,
    ...renderBrunoContractIndex(brunoProjection, indexContext, brunoFiles),
    [suiteManifest]: `${JSON.stringify(JSON.parse(text), null, 2)}\n`,
  };
}
