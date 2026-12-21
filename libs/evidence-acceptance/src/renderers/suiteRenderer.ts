import {
  bindDefaultProduct,
  type AcceptancePlan,
  type AcceptancePlanSource,
  type CompiledAcceptancePlan,
  type SuiteProjection,
  type SuiteStep,
} from '@evidence/acceptance-compiler';
import { suiteManifest, validateSuiteManifest } from '../suite/schema.js';
import { compactCanonicalJson } from '@evidence/schema';
import { renderBrunoPlan } from '../extensions.js';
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

export function renderAcceptanceManifest(projection: SuiteProjection): string {
  const { canonical } = nativeAcceptanceSuite(projection);
  return `${manifestJson(canonical)}\n`;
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
  return renderPlan(input, indexContext, expectedSource);
}

export function renderCompiledAcceptancePlan(
  input: CompiledAcceptancePlan,
  indexContext?: BrunoIndexContext,
): Record<string, string> {
  return renderPlan(input, indexContext);
}

const renderLegacyIndex = bindDefaultProduct(
  'export',
  'implementation.legacy-index',
  'acceptance.renderBrunoContractIndex',
  renderBrunoContractIndex,
);

function assemblePlanFiles(
  input: AcceptancePlan | CompiledAcceptancePlan,
  indexContext: BrunoIndexContext | undefined,
  expectedSource?: AcceptancePlanSource,
): Record<string, string> {
  const { suite, result, layout } = renderBrunoPlan(
    input,
    indexContext?.delivery,
    expectedSource,
  );
  const brunoFiles = result.data.files;
  return {
    ...brunoFiles,
    ...renderLegacyIndex(
      suite,
      indexContext,
      brunoFiles,
      layout,
      result.data.binding.data.gates,
    ),
    [suiteManifest]: `${manifestJson(canonicalNativeSuite(suite))}\n`,
  };
}

const renderPlan = bindDefaultProduct(
  'export',
  'acceptance.indexed-suite',
  'acceptance.renderCompiledAcceptancePlan',
  assemblePlanFiles,
);
