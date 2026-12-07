import type { SuiteProjection } from '../compiler/types.js';
import { parseSuite, suiteManifest, suiteVersion } from '../suite/schema.js';
import { canonical } from '../suite/selection.js';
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
      hypermediaFormat: projection.hypermediaFormat,
      stages: projection.stages,
      responseSchemas: projection.responseSchemas,
      ...(projection.networkCoverage && {
        networkCoverage: projection.networkCoverage,
      }),
      flows: projection.flows.map((flow) => ({
        ...flow,
        steps: flow.steps.map(
          ({ route: { method, path, operationId }, ...step }) => ({
            ...step,
            route: { method, path, ...(operationId && { operationId }) },
          }),
        ),
      })),
    },
  };
  // Round-trip the canonical representation so native bytes and the metadata
  // always agree, including the order of keys in rendered request bodies.
  const text = canonical(snapshot);
  const parsed = parseSuite(text);
  return {
    ...(bruno && {
      ...renderBruno(parsed, {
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
      }),
      // Keep delivery metadata that the execution manifest intentionally strips.
      ...renderBrunoContractIndex(projection, indexContext),
    }),
    [suiteManifest]: `${JSON.stringify(JSON.parse(text), null, 2)}\n`,
  };
}
