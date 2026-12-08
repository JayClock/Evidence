import type { SuiteProjection } from '@evidence/acceptance-compiler';
import { parseSuite, suiteManifest, suiteVersion } from '../suite/schema.js';
import { compactCanonicalJson } from '@evidence/schema';
import { renderBruno } from './bruno/brunoRenderer.js';
import {
  renderBrunoContractIndex,
  type BrunoIndexContext,
} from './bruno/contractIndexRenderer.js';

export function renderAcceptanceSuite(
  projection: SuiteProjection,
  {
    bruno = true,
    indexContext,
  }: {
    readonly bruno?: boolean;
    readonly indexContext?: BrunoIndexContext;
  } = {},
): Record<string, string> {
  const snapshot = {
    version: suiteVersion,
    projection: {
      modelId: projection.modelId,
      execution: projection.execution,
      skippedDerivations: projection.skippedDerivations,
      hypermediaFormat: projection.hypermediaFormat,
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
  // Multi-request assertions run only in the native runner; never export a misleading single request.
  const brunoProjection = {
    ...parsed,
    flows: parsed.flows.filter(
      ({ steps }) =>
        !steps.some(
          (step) =>
            step.conditionalGet || step.idempotencyMode || step.raceCount,
        ),
    ),
  };
  const brunoFiles = bruno
    ? renderBruno(brunoProjection, {
        // Project the final cache contract without repeating it in the execution manifest.
        cacheByPath: new Map(
          (
            indexContext?.delivery?.routes ??
            projection.flows.flatMap(({ steps }) =>
              steps.map(({ route }) => route),
            )
          )
            .filter(({ cacheContract }) => cacheContract)
            .map(({ path, cacheContract }) => [path, cacheContract]),
        ),
      })
    : {};
  return {
    ...brunoFiles,
    ...(bruno &&
      renderBrunoContractIndex(brunoProjection, indexContext, brunoFiles)),
    [suiteManifest]: `${JSON.stringify(JSON.parse(text), null, 2)}\n`,
  };
}
