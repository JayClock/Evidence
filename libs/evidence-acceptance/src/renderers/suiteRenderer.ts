import type { SuiteProjection, SuiteStep } from '@evidence/acceptance-compiler';
import { suiteManifest, validateSuiteManifest } from '../suite/schema.js';
import { compactCanonicalJson } from '@evidence/schema';
import { layoutBrunoFlows, renderBruno } from './bruno/brunoRenderer.js';
import {
  renderBrunoContractIndex,
  type BrunoIndexContext,
} from './bruno/contractIndexRenderer.js';

/** Keep one complete row per flow, step definition and response schema. */
function manifestJson(value: object, indent = '', position = ''): string {
  const childIndent = indent + '  ';
  const fields = Object.entries(value).map(([name, field]) => {
    const list =
      position === ''
        ? name === 'stepDefinitions'
        : position === 'projection' && name === 'flows';
    const map =
      position === ''
        ? name === 'projection'
        : position === 'projection' && name === 'responseSchemas';
    const json =
      list && Array.isArray(field) && field.length
        ? `[\n${field.map((record) => `${childIndent}  ${JSON.stringify(record)}`).join(',\n')}\n${childIndent}]`
        : map && field && typeof field === 'object'
          ? manifestJson(field, childIndent, name)
          : JSON.stringify(field);
    return `${childIndent}${JSON.stringify(name)}: ${json}`;
  });
  return fields.length ? `{\n${fields.join(',\n')}\n${indent}}` : '{}';
}

/** The executable manifest omits UI-only route fields. Both export and verification use this projection. */
export function nativeAcceptanceSuite(projection: SuiteProjection): {
  canonical: object;
  parsed: SuiteProjection;
} {
  const stepDefinitions: SuiteStep[] = [];
  const stepIndexes = new Map<string, number>();
  function indexStep({ route, ...step }: SuiteStep) {
    const {
      method,
      path,
      operationId,
      requiresAuth,
      cacheContract,
      idempotencyHeader,
    } = route;
    const definition = {
      ...step,
      route: {
        method,
        path,
        operationId,
        requiresAuth,
        cacheContract,
        idempotencyHeader,
      },
    };
    const key = compactCanonicalJson(definition);
    let index = stepIndexes.get(key);
    if (index === undefined) {
      index = stepDefinitions.length;
      stepIndexes.set(key, index);
      stepDefinitions.push(definition);
    }
    return index;
  }
  const snapshot = {
    stepDefinitions,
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
        steps: flow.steps.map(indexStep),
      })),
    },
  };
  // Round-trip the canonical representation so native bytes and the metadata
  // always agree, including the order of keys in rendered request bodies.
  const canonical: typeof snapshot = JSON.parse(compactCanonicalJson(snapshot));
  const parsed = validateSuiteManifest(canonical);
  return { canonical, parsed };
}

export function renderAcceptanceSuite(
  projection: SuiteProjection,
  {
    indexContext,
  }: {
    readonly indexContext?: BrunoIndexContext;
  } = {},
): Record<string, string> {
  const { canonical, parsed } = nativeAcceptanceSuite(projection);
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
  const layout = layoutBrunoFlows(brunoProjection.flows);
  const brunoFiles = renderBruno(
    brunoProjection,
    {
      delivery: indexContext?.delivery,
      // Project the final cache contract without repeating it in the execution manifest.
      cacheByPath: new Map(
        (
          indexContext?.delivery?.routes ??
          projection.flows.flatMap(({ steps }) =>
            steps.map(({ route }) => route),
          )
        )
          .filter(
            ({ method, cacheContract }) => method === 'GET' && cacheContract,
          )
          .map(({ path, cacheContract }) => [path, cacheContract]),
      ),
    },
    layout,
  );
  return {
    ...brunoFiles,
    ...renderBrunoContractIndex(
      brunoProjection,
      indexContext,
      brunoFiles,
      layout,
    ),
    [suiteManifest]: `${manifestJson(canonical)}\n`,
  };
}
