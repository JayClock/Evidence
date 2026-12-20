import {
  AcceptancePlanError,
  consumeAcceptancePlan,
  readCompiledAcceptancePlan,
  type AcceptancePlan,
  type AcceptancePlanSource,
  type CompiledAcceptancePlan,
  type SuiteProjection,
  type SuiteStep,
} from '@evidence/acceptance-compiler';
import { suiteManifest, validateSuiteManifest } from '../suite/schema.js';
import { validatePlanOpenApi } from '../suite/planOpenApi.js';
import { compactCanonicalJson } from '@evidence/schema';
import { layoutBrunoFlows, renderBruno } from './bruno/brunoRenderer.js';
import { brunoProjectionOf } from './bruno/brunoProjection.js';
import { renderBrunoPlan } from './bruno/brunoToolBinding.js';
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

/** The executable manifest omits UI-only route fields. */
function canonicalNativeSuite(projection: SuiteProjection): object {
  if (!projection.flows.length)
    throw new Error(
      'Cannot render an indexed acceptance manifest without executable flows',
    );
  const stepDefinitions: SuiteStep[] = [];
  const stepIndexes = new Map<string, number>();
  function indexStep({
    route,
    provenance: _origin,
    ...step
  }: SuiteStep & { provenance?: unknown }) {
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
      flows: projection.flows.map(({ steps, ...flow }) => {
        const { dependsOnFlows: _dependencies, ...metadata } =
          flow as typeof flow & { dependsOnFlows?: unknown };
        return { ...metadata, steps: steps.map(indexStep) };
      }),
    },
  };
  // Round-trip the canonical representation so native bytes and the metadata
  // always agree, including the order of keys in rendered request bodies.
  return JSON.parse(compactCanonicalJson(snapshot));
}

export function nativeAcceptanceSuite(projection: SuiteProjection): {
  canonical: object;
  parsed: SuiteProjection;
} {
  const canonical = canonicalNativeSuite(projection);
  return { canonical, parsed: validateSuiteManifest(canonical) };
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
  return renderSuiteFiles(parsed, canonical, indexContext, projection);
}

/** Render both existing formats from the validated domain plan. Bruno consumes
 * the executable view of that plan directly, before native disk indexing. */
export function renderAcceptancePlan(
  input: AcceptancePlan,
  {
    indexContext,
    expectedSource,
  }: {
    readonly indexContext?: BrunoIndexContext;
    readonly expectedSource?: AcceptancePlanSource;
  } = {},
): Record<string, string> {
  return renderPlan(consumeAcceptancePlan(input, expectedSource), indexContext);
}

export function renderCompiledAcceptancePlan(
  input: CompiledAcceptancePlan,
  indexContext?: BrunoIndexContext,
): Record<string, string> {
  return renderPlan(readCompiledAcceptancePlan(input), indexContext);
}

function renderPlan(
  {
    plan,
    suite,
  }: { readonly plan: AcceptancePlan; readonly suite: SuiteProjection },
  indexContext: BrunoIndexContext | undefined,
): Record<string, string> {
  const indexedModel = indexContext?.delivery?.digests?.model;
  if (indexedModel && plan.source.modelDigest !== indexedModel)
    throw new AcceptancePlanError(
      'SNAPSHOT',
      'Bruno index does not match the plan model',
    );
  if (indexContext?.delivery)
    validatePlanOpenApi(plan, indexContext.delivery.openapi);
  const { result, projection, layout } = renderBrunoPlan(
    plan,
    suite,
    indexContext?.delivery,
  );
  return suiteFiles(
    canonicalNativeSuite(suite),
    indexContext,
    projection,
    result.data.files,
    layout,
  );
}

function renderSuiteFiles(
  projection: SuiteProjection,
  canonical: object,
  indexContext: BrunoIndexContext | undefined,
  cacheProjection = projection,
): Record<string, string> {
  const brunoProjection = brunoProjectionOf(projection);
  const layout = layoutBrunoFlows(brunoProjection.flows);
  const brunoFiles = renderBruno(
    brunoProjection,
    {
      delivery: indexContext?.delivery,
      // Project the final cache contract without repeating it in the execution manifest.
      cacheByPath: new Map(
        (
          indexContext?.delivery?.routes ??
          cacheProjection.flows.flatMap(({ steps }) =>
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
  return suiteFiles(
    canonical,
    indexContext,
    brunoProjection,
    brunoFiles,
    layout,
  );
}

function suiteFiles(
  canonical: object,
  indexContext: BrunoIndexContext | undefined,
  brunoProjection: SuiteProjection,
  brunoFiles: Readonly<Record<string, string>>,
  layout: Parameters<typeof renderBrunoContractIndex>[3],
): Record<string, string> {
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
