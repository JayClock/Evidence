import {
  HTTP_VALUE_SCHEMAS,
  type WorkspaceAcceptanceConfig,
} from '@evidence/delivery-contracts';
import {
  equalJsonData,
  isAttributeSourceReference,
  isValueType,
  type StoryStepAST,
  type RuleAST,
} from '@evidence/schema';
import {
  deriveStoryStepInputs,
  storyStepObservations,
  validateStoryStepValues,
  type StoryStepValueIssue,
  type StoryCallFrame,
  indexStoryBindings,
  storyStepInstanceId,
  type DomainGraph,
  type RuleExecutionOutcome,
  type StoryBindingDiagnostic,
  type StoryStateChangeObservation,
} from '@evidence/model-core';
import {
  deriveExampleValues,
  exampleCapabilityResults,
  readResponsePath,
  type FulfillmentRuntime,
  type RequestTransition,
} from '@evidence/fulfillment';
import {
  bindRuntimeHypermedia,
  type BoundStoryFlow,
  type BoundStoryStep,
  type DeliveryRoute,
  type HypermediaGraph,
} from '@evidence/api/delivery';
import { domainSeedResourceId, expandPath } from './pathValues.js';
import { requirementsOf } from './hypermediaRequirements.js';
import { bindCompiledExample } from './compiledExamples.js';
import { collectCapabilityStateChanges } from './storyStateChanges.js';
import type {
  AcceptanceFlow,
  AcceptanceStep,
  AsyncPollResult,
  CompiledExample,
  DomainSeed,
} from './types.js';

interface CausalFact {
  instanceId: string;
  entityRef: string;
  parentRefs: readonly string[];
  values: Record<string, unknown>;
  order: number;
}

interface Case {
  ref: string;
  source: Pick<
    BoundStoryStep['source'],
    | 'values'
    | 'pathParameters'
    | 'expect'
    | 'actorRef'
    | 'instanceLabel'
    | 'storyId'
    | 'id'
    | 'origin'
    | 'prerequisiteAlias'
    | 'callStack'
  > & { asOf: string };
  status: number;
  route: DeliveryRoute;
  dependencies: string[];
}

export type StoryReadinessGapKind =
  | 'invalid_model_dependency'
  | 'missing_as_of'
  | 'unbound_route'
  | 'missing_causal_dependency'
  | 'missing_required_input'
  | 'missing_required_observation'
  | 'invalid_example_attribute'
  | 'unresolvable_derivation'
  | 'rule_failure';

export interface AcceptanceRuleFailure {
  ruleId: string;
  values?: { actual: unknown; expected: unknown };
}

export class AcceptanceCompileError extends Error {
  constructor(
    readonly ref: string,
    readonly reason: string,
    readonly kind: StoryReadinessGapKind,
    readonly fieldName?: string,
    readonly callStack?: readonly StoryCallFrame[],
    readonly ruleFailure?: AcceptanceRuleFailure,
    readonly bindingDiagnostic?: StoryBindingDiagnostic,
  ) {
    const calls = callStack
      ?.map(({ parentStoryId, slotStepId }) => `${parentStoryId}#${slotStepId}`)
      .join(' > ');
    super(`ACCEPTANCE_INVALID: ${ref}${calls ? ` (${calls})` : ''}: ${reason}`);
  }
}

export const compilerFail = (
  ref: string,
  message: string,
  kind: StoryReadinessGapKind = 'unbound_route',
  fieldName?: string,
): never => {
  throw new AcceptanceCompileError(ref, message, kind, fieldName);
};

export function storyStepValueGap(
  kind: StoryStepValueIssue['kind'],
): StoryReadinessGapKind {
  return kind === 'missing-observation'
    ? 'missing_required_observation'
    : kind === 'missing'
      ? 'missing_required_input'
      : 'invalid_example_attribute';
}

function httpValueIssue(
  values: Readonly<Record<string, unknown>>,
  fields: DeliveryRoute['fields'],
  direction: 'request' | 'response',
): StoryStepValueIssue | undefined {
  for (const { name, valueType } of fields) {
    if (!Object.hasOwn(values, name)) continue;
    const type = isValueType(valueType) ? valueType : 'string';
    if (!HTTP_VALUE_SCHEMAS[type].safeParse(values[name]).success)
      return {
        kind: 'invalid',
        name,
        message: `HTTP ${direction} field '${name}' cannot represent this ${type} example`,
      };
  }
  return undefined;
}

function requireHttpValues(
  ref: string,
  values: Readonly<Record<string, unknown>>,
  fields: DeliveryRoute['fields'],
  direction: 'request' | 'response',
): void {
  const issue = httpValueIssue(values, fields, direction);
  if (issue)
    compilerFail(ref, issue.message, 'invalid_example_attribute', issue.name);
}

export function storyStepValueIssues(
  graph: DomainGraph,
  entityRef: string,
  values: StoryStepAST['values'],
  http?: Pick<BoundStoryStep, 'route' | 'expectedStatus'>,
): StoryStepValueIssue[] {
  const entity = graph.getEntity(entityRef);
  if (!entity) return [];
  const issues = validateStoryStepValues(
    deriveStoryStepInputs(entity, graph.rules(), graph.outgoing(entityRef), {
      get: graph.getEntity,
    }),
    values,
    storyStepObservations(entity, graph.rules(), graph),
  );
  if (http?.route) {
    const { route, expectedStatus } = http;
    const requestIssue =
      route.method === 'GET'
        ? undefined
        : httpValueIssue(values, route.fields, 'request');
    const transportIssue =
      requestIssue ??
      (hasRepresentation(expectedStatus)
        ? httpValueIssue(values, route.outputFields, 'response')
        : undefined);
    if (
      transportIssue &&
      !issues.some(({ name }) => name === transportIssue.name)
    )
      issues.push(transportIssue);
  }
  return issues;
}

export function resolveDerivationRule(
  graph: Pick<DomainGraph, 'getRule'>,
  route: DeliveryRoute,
  field: DeliveryRoute['derived'][number],
): RuleAST | undefined {
  const rule =
    field.ruleRef === undefined ? undefined : graph.getRule(field.ruleRef);
  return rule?.kind === 'derivation' &&
    rule.target?.entityRef === route.entityRef &&
    rule.target.attribute === field.name
    ? rule
    : undefined;
}

const fieldPath = (name: string): string => `$[${JSON.stringify(name)}]`;

const hasRepresentation = (status: number): boolean =>
  [200, 201, 202].includes(status);

export const acceptanceDependenciesOf = (
  source: BoundStoryStep['source'] | BoundStoryFlow['fixtures'][number],
): string[] => [
  ...new Set([
    ...('basedOn' in source ? source.basedOn : source.dependsOn),
    ...Object.values(source.pathParameters ?? {}).map(({ stepRef }) => stepRef),
  ]),
];

export function projectStory(...args: Parameters<typeof projectStoryInternal>) {
  try {
    return projectStoryInternal(...args);
  } catch (error) {
    if (error instanceof AcceptanceCompileError) {
      const calls = args[1].steps.find(
        ({ ref }) => ref === error.ref,
      )?.callStack;
      if (calls)
        throw new AcceptanceCompileError(
          error.ref,
          error.reason,
          error.kind,
          error.fieldName,
          calls,
          error.ruleFailure,
          error.bindingDiagnostic,
        );
    }
    throw error;
  }
}

function projectStoryInternal(
  graph: DomainGraph,
  story: BoundStoryFlow,
  runtime: FulfillmentRuntime,
  tags: readonly string[] | undefined,
  responseSchemaOf: (entityKey: string) => string | undefined,
  navigationOf: (routeId: string) => HypermediaGraph,
  routes: readonly DeliveryRoute[],
  readRoutes: ReadonlyMap<string, DeliveryRoute>,
  seedRoutes: ReadonlyMap<string, DeliveryRoute>,
  asyncPoll: WorkspaceAcceptanceConfig['asyncPoll'],
  includeStoryStateChanges = false,
): {
  flow: AcceptanceFlow;
  examples: ReadonlyMap<string, CompiledExample>;
  stateChanges?: ReadonlyMap<string, readonly StoryStateChangeObservation[]>;
} {
  const examples = new Map<string, CompiledExample>();
  const stateChanges = includeStoryStateChanges
    ? new Map<string, StoryStateChangeObservation[]>()
    : undefined;
  const requestProducers = includeStoryStateChanges
    ? new Map<string, { stepRef: string; entityRef: string }>()
    : undefined;
  const cases = new Map<string, Case>();
  for (const {
    source,
    ref,
    route,
    bindingError,
    expectedStatus,
  } of story.steps) {
    if (!route) return compilerFail(ref, bindingError!);
    if (!source.asOf)
      return compilerFail(
        ref,
        'business clock (asOf) is required',
        'missing_as_of',
      );
    if (cases.has(ref)) return compilerFail(ref, 'duplicate story occurrence');
    cases.set(ref, {
      ref,
      route,
      source: { ...source, asOf: source.asOf },
      dependencies: acceptanceDependenciesOf(source),
      status: expectedStatus,
    });
  }
  const facts = new Map<string, CausalFact>();
  const steps = new Map<string, AcceptanceStep>();
  const seeds = new Map<string, DomainSeed>();
  const fixtureOrigins = new Map<
    string,
    NonNullable<AcceptanceStep['provenance']>
  >();
  const flow: AcceptanceFlow = {
    id: story.storyId,
    origin: 'authored',
    storyKind: story.kind,
    tier: 'happy',
    primaryContextRef: story.primaryContextRef,
    ...(story.forkedFrom && { parentFlowId: story.forkedFrom.storyId }),
    ...(tags && { tags: [...tags] }),
    domainSeeds: [],
    steps: [],
  };
  const ancestors = (dependencies: readonly string[]): string[] => {
    const found = new Set<string>();
    const walk = (ref: string): void => {
      if (found.has(ref)) return;
      found.add(ref);
      const source = cases.get(ref)?.dependencies ?? seeds.get(ref)?.dependsOn;
      if (!source)
        return compilerFail(
          ref,
          'missing causal dependency',
          'missing_causal_dependency',
        );
      source.forEach(walk);
    };
    dependencies.forEach(walk);
    return [...found];
  };
  const entityOf = (ref: string) =>
    cases.get(ref)?.route.entityRef ?? seeds.get(ref)?.entityRef;
  const capture = (
    source: AcceptanceStep | DomainSeed,
    path: string,
  ): string => {
    const match = Object.entries(source.captures).find(
      ([, value]) => value === path,
    );
    if (match) return match[0];
    const prefix =
      'route' in source
        ? `capture_${flow.steps.indexOf(source) + 1}`
        : `seed_${source.ref}`;
    const variable = `${prefix}_${Object.keys(source.captures).length}`;
    source.captures[variable] = path;
    return variable;
  };
  const emitted = new Map<string, string>();
  const diagnose = (
    ref: string,
    route: DeliveryRoute,
    options: {
      binding?: RuleExecutionOutcome['bindingError'];
      currentInstanceId?: string;
      unboundPathParameter?: string;
    },
  ) => {
    if (!options.binding && !options.unboundPathParameter) return;
    const source = story.steps.find((step) => step.ref === ref)!.source;
    return indexStoryBindings(graph, {
      flowId: story.storyId,
      journey: story.journey,
      fixtures: story.fixtures,
      steps: story.steps.map(({ source }) => source),
    }).diagnose(source, { route, instances: emitted, ...options });
  };
  for (const source of story.fixtures) {
    const { ref, workObjectRef: entityRef, values } = source;
    if (seeds.has(ref) || cases.has(ref))
      return compilerFail(ref, 'duplicate seed or story occurrence');
    const route = seedRoutes.get(entityRef);
    const bindings = Object.entries(source.pathParameters ?? {});
    const dependsOn = acceptanceDependenciesOf(source);
    try {
      const upstream = ancestors(dependsOn);
      const parameters = new Map<string, unknown>();
      for (const [name, binding] of bindings) {
        if (!route?.path.includes(`{${name}}`))
          throw new Error(`unknown path parameter '${name}'`);
        const seed = seeds.get(binding.stepRef);
        if (!seed || seed.entityRef !== route.parameterEntityRefs[name])
          throw new Error(
            `path parameter '${name}' needs a seed of the addressed resource`,
          );
        parameters.set(name, readResponsePath(seed.values, binding.jsonpath));
      }
      for (const [, name] of route?.path.matchAll(/\{([^{}]+)\}/g) ?? []) {
        if (parameters.has(name!)) continue;
        const owner = route?.parameterEntityRefs[name!];
        const matching = upstream.filter((prior) => entityOf(prior) === owner);
        if (owner === entityRef)
          parameters.set(name!, domainSeedResourceId(ref, values));
        else if (matching.length === 1) {
          const parent = seeds.get(matching[0]!)!;
          parameters.set(
            name!,
            domainSeedResourceId(parent.ref, parent.values),
          );
        }
      }
      const path = route ? expandPath(route.path, parameters) : null;
      const instanceId = domainSeedResourceId(ref, values);
      const parentRefs = dependsOn.map(
        (dependency) => emitted.get(dependency)!,
      );
      runtime.seedDomainFact({ instanceId, entityRef, parentRefs, values });
      emitted.set(ref, instanceId);
      facts.set(instanceId, {
        instanceId,
        entityRef,
        parentRefs,
        values,
        order: facts.size,
      });
      seeds.set(ref, { ref, entityRef, path, dependsOn, values, captures: {} });
      fixtureOrigins.set(ref, {
        kind: 'fixture',
        storyId: source.storyId,
        stepRef: source.id,
        sourceKind: source.origin,
        journeyId: story.journey ? story.storyId : undefined,
        prerequisiteAlias: source.prerequisiteAlias,
        callStack: source.callStack,
        purpose: 'preflight',
      });
    } catch (error) {
      compilerFail(ref, error instanceof Error ? error.message : String(error));
    }
  }
  flow.domainSeeds = [...seeds.values()];
  for (const seed of flow.domainSeeds) {
    const route = readRoutes.get(seed.entityRef);
    if (!route || !seed.path) continue;
    const consumer =
      [...cases.values()].find(({ dependencies }) =>
        ancestors(dependencies).includes(seed.ref),
      ) ?? cases.values().next().value;
    if (!consumer) continue;
    requireHttpValues(seed.ref, seed.values, route.outputFields, 'response');
    const role = consumer.source.actorRef;
    const step: AcceptanceStep = {
      stepKind: 'domain_read',
      ref: seed.ref,
      provenance: fixtureOrigins.get(seed.ref)!,
      route,
      contextRef: route.contextRef,
      navigation: { kind: 'entry', path: seed.path },
      dependencies: seed.dependsOn,
      asOf: consumer.source.asOf,
      status: 200,
      actingRoleRef: route.allowedPartyRoleRefs.includes(role)
        ? role
        : (route.allowedPartyRoleRefs[0] ?? role),
      ...(route.requiresAuth === false && { omitAuth: true }),
      requiredLinkRels: [],
      responseSchemaRef: responseSchemaOf(route.entityKey),
      inputs: {},
      parameters: {},
      captures: {},
      assertions: Object.fromEntries(
        Object.entries(seed.values).map(([key, value]) => [
          fieldPath(key),
          value,
        ]),
      ),
    };
    bindCompiledExample(examples, step, seed.values);
    steps.set(seed.ref, step);
    flow.steps.push(step);
    if (seed.values.id !== undefined) capture(step, '$.id');
  }
  const available = new Map<string, HypermediaGraph>();
  const forkRules = new Map(
    graph.document.stories.flatMap((story) =>
      story.forkedFrom?.triggerRuleRef
        ? [[story.id, story.forkedFrom.triggerRuleRef] as const]
        : [],
    ),
  );
  const checkedForks = new Set<string>();
  const pollRequirements = new Map<string, ReturnType<typeof requirementsOf>>();
  const bind = (
    instanceId: string,
    route: DeliveryRoute,
    role: string,
    asOf: string,
  ) =>
    bindRuntimeHypermedia(
      navigationOf(route.id),
      runtime,
      instanceId,
      role,
      asOf,
      { route, routes },
    );
  const canRead = (route: DeliveryRoute, role: string) =>
    route.allowedPartyRoleRefs.length === 0 ||
    route.allowedPartyRoleRefs.includes(role);
  const observe = (
    producer: AcceptanceStep,
    route: DeliveryRoute,
    instanceId: string,
    role: string,
    asOf: string,
    ref: string,
    dependencies: readonly string[],
    provenance: NonNullable<AcceptanceStep['provenance']>,
    assertions: Record<string, unknown> = {},
  ): AcceptanceStep => {
    const navigation = bind(instanceId, route, role, asOf);
    const responseSchemaRef = responseSchemaOf(route.entityKey);
    const step: AcceptanceStep = {
      ref,
      contextRef: route.contextRef,
      route,
      provenance: { purpose: 'follow-up', ...provenance },
      navigation: { kind: 'follow-location', fromStepRef: producer.ref },
      dependencies: [...new Set([...dependencies, producer.ref])],
      actingRoleRef: role,
      asOf,
      status: 200,
      ...requirementsOf(navigation, navigationOf(route.id).affordances),
      ...(responseSchemaRef !== undefined && { responseSchemaRef }),
      inputs: {},
      assertions,
      parameters: {},
      captures: {},
    };
    for (const [, name] of route.path.matchAll(/\{([^{}]+)\}/g)) {
      if (route.parameterEntityRefs[name!] === route.entityRef)
        step.parameters[name!] = capture(producer, '$.id');
    }
    const { values, requestState } = runtime.get(instanceId)!;
    requireHttpValues(producer.ref, values, route.outputFields, 'response');
    bindCompiledExample(
      examples,
      step,
      requestState ? { ...values, requestState } : values,
    );
    emitted.set(ref, instanceId);
    available.set(ref, navigation);
    flow.steps.push(step);
    return step;
  };
  for (const item of cases.values()) {
    const { ref, route, source: test, status, dependencies } = item;
    const provenance = {
      kind: 'story' as const,
      storyId: test.storyId,
      stepRef: test.id,
      sourceKind: test.origin,
      journeyId: story.journey ? story.storyId : undefined,
      prerequisiteAlias: test.prerequisiteAlias,
      callStack: test.callStack,
    };
    if (!route.responses.some((response) => response.status === status))
      compilerFail(ref, `status ${status} is not declared by ${route.id}`);
    const issue = storyStepValueIssues(graph, route.entityRef, test.values)[0];
    if (issue)
      compilerFail(
        ref,
        issue.message,
        storyStepValueGap(issue.kind),
        issue.name,
      );
    const values = structuredClone(test.values);
    const instanceIdForWrite = storyStepInstanceId(ref, test.values);
    const generatedId =
      route.method === 'POST' && route.serviceIds.length
        ? instanceIdForWrite
        : undefined;
    if (generatedId !== undefined) values.id = generatedId;
    const upstreamRefs = ancestors(dependencies);
    const upstream = upstreamRefs.flatMap((ref) => cases.get(ref) ?? []);
    const parentInstanceIds = dependencies.flatMap(
      (ref) => emitted.get(ref) ?? [],
    );
    const subjectIds = (route.subjectInputs ?? []).flatMap(({ name }) => {
      const value = test.values[name];
      return (Array.isArray(value) ? value : [value]).filter(
        (id): id is string => typeof id === 'string',
      );
    });
    // Like runtime lineage: visit all direct parents before their parents, in
    // the dispatch order. Use emitted instance IDs so aliases do not repeat facts.
    const causalIds = new Set([...parentInstanceIds, ...subjectIds]);
    const causalFacts: CausalFact[] = [];
    for (const id of causalIds) {
      const fact = facts.get(id);
      if (!fact) continue;
      causalFacts.push(fact);
      for (const parent of fact.parentRefs) causalIds.add(parent);
    }
    if (route.method === 'POST') {
      for (const { name } of route.stamped) values[name] = test.asOf;
      for (const field of route.serviceValues) {
        if (field.capability) continue;
        const source = graph.attribute(route.entityRef, field.name)?.source;
        if (!isAttributeSourceReference(source)) continue;
        const inherited = causalFacts.find(
          (fact) => fact.entityRef === source.entityRef,
        )?.values[source.attribute];
        if (inherited === undefined) {
          if (field.required)
            compilerFail(
              ref,
              `missing upstream reference '${source.entityRef}.${source.attribute}' for '${field.name}'`,
              'missing_causal_dependency',
              field.name,
            );
          delete values[field.name];
        }
        if (inherited !== undefined)
          values[field.name] = structuredClone(inherited);
      }
    }
    for (const field of route.derived)
      if (!resolveDerivationRule(graph, route, field))
        compilerFail(
          ref,
          `missing derivation for '${field.name}'`,
          'unresolvable_derivation',
        );
    const derivationFacts = causalFacts
      .filter(({ entityRef }) => entityRef !== route.entityRef)
      .sort((a, b) => a.order - b.order);
    const error = deriveExampleValues(
      graph,
      { entityRef: route.entityRef, emittedAt: test.asOf },
      [
        ...derivationFacts,
        { instanceId: instanceIdForWrite, entityRef: route.entityRef, values },
      ],
      values,
      [],
    );
    if (error)
      throw new AcceptanceCompileError(
        ref,
        `cannot evaluate derivations: ${error.error}`,
        'unresolvable_derivation',
        undefined,
        undefined,
        undefined,
        diagnose(ref, route, {
          binding: error.bindingError,
          currentInstanceId: instanceIdForWrite,
        }),
      );
    const inputs =
      route.method === 'GET'
        ? {}
        : Object.fromEntries(
            route.fields
              .filter((field) => Object.hasOwn(values, field.name))
              .map((field) => [field.name, values[field.name]]),
          );
    requireHttpValues(ref, inputs, route.fields, 'request');
    const assertions: Record<string, unknown> = Object.fromEntries(
      Object.entries(values).map(([name, value]) => [fieldPath(name), value]),
    );
    for (const [path, value] of Object.entries(test.expect ?? {})) {
      if (
        Object.hasOwn(assertions, path) &&
        !equalJsonData(assertions[path], value)
      ) {
        const field = route.derived.find(
          ({ name }) => fieldPath(name) === path,
        );
        const rule = field && resolveDerivationRule(graph, route, field);
        if (rule) {
          throw new AcceptanceCompileError(
            ref,
            `conflicting assertion '${path}'`,
            'rule_failure',
            field.name,
            undefined,
            {
              ruleId: rule.id,
              values: { actual: value, expected: assertions[path] },
            },
          );
        }
        compilerFail(
          ref,
          `conflicting assertion '${path}'`,
          'invalid_example_attribute',
          path,
        );
      }
      assertions[path] = value;
    }
    const clockTransitions = runtime.advanceClock(test.asOf);
    let instanceId = parentInstanceIds.find(
      (id) => runtime.get(id)?.entityRef === route.entityRef,
    );
    const capabilityResults = exampleCapabilityResults(
      route.capabilities,
      values,
    );
    let discovered: AcceptanceStep['navigation'] | undefined;
    let transitionedRequests: RequestTransition[] = [];
    if (route.method === 'POST') {
      const actionOf = (navigation: HypermediaGraph | undefined) =>
        navigation?.affordances.find(
          ({ targetRouteId }) => targetRouteId === route.id,
        );
      const sources = upstream.toSorted(
        (a, b) =>
          Number(dependencies.includes(b.ref)) -
          Number(dependencies.includes(a.ref)),
      );
      const reuse = sources.find((source) => {
        const parent = emitted.get(source.ref);
        const advertised = actionOf(available.get(source.ref));
        return (
          source.source.actorRef === test.actorRef &&
          parent &&
          advertised &&
          actionOf(bind(parent, source.route, test.actorRef, test.asOf))
            ?.target === advertised.target
        );
      });
      let hasReader = false;
      if (reuse) {
        discovered = {
          kind: 'follow-hal',
          fromStepRef: reuse.ref,
          rel: actionOf(available.get(reuse.ref))!.rel,
        };
      } else {
        for (const source of sources) {
          const producer = steps.get(source.ref)!;
          const detail = readRoutes.get(source.route.entityRef);
          const parent = emitted.get(source.ref);
          if (
            !producer.requiresLocation ||
            !detail ||
            !parent ||
            !canRead(detail, test.actorRef)
          )
            continue;
          if (!actionOf(navigationOf(detail.id))) continue;
          hasReader = true;
          const action = actionOf(
            bind(parent, detail, test.actorRef, test.asOf),
          );
          if (!action) continue;
          const state = runtime.get(parent)?.requestState;
          const discovery = observe(
            producer,
            detail,
            parent,
            test.actorRef,
            test.asOf,
            `${ref}#discover`,
            dependencies,
            { ...provenance, purpose: 'discovery' },
            state ? { '$.requestState': state } : {},
          );
          discovered = {
            kind: 'follow-hal',
            fromStepRef: discovery.ref,
            rel: action.rel,
          };
          break;
        }
      }
      const expectedBreachRuleRef =
        route.breachBranch && !checkedForks.has(test.storyId)
          ? forkRules.get(test.storyId)
          : undefined;
      if (route.breachBranch) checkedForks.add(test.storyId);
      const call = runtime.dispatch({
        entityRef: route.entityRef,
        routeId: route.id,
        actingRoleRef: test.actorRef,
        callerInputs: inputs,
        asOf: test.asOf,
        parentInstanceIds,
        injectedInstanceId: instanceIdForWrite,
        injectedCapabilityResults: capabilityResults,
        expectedBreachRuleRef,
      });
      if (!call.ok) {
        const ruleId =
          call.code !== 'state.conflict' ? call.failedRuleRef : undefined;
        const message = `Runtime rejected with ${call.status} ${call.code}: ${call.message}${ruleId ? ` (${call.ruleOutcomes.some(({ error }) => error) ? 'Rule evaluation failed' : 'Rule not satisfied'}: ${ruleId}; asOf ${test.asOf})` : ''}`;
        if (ruleId)
          throw new AcceptanceCompileError(
            ref,
            message,
            'rule_failure',
            undefined,
            undefined,
            { ruleId },
            diagnose(ref, route, {
              binding: call.ruleOutcomes.find(
                ({ bindingError }) => bindingError,
              )?.bindingError,
              currentInstanceId: instanceIdForWrite,
            }),
          );
        return compilerFail(ref, message);
      }
      // An ingress without a readable owner (for example a delegated callback)
      // is an explicit entry. An advertised transition must never fall back to it.
      if (hasReader && !discovered)
        compilerFail(
          ref,
          `no ready HAL action for ${route.id} on an authorized predecessor`,
        );
      instanceId = call.instance.instanceId;
      if (call.instance.requestState)
        requestProducers?.set(instanceId, {
          stepRef: ref,
          entityRef: route.entityRef,
        });
      transitionedRequests = call.transitionedRequests;
    }
    if (stateChanges && requestProducers) {
      const changes: StoryStateChangeObservation[] = [];
      for (const [event, transitions] of [
        ['on_deadline', clockTransitions],
        ['on_emit', transitionedRequests],
      ] as const) {
        for (const transition of transitions) {
          const producer = requestProducers.get(transition.requestInstanceId);
          if (
            !producer ||
            (event === 'on_deadline' &&
              !upstreamRefs.includes(producer.stepRef))
          )
            continue;
          changes.push({
            entityRef: producer.entityRef,
            instanceId: transition.requestInstanceId,
            field: 'requestState',
            before: transition.previousState,
            after: transition.nextState,
            source: {
              kind: 'offline-lifecycle',
              stepRef: ref,
              requestStepRef: producer.stepRef,
              event,
              ruleRefs: transition.matchedRuleRefs,
            },
          });
        }
      }
      if (route.method === 'POST')
        collectCapabilityStateChanges(
          graph,
          ref,
          route.capabilities,
          capabilityResults,
          changes,
        );
      if (changes.length) stateChanges.set(ref, changes);
    }
    const possible = navigationOf(route.id);
    const navigation = instanceId
      ? bind(instanceId, route, test.actorRef, test.asOf)
      : { links: [], affordances: [] };
    const detail = readRoutes.get(route.entityRef);
    if (status === 202 && instanceId && detail)
      pollRequirements.set(
        ref,
        requirementsOf(bind(instanceId, detail, test.actorRef, test.asOf)),
      );
    available.set(ref, navigation);
    if (instanceId) emitted.set(ref, instanceId);
    const responseSchemaRef = responseSchemaOf(route.entityKey);
    const step: AcceptanceStep = {
      ref,
      provenance,
      ...(test.instanceLabel && { instanceLabel: test.instanceLabel }),
      contextRef: route.contextRef,

      route,
      navigation: discovered ?? { kind: 'entry', path: route.path },
      dependencies:
        discovered?.kind === 'follow-hal' &&
        !dependencies.includes(discovered.fromStepRef)
          ? [...dependencies, discovered.fromStepRef]
          : dependencies,
      asOf: test.asOf,
      actingRoleRef: test.actorRef,
      status,
      ...((status === 201 || status === 202) && { requiresLocation: true }),
      ...(generatedId !== undefined && { generatedId }),
      ...(hasRepresentation(status)
        ? requirementsOf(navigation, possible.affordances)
        : { requiredLinkRels: [] }),
      inputs,
      assertions,
      ...(route.capabilities.length > 0 && { capabilityResults }),
      ...(responseSchemaRef !== undefined && { responseSchemaRef }),
      parameters: {},
      captures: {},
    };
    const names = [...route.path.matchAll(/\{([^{}]+)\}/g)].map(
      (match) => match[1]!,
    );
    const sources = new Map<string, string>();
    for (const name of names) {
      let source = test.pathParameters?.[name];
      if (source === undefined) {
        const entityRef = route.parameterEntityRefs[name];
        const candidates = upstreamRefs.filter(
          (ref) => entityOf(ref) === entityRef,
        );
        if (candidates.length !== 1) continue;
        const [candidate] = candidates;
        if (
          !(
            seeds.get(candidate!)?.values.id !== undefined ||
            cases
              .get(candidate!)
              ?.route.outputFields.some(({ name }) => name === 'id')
          )
        )
          continue;
        source = { stepRef: candidate!, jsonpath: '$.id' };
      }
      const seed = seeds.get(source.stepRef);
      if (seed) {
        try {
          expandPath(
            `{${name}}`,
            new Map([[name, readResponsePath(seed.values, source.jsonpath)]]),
          );
        } catch (error) {
          compilerFail(
            ref,
            `invalid domain seed capture '${source.stepRef}${source.jsonpath}': ${String(error)}`,
            'missing_causal_dependency',
            name,
          );
        }
      }
      const producer = steps.get(source.stepRef) ?? seed;
      if (producer === undefined)
        compilerFail(
          ref,
          `capture source '${source.stepRef}' is not a domain seed or an earlier step`,
          'missing_causal_dependency',
          name,
        );
      step.parameters[name] = capture(producer!, source.jsonpath);
      sources.set(name, source.stepRef);
    }
    if (route.method === 'GET' && route.path === route.itemPath) {
      const itemParameter = names.find(
        (name) => route.parameterEntityRefs[name] === route.entityRef,
      );
      const capturedFrom = itemParameter && sources.get(itemParameter);
      const producers = upstream
        .map(({ ref }) => steps.get(ref))
        .filter(
          (candidate): candidate is AcceptanceStep =>
            candidate?.requiresLocation === true &&
            candidate.route.entityRef === route.entityRef,
        );
      const direct = producers.filter(({ ref }) => dependencies.includes(ref));
      const [source] = capturedFrom
        ? producers.filter(({ ref }) => ref === capturedFrom)
        : direct.length === 1
          ? direct
          : producers.length === 1
            ? producers
            : [];
      if (source)
        step.navigation = { kind: 'follow-location', fromStepRef: source.ref };
    }
    if (step.navigation.kind === 'entry' && route.method === 'GET') {
      for (const source of upstream) {
        if (!hasRepresentation(source.status)) continue;
        if (
          names.some(
            (name) =>
              route.parameterEntityRefs[name] === source.route.entityRef &&
              sources.has(name) &&
              sources.get(name) !== source.ref,
          )
        )
          continue;
        const links = available.get(source.ref)?.links ?? [];
        const link = links.find(
          ({ rel, targetRouteId }) =>
            rel !== 'self' && targetRouteId === route.id,
        );
        if (
          !link ||
          links.filter(
            ({ rel, name }) => rel === link.rel && name === link.name,
          ).length !== 1
        )
          continue;
        step.navigation = {
          kind: 'follow-hal',
          fromStepRef: source.ref,
          rel: link.rel,
          ...(link.name === undefined ? {} : { name: link.name }),
        };
        break;
      }
    }
    if (step.navigation.kind === 'entry') {
      const unbound = names.find((name) => !sources.has(name));
      if (unbound)
        throw new AcceptanceCompileError(
          ref,
          `path parameter '${unbound}' needs an explicit stepRef/jsonpath source`,
          'missing_causal_dependency',
          unbound,
          undefined,
          undefined,
          diagnose(ref, route, { unboundPathParameter: unbound }),
        );
    }
    const representation = instanceId ? runtime.get(instanceId) : undefined;
    // A read aliases an existing instance; it must not replace the emitted fact.
    const merged = { ...representation?.values, ...values };
    if (hasRepresentation(status)) {
      requireHttpValues(ref, merged, route.outputFields, 'response');
      bindCompiledExample(
        examples,
        step,
        representation?.requestState
          ? { ...merged, requestState: representation.requestState }
          : merged,
      );
    }
    if (representation && route.method === 'POST')
      facts.set(representation.instanceId, {
        instanceId: representation.instanceId,
        entityRef: representation.entityRef,
        parentRefs: representation.parentRefs,
        values: merged,
        order: facts.size,
      });
    steps.set(ref, step);
    flow.steps.push(step);
    if (route.breachBranch && route.method === 'POST') {
      const parent =
        instanceId &&
        runtime
          .get(instanceId)
          ?.parentRefs.find(
            (id) =>
              runtime.get(id)?.entityRef ===
              route.breachBranch!.breachedRequestRef,
          );
      const producer =
        parent &&
        flow.steps.find(
          (prior) =>
            prior.requiresLocation && emitted.get(prior.ref) === parent,
        );
      const detail = readRoutes.get(route.breachBranch.breachedRequestRef);
      if (producer && parent && detail && canRead(detail, test.actorRef))
        observe(
          producer,
          detail,
          parent,
          test.actorRef,
          test.asOf,
          `${ref}#remedies`,
          [ref],
          provenance,
          { '$.requestState': 'breached' },
        );
    }
    for (const transition of transitionedRequests) {
      if (transition.nextState !== 'completed') continue;
      const parent = transition.requestInstanceId;
      const producer = flow.steps.find(
        (prior) => prior.requiresLocation && emitted.get(prior.ref) === parent,
      );
      const detail = producer && readRoutes.get(producer.route.entityRef);
      if (!producer || !detail) continue;
      const role = [test.actorRef, producer.actingRoleRef].find((role) =>
        canRead(detail, role),
      );
      if (!role) continue;
      observe(
        producer,
        detail,
        parent,
        role,
        test.asOf,
        `${ref}#completed-${producer.ref}`,
        [ref],
        provenance,
        { '$.requestState': 'completed' },
      );
    }
  }
  for (const [index, step] of flow.steps.entries()) {
    if (step.status !== 202) continue;
    const read = readRoutes.get(step.route.entityRef);
    if (!read) continue; // A 202 alone does not publish a polling resource.
    const detailNavigation = navigationOf(read!.id);
    const results = detailNavigation.links
      .filter(({ rel }) => rel === 'ev:result')
      .flatMap(({ name, targetRouteId }): AsyncPollResult[] => {
        const confirmation = flow.steps
          .slice(index + 1)
          .find(
            (candidate) =>
              hasRepresentation(candidate.status) &&
              candidate.route.purpose === 'confirm' &&
              readRoutes.get(candidate.route.entityRef)?.id === targetRouteId &&
              ancestors(cases.get(candidate.ref)!.dependencies).includes(
                step.ref,
              ),
          );
        if (!confirmation || name === undefined) return [];
        const detail = readRoutes.get(confirmation.route.entityRef)!;
        const reader =
          [step.actingRoleRef, confirmation.actingRoleRef].find((role) =>
            detail.allowedPartyRoleRefs.includes(role),
          ) ?? detail.allowedPartyRoleRefs[0];
        if (!reader && detail.requiresAuth !== false)
          return compilerFail(
            step.ref,
            `result '${name}' has no authorized party reader`,
          );
        const parameters = Object.fromEntries(
          Object.entries(detail.parameterEntityRefs)
            .filter(([, ref]) => ref === confirmation.route.entityRef)
            .map(([name]) => [name, capture(confirmation, '$.id')]),
        );
        return [
          {
            name,
            afterStepRef: confirmation.ref,
            parameters,
            readerRoleRef: reader ?? confirmation.actingRoleRef,
            ...(detail.requiresAuth === false && { omitAuth: true }),
          },
        ];
      });
    step.asyncPoll = {
      ...asyncPoll,
      ...(read!.requiresAuth === false && { omitAuth: true }),
      ...(pollRequirements.get(step.ref) ??
        requirementsOf({ links: [], affordances: [] })),
      results,
    };
  }
  return { flow, examples, ...(stateChanges?.size && { stateChanges }) };
}
