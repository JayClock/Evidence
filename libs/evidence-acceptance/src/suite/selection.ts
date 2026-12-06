import { createHash } from 'node:crypto';
import type { SuiteFlow, SuiteProjection } from '../compiler/types.js';

export type AcceptanceGate = 'regression' | 'dod';
interface FlowFilters {
  readonly gate?: AcceptanceGate;
  /** Flow ID substring, or * / ? glob. Always selects whole flows. */
  readonly filter?: string;
  readonly tags?: readonly string[];
}
export interface SuiteSelection extends FlowFilters {
  readonly baseline?: SuiteProjection;
}

export const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, item: unknown) =>
    item && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(
          Object.entries(item).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
        )
      : item,
  );

/** Strip annotations only at schema nodes, never from property names or const data. */
export function validationSchema(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(
        ([key]) =>
          ![
            'examples',
            'example',
            'description',
            'title',
            '$comment',
            'deprecated',
            'default',
            'readOnly',
            'writeOnly',
          ].includes(key) && !key.startsWith('x-'),
      )
      .map(([key, item]) => {
        if (
          [
            'properties',
            'patternProperties',
            '$defs',
            'definitions',
            'dependentSchemas',
          ].includes(key) &&
          item &&
          typeof item === 'object'
        )
          return [
            key,
            Object.fromEntries(
              Object.entries(item).map(([name, schema]) => [
                name,
                validationSchema(schema),
              ]),
            ),
          ];
        if (
          ['allOf', 'anyOf', 'oneOf', 'prefixItems'].includes(key) &&
          Array.isArray(item)
        )
          return [key, item.map(validationSchema)];
        if (
          [
            'items',
            'additionalProperties',
            'unevaluatedProperties',
            'unevaluatedItems',
            'contains',
            'not',
            'if',
            'then',
            'else',
            'propertyNames',
            'contentSchema',
          ].includes(key)
        )
          return [key, validationSchema(item)];
        return [key, item];
      }),
  );
}

/** Wire semantics only: a variable name is replaced by its producer and JSONPath. */
export function fingerprintFlow(flow: SuiteFlow): string {
  const captures = new Map<string, { producer: number; path: string }>();
  const indexes = new Map(flow.steps.map(({ ref }, index) => [ref, index]));
  const seedIndexes = new Map(
    flow.domainSeeds.map(({ ref }, index) => [
      ref,
      index - flow.domainSeeds.length,
    ]),
  );
  const domainSeeds = flow.domainSeeds.map(
    ({ ref, entityRef, path, values, dependsOn, captures: seedCaptures }) => {
      for (const [variable, path] of Object.entries(seedCaptures))
        captures.set(variable, { producer: seedIndexes.get(ref)!, path });
      return {
        entityRef,
        path,
        values,
        dependsOn: dependsOn.map((ref) => seedIndexes.get(ref)).sort(),
      };
    },
  );
  for (const [producer, step] of flow.steps.entries())
    for (const [variable, path] of Object.entries(step.captures))
      captures.set(variable, { producer, path });
  const bindings = (
    parameters: Record<string, string> | undefined,
    ref: string,
  ) =>
    Object.fromEntries(
      Object.entries(parameters ?? {}).map(([name, variable]) => {
        const binding = captures.get(variable);
        if (!binding)
          throw new Error(`Missing capture for '${name}' in ${ref}`);
        return [name, binding];
      }),
    );
  const steps = flow.steps.map((step) => {
    const { navigation, asyncPoll } = step;
    return {
      contextRef: step.contextRef,

      method: step.route.method,
      path: step.route.path,
      bindings: bindings(step.parameters, step.ref),
      navigation:
        navigation.kind === 'entry'
          ? navigation
          : {
              ...navigation,
              fromStepRef: indexes.get(navigation.fromStepRef),
            },
      dependencies: step.dependencies
        .map((ref) => indexes.get(ref) ?? seedIndexes.get(ref))
        .sort(),
      asOf: step.asOf,
      actingRoleRef: step.actingRoleRef,
      status: step.status,
      requiresLocation: step.requiresLocation,
      generatedId: step.generatedId,
      requiredLinkRels: [...step.requiredLinkRels].sort(),
      requiredTemplateKeys: [...(step.requiredTemplateKeys ?? [])].sort(),
      asyncPoll: asyncPoll && {
        ...asyncPoll,
        requiredLinkRels: [...asyncPoll.requiredLinkRels].sort(),
        requiredTemplateKeys: [
          ...(asyncPoll.requiredTemplateKeys ?? []),
        ].sort(),
        results: asyncPoll.results.map((result) => ({
          ...result,
          afterStepRef: indexes.get(result.afterStepRef),
          parameters: bindings(result.parameters, step.ref),
        })),
      },
      inputs: step.inputs,
      assertions: step.assertions,
      ...(step.capabilityResults && {
        capabilityResults: step.capabilityResults,
      }),
      responseSchema: validationSchema(step.responseSchema),
    };
  });
  return createHash('sha256')
    .update(canonical({ origin: flow.origin, domainSeeds, steps }))
    .digest('hex');
}

function matches(name: string, pattern: string): boolean {
  if (!/[?*]/.test(pattern)) return name.includes(pattern);
  const expression = pattern
    .split(/([?*])/)
    .map((part) =>
      part === '*'
        ? '.*'
        : part === '?'
          ? '.'
          : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    )
    .join('');
  return new RegExp(`^${expression}$`).test(name);
}

export interface SelectableFlow<T> {
  readonly name: string;
  readonly tags: () => readonly string[];
  readonly fingerprint: () => string;
  readonly value: T;
}

/** Select whole flows before rendering to a runner-specific format. */
function selectFlows<T>(
  current: readonly SelectableFlow<T>[],
  baseline: readonly SelectableFlow<T>[] | undefined,
  options: FlowFilters,
): T[] {
  const { gate, filter } = options;
  const byName = (flows: readonly SelectableFlow<T>[]) => {
    const result = new Map<string, SelectableFlow<T>>();
    for (const flow of flows) {
      if (result.has(flow.name))
        throw new Error(`Ambiguous duplicate flow name: ${flow.name}`);
      result.set(flow.name, flow);
    }
    return result;
  };
  byName(current);
  const previous = baseline && byName(baseline);
  const source = gate === 'regression' && baseline ? baseline : current;
  const selected = source.filter((flow) => {
    const tags = flow.tags();
    if (filter !== undefined && !matches(flow.name, filter)) return false;
    if (options.tags?.some((tag) => !tags.includes(tag))) return false;
    if (!gate) return true;
    if (!previous) return tags.includes(gate);
    if (gate === 'regression') return true;
    const prior = previous.get(flow.name);
    return !prior || flow.fingerprint() !== prior.fingerprint();
  });
  if (
    selected.length === 0 &&
    !(gate === 'dod' && baseline && !filter && !options.tags?.length)
  )
    throw new Error(
      'No acceptance flows selected; check baseline, --filter or --tag (gates without baseline require explicit gate tags)',
    );
  return selected.map(({ value }) => value);
}

export function selectAcceptanceFlows(
  current: SuiteProjection,
  options: SuiteSelection,
): SuiteProjection {
  const { baseline, gate } = options;
  const entries = (projection: SuiteProjection) =>
    projection.flows.map((flow) => ({
      name: flow.id,
      tags: () => [
        `flow:${flow.id}`,
        `origin:${flow.origin}`,
        ...(flow.tags ?? []),
      ],
      fingerprint: () =>
        `${projection.hypermediaFormat}:${fingerprintFlow(flow)}`,
      value: flow,
    }));
  const flows = selectFlows(
    entries(current),
    baseline && entries(baseline),
    options,
  );
  const source = gate === 'regression' && baseline ? baseline : current;
  return { ...source, flows: structuredClone(flows) };
}
