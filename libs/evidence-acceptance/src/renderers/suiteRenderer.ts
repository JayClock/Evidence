import type { SuiteProjection } from '@evidence-poc/evidence-acceptance-compiler';
import { parseSuite, suiteManifest, suiteVersion } from '../suite/schema.js';
import { compactCanonicalJson } from '@evidence-poc/evidence-schema';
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
  const text = compactCanonicalJson(snapshot);
  const parsed = parseSuite(text);
  const brunoFiles = bruno
    ? renderBruno(parsed, {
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
      renderBrunoContractIndex(projection, indexContext, brunoFiles)),
    [suiteManifest]: `${JSON.stringify(JSON.parse(text), null, 2)}\n`,
  };
}
