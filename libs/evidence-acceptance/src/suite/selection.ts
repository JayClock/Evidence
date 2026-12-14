import {
  compactCanonicalJson,
  digestBytes,
  equalJsonData,
} from '@evidence/schema';
import picomatch from 'picomatch';
import type {
  AcceptanceTier,
  DerivedRule,
  SuiteFlow,
  SuiteProjection,
} from '@evidence/acceptance-compiler';

export type AcceptanceGate = 'regression' | 'dod';
export interface SuiteSelection {
  readonly gate?: AcceptanceGate;
  /** Flow ID substring, or * / ? glob. Always selects whole flows. */
  readonly filter?: string;
  /** Isolate one flow when replaying against its own fixture. */
  readonly exactFlowId?: string;
  readonly tags?: readonly string[];
  readonly tiers?: readonly AcceptanceTier[];
  readonly rules?: readonly DerivedRule[];
  readonly baseline?: SuiteProjection;
}

/** Strip annotations only at schema nodes, never from property names or const data. */
function validationSchema(value: unknown): unknown {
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
export function fingerprintFlow(
  flow: SuiteFlow,
  responseSchemas?: SuiteProjection['responseSchemas'],
): string {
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
      requiresAuth: step.route.requiresAuth,
      omitAuth: step.omitAuth,
      actorSlot: step.actorSlot,
      conditionalGet: step.conditionalGet,
      ifMatchFrom: step.ifMatchFrom && indexes.get(step.ifMatchFrom),
      staleIfMatch: step.staleIfMatch,
      expectedAllow: step.expectedAllow,
      cacheContract: step.route.cacheContract,
      idempotencyHeader: step.route.idempotencyHeader,
      idempotencyMode: step.idempotencyMode,
      idempotencyConflictInputs: step.idempotencyConflictInputs,
      idempotencyInitialStatus: step.idempotencyInitialStatus,
      raceCount: step.raceCount,
      status: step.status,
      requiresLocation: step.requiresLocation,
      generatedId: step.generatedId,
      requiredLinkRels: [...step.requiredLinkRels].sort(),
      forbiddenLinkRels: [...(step.forbiddenLinkRels ?? [])].sort(),
      asyncPoll: asyncPoll && {
        ...asyncPoll,
        requiredLinkRels: [...asyncPoll.requiredLinkRels].sort(),
        forbiddenLinkRels: [...(asyncPoll.forbiddenLinkRels ?? [])].sort(),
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
      responseSchema: validationSchema(
        step.responseSchemaRef === undefined
          ? undefined
          : responseSchemas?.[step.responseSchemaRef],
      ),
    };
  });
  return digestBytes(
    compactCanonicalJson({ origin: flow.origin, domainSeeds, steps }),
  );
}

function indexFlows(projection: SuiteProjection): Map<string, SuiteFlow> {
  const indexed = new Map<string, SuiteFlow>();
  for (const flow of projection.flows) {
    if (indexed.has(flow.id))
      throw new Error(`Ambiguous duplicate flow ID: ${flow.id}`);
    indexed.set(flow.id, flow);
  }
  return indexed;
}

/** Select whole flows before execution; their inherited steps are already inlined. */
export function selectAcceptanceFlows(
  current: SuiteProjection,
  options: SuiteSelection,
  parents?: ReadonlyMap<string, string | undefined>,
): SuiteProjection {
  const { baseline, gate, filter, tags, tiers, rules } = options;
  const source = gate === 'regression' && baseline ? baseline : current;
  const currentById = indexFlows(current);
  const previous = baseline && indexFlows(baseline);
  const changed = new Set<string>();
  const matches =
    filter === undefined
      ? undefined
      : /[?*]/.test(filter)
        ? picomatch(filter, {
            dot: true,
            bash: true,
            nobrace: true,
            noextglob: true,
            nonegate: true,
          })
        : (name: string) => name.includes(filter);
  const selected = source.flows.filter((flow) => {
    if (options.exactFlowId !== undefined && options.exactFlowId !== flow.id)
      return false;
    if (matches && !matches(flow.id)) return false;
    if (tags?.some((tag) => !flow.tags?.includes(tag))) return false;
    if (tiers?.length && !tiers.includes(flow.tier)) return false;
    if (
      rules?.length &&
      (!flow.derivation || !rules.includes(flow.derivation.rule))
    )
      return false;
    if (!gate || (gate === 'regression' && previous)) return true;
    if (gate === 'dod' && previous) {
      const prior = previous.get(flow.id);
      if (
        !prior ||
        !equalJsonData(source.execution.auth, baseline.execution.auth) ||
        source.execution.curieHrefTemplate !==
          baseline.execution.curieHrefTemplate ||
        source.execution.acceptance.clockHeader !==
          baseline.execution.acceptance.clockHeader ||
        fingerprintFlow(flow, source.responseSchemas) !==
          fingerprintFlow(prior, baseline?.responseSchemas)
      ) {
        changed.add(flow.id);
        return true;
      }
    }
    return flow.tags?.includes(gate) ?? false;
  });
  const namedSelection =
    options.exactFlowId !== undefined ||
    filter !== undefined ||
    tags?.length ||
    rules?.length;
  const optionalStage =
    tiers?.length &&
    (!gate ||
      baseline ||
      source.flows.some(({ tags }) => tags?.includes(gate)));
  if (
    !selected.length &&
    (namedSelection || (!optionalStage && !(gate === 'dod' && baseline)))
  )
    throw new Error(
      'No acceptance flows selected; check baseline, --filter, --tag, --tier or --rule (gates without baseline require explicit gate tags)',
    );

  if (!changed.size) return { ...source, flows: structuredClone(selected) };
  const flows = [];
  for (const { tier } of source.stages) {
    const stage = selected.filter((flow) => flow.tier === tier);
    const priority = new Set(changed);
    // Keep selected ancestors ahead even when an intermediate flow is filtered out.
    for (const flow of stage) {
      if (!changed.has(flow.id)) continue;
      let parent = flow.parentFlowId;
      while (parent !== undefined && !priority.has(parent)) {
        priority.add(parent);
        parent = parents
          ? parents.get(parent)
          : currentById.get(parent)?.parentFlowId;
      }
    }
    flows.push(
      ...stage.filter((flow) => priority.has(flow.id)),
      ...stage.filter((flow) => !priority.has(flow.id)),
    );
  }
  return { ...source, flows: structuredClone(flows) };
}
