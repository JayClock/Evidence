import {
  assertValidDomainModel,
  type DomainModelDocument,
  type RuleAST,
} from '@evidence-poc/evidence-schema';
import {
  createFulfillmentRuntime,
  createDomainGraph,
  deriveExampleValues,
  exampleCapabilityResults,
  storyResponseAssertions,
  type CapabilityCallResult,
} from '@evidence-poc/evidence-model-core';
import {
  bindStoryFlowsToRoutes,
  type BoundStoryFlow,
  type BoundStoryStep,
  buildDeliveryContract,
  buildDeliveryRoutes,
  resolveEffectiveRoutes,
  compareText,
  hypermediaFormatOf,
  itemResponseSchemaOf,
  type DeliveryContract,
  type DeliveryRoute,
  type HypermediaAffordance,
  type HypermediaFormat,
  type HypermediaGraph,
  type HypermediaLink,
  weaveHypermedia,
} from '@evidence-poc/evidence-api/delivery';

export type StepNavigation =
  | { kind: 'entry'; path: string }
  | { kind: 'follow-location'; fromStepRef: string }
  | {
      kind: 'follow-hal';
      fromStepRef: string;
      rel: string;
      name?: string;
      optional?: true;
    }
  | {
      kind: 'follow-template';
      fromStepRef: string;
      key: string;
      optional?: true;
    };

interface HypermediaRequirements {
  requiredLinkRels: readonly string[];
  requiredTemplateKeys?: readonly string[];
}

export interface AsyncPollResult {
  readonly name: string;
  readonly afterStepRef: string;
  readonly parameters: Record<string, string>;
  readonly readerRoleRef: string;
}

export interface AsyncPollSpec extends Readonly<HypermediaRequirements> {
  readonly maxAttempts: number;
  readonly intervalMs: number;
  readonly results: readonly AsyncPollResult[];
}

export interface AcceptanceStep extends HypermediaRequirements {
  ref: string;
  contextRef: string;

  route: DeliveryRoute;
  navigation: StepNavigation;
  dependencies: readonly string[];
  asOf: string;
  actingRoleRef: string;
  status: number;
  /** Created and accepted resources publish a canonical Location. */
  requiresLocation?: true;
  asyncPoll?: AsyncPollSpec;
  inputs: Record<string, unknown>;
  assertions: Record<string, unknown>;
  capabilityResults?: Record<string, CapabilityCallResult>;
  responseSchema?: Record<string, unknown>;
  /** Path placeholder -> captured variable name. */
  parameters: Record<string, string>;
  /** Captured variable -> JSONPath in this response. */
  captures: Record<string, string>;
}
export interface AcceptanceFlow {
  id: string;
  tags?: string[];
  steps: AcceptanceStep[];
}
export interface AcceptanceProjection {
  modelId: string;
  hypermediaFormat: HypermediaFormat;
  flows: AcceptanceFlow[];
}

/** The runner only needs the HTTP method and path, not the delivery graph. */
export type SuiteStep = Omit<AcceptanceStep, 'route'> & {
  route: Pick<DeliveryRoute, 'method' | 'path'>;
};
export type SuiteFlow = Omit<AcceptanceFlow, 'steps'> & { steps: SuiteStep[] };
export type SuiteProjection = Omit<AcceptanceProjection, 'flows'> & {
  flows: SuiteFlow[];
};
interface Case {
  ref: string;
  source: Pick<
    BoundStoryStep['source'],
    'values' | 'pathParameters' | 'inputs' | 'expect' | 'asOf' | 'actorRef'
  >;
  status: number;
  route: DeliveryRoute;
  dependencies: string[];
}
const fail = (ref: string, message: string): never => {
  throw new Error(`ACCEPTANCE_INVALID: ${ref}: ${message}`);
};
const fieldPath = (name: string): string => `$[${JSON.stringify(name)}]`;
const hasRepresentation = (status: number): boolean =>
  [200, 201, 202].includes(status);

function requirementsOf(
  { links, affordances }: HypermediaGraph,
  format: HypermediaFormat,
): HypermediaRequirements {
  const requiredLinkRels = [
    'self',
    'curies',
    ...new Set(
      links
        .filter(({ rel }) => rel === 'ev:subject' || rel === 'ev:party')
        .map(({ rel }) => rel),
    ),
  ];
  const actions = affordances.filter(({ breachBranch }) => !breachBranch);
  if (format === 'hal')
    return {
      requiredLinkRels: [...requiredLinkRels, ...actions.map(({ rel }) => rel)],
    };
  return {
    requiredLinkRels,
    ...(actions.length > 0 && {
      requiredTemplateKeys: actions.map(({ templateKey }) => templateKey),
    }),
  };
}

function bySource<T extends HypermediaLink | HypermediaAffordance>(
  edges: readonly T[],
) {
  const groups = new Map<string, T[]>();
  for (const edge of edges) {
    const group = groups.get(edge.sourceRouteId) ?? [];
    group.push(edge);
    groups.set(edge.sourceRouteId, group);
  }
  return groups;
}
const stable = (value: unknown): string =>
  JSON.stringify(value, (_key, item: unknown) =>
    item !== null && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(
          Object.entries(item).sort(([a], [b]) => compareText(a, b)),
        )
      : item,
  );

/** Compile each selected story with its inherited steps and its own response captures. */
export function projectAcceptanceTests(
  model: DomainModelDocument,
  routes: readonly DeliveryRoute[] = resolveEffectiveRoutes(
    model,
    buildDeliveryRoutes(model),
  ).effectiveRoutes,
  storyId?: string,
  contract: DeliveryContract = buildDeliveryContract(model, routes),
): AcceptanceProjection {
  assertValidDomainModel(model);
  const format = hypermediaFormatOf(contract);
  const hypermedia = weaveHypermedia(model, routes);
  const links = bySource(hypermedia.links);
  const affordances = bySource(hypermedia.affordances);
  const navigationOf = (id: string): HypermediaGraph => ({
    links: links.get(id) ?? [],
    affordances: affordances.get(id) ?? [],
  });
  const readRoutes = new Map(
    routes
      .filter(
        (route) => route.method === 'GET' && route.path === route.itemPath,
      )
      .map((route) => [route.entityRef, route]),
  );
  if (!model.stories.length) fail(model.manifest.id, 'no domain stories');
  const bound = bindStoryFlowsToRoutes(model, routes);
  // Resolve gaps against every candidate so an invalid actor or branch keeps its modeling diagnostic.
  if (
    bound.some((flow) =>
      [...flow.fixtures, ...flow.steps].some((step) => !step.route),
    )
  ) {
    const full = bindStoryFlowsToRoutes(model, buildDeliveryRoutes(model));
    const reasons = new Map(
      full.flatMap((flow) =>
        [...flow.fixtures, ...flow.steps].map(
          (step) => [step.ref, step.bindingError] as const,
        ),
      ),
    );
    for (const flow of bound)
      for (const step of [...flow.fixtures, ...flow.steps]) {
        const reason = reasons.get(step.ref);
        if (!step.route && reason) step.bindingError = reason;
      }
  }
  const selected =
    storyId === undefined
      ? bound
      : bound.filter((flow) => flow.storyId === storyId);
  if (!selected.length) fail(storyId!, 'unknown story');
  const tags = new Map(model.stories.map((story) => [story.id, story.tags]));
  const flows = selected
    .sort((a, b) => compareText(a.storyId, b.storyId))
    .map((flow) =>
      projectStory(
        model,
        flow,
        tags.get(flow.storyId),
        contract,
        navigationOf,
        readRoutes,
        format,
      ),
    );
  return { modelId: model.manifest.id, hypermediaFormat: format, flows };
}

function projectStory(
  model: DomainModelDocument,
  story: BoundStoryFlow,
  tags: readonly string[] | undefined,
  contract: DeliveryContract,
  navigationOf: (routeId: string) => HypermediaGraph,
  readRoutes: ReadonlyMap<string, DeliveryRoute>,
  format: HypermediaFormat,
): AcceptanceFlow {
  const cases = new Map<string, Case>();
  for (const fixture of story.fixtures) {
    const { ref, route, bindingError, source, asOf, expectedStatus, actorRef } =
      fixture;
    if (!route || !actorRef || !asOf)
      return fail(ref, bindingError ?? 'no fixture caller or business clock');
    cases.set(ref, {
      ref,
      route,
      source: {
        values: source.values,
        pathParameters: source.pathParameters,
        asOf,
        actorRef,
      },
      status: expectedStatus,
      dependencies: [
        ...new Set([
          ...source.dependsOn,
          ...Object.values(source.pathParameters ?? {}).map(
            ({ stepRef }) => stepRef,
          ),
        ]),
      ],
    });
  }
  for (const {
    source,
    ref,
    route,
    bindingError,
    expectedStatus,
  } of story.steps) {
    if (!route) return fail(ref, bindingError!);
    const dependencies = [
      ...new Set([
        ...source.basedOn,
        ...Object.values(source.pathParameters ?? {}).map(
          (capture) => capture.stepRef,
        ),
      ]),
    ];
    cases.set(ref, {
      ref,
      route,
      source,
      dependencies,
      status: expectedStatus,
    });
  }
  const graph = createDomainGraph(model);
  const facts = new Map<string, Record<string, unknown>>();
  const steps = new Map<string, AcceptanceStep>();
  const flow: AcceptanceFlow = {
    id: story.storyId,
    ...(tags && { tags: [...tags].sort(compareText) }),
    steps: [],
  };
  const ancestors = (item: Case): Case[] => {
    const found = new Map<string, Case>();
    const walk = (ref: string): void => {
      const source = cases.get(ref)!;
      if (found.has(ref)) return;
      found.set(ref, source);
      source.dependencies.forEach(walk);
    };
    item.dependencies.forEach(walk);
    return [...found.values()];
  };
  const capture = (source: AcceptanceStep, path: string): string => {
    const match = Object.entries(source.captures).find(
      ([, value]) => value === path,
    );
    if (match) return match[0];
    const variable = `capture_${flow.steps.indexOf(source) + 1}_${Object.keys(source.captures).length}`;
    source.captures[variable] = path;
    return variable;
  };
  const runtime = createFulfillmentRuntime(model, {
    clock: () => story.steps[0]!.source.asOf,
    idGenerator: (key, n) => `${key}-${n}`,
  });
  const emitted = new Map<string, string>();
  const available = new Map<string, HypermediaGraph>();
  for (const item of cases.values()) {
    const { ref, route, source: test, status, dependencies } = item;
    if (!route.responses.some((response) => response.status === status))
      fail(ref, `status ${status} is not declared by ${route.id}`);
    const positive = status < 400;
    const fields = new Set(route.outputFields.map((field) => field.name));
    for (const name of Object.keys(test.values))
      if (!fields.has(name)) fail(ref, `unknown example attribute '${name}'`);
    const values = structuredClone(test.values);
    const upstream = ancestors(item);
    const rules: RuleAST[] = route.derived.map((field) => {
      const rule = model.rules.find((rule) => rule.id === field.ruleRef);
      if (
        rule === undefined ||
        rule.kind !== 'derivation' ||
        rule.target?.entityRef !== route.entityRef ||
        rule.target.attribute !== field.name
      )
        fail(ref, `missing derivation for '${field.name}'`);
      return rule!;
    });
    if (positive) {
      // Clear asserted derived values first: the oracle may not read its own expected answer.
      for (const field of route.derived) delete values[field.name];
      const causalFacts = upstream
        .filter((source) => source.route.entityRef !== route.entityRef)
        .map((source) => ({
          entityRef: source.route.entityRef,
          values: facts.get(source.ref)!,
        }));
      const error = deriveExampleValues(
        graph,
        { entityRef: route.entityRef, emittedAt: test.asOf },
        [...causalFacts, { entityRef: route.entityRef, values }],
        values,
        [],
      );
      if (error) fail(ref, `cannot evaluate derivations: ${error.error}`);
      for (const rule of rules) {
        const name = rule.target!.attribute;
        if (
          Object.hasOwn(test.values, name) &&
          stable(test.values[name]) !== stable(values[name])
        )
          fail(
            ref,
            `expected '${name}' disagrees with ${rule.id}: ${stable(values[name])}`,
          );
      }
    }
    const inputs =
      route.method === 'GET'
        ? {}
        : test.inputs === undefined
          ? Object.fromEntries(
              route.fields
                .filter((field) => Object.hasOwn(values, field.name))
                .map((field) => [field.name, values[field.name]]),
            )
          : structuredClone(test.inputs);
    if (positive)
      for (const field of route.fields)
        if (field.required && !Object.hasOwn(inputs, field.name))
          fail(ref, `missing required input '${field.name}'`);
    const assertions: Record<string, unknown> = positive
      ? Object.fromEntries(
          Object.entries(values).map(([name, value]) => [
            fieldPath(name),
            value,
          ]),
        )
      : {};
    for (const [path, value] of Object.entries(
      storyResponseAssertions(test.expect, route.capabilities),
    )) {
      if (
        Object.hasOwn(assertions, path) &&
        stable(assertions[path]) !== stable(value)
      )
        fail(ref, `conflicting assertion '${path}'`);
      assertions[path] = value;
    }
    runtime.advanceClock(test.asOf);
    const parentInstanceIds = dependencies.flatMap(
      (ref) => emitted.get(ref) ?? [],
    );
    let instanceId = parentInstanceIds.find(
      (id) => runtime.get(id)?.entityRef === route.entityRef,
    );
    const capabilityResults = exampleCapabilityResults(
      route.capabilities,
      values,
      test.expect,
    );
    if (route.method === 'POST') {
      const call = runtime.dispatch({
        entityRef: route.entityRef,
        actingRoleRef: test.actorRef,
        callerInputs: inputs,
        asOf: test.asOf,
        parentInstanceIds,
        injectedInstanceId: ref,
        injectedCapabilityResults: capabilityResults,
      });
      if (
        test.expect?.capabilityError &&
        (call.ok ||
          call.code !== 'capability.rejected' ||
          call.status !== status ||
          call.capabilityRef?.errorCode !==
            test.expect.capabilityError.errorCode)
      )
        fail(ref, 'Runtime did not produce the expected capability rejection');
      if (call.ok) instanceId = call.instance.instanceId;
    }
    const possible = navigationOf(route.id);
    const lineage = instanceId
      ? [runtime.get(instanceId)!, ...runtime.ancestors(instanceId)]
      : [];
    const linkRefs = new Set(lineage.map((f) => `route.read.${f.entityRef}`));
    const ready = new Set(
      instanceId
        ? runtime
            .affordancesOf(instanceId, test.actorRef, test.asOf)
            .filter((a) => a.status === 'ready')
            .map((a) => a.routeId)
        : [],
    );
    const navigation = {
      links: possible.links.filter((l) => linkRefs.has(l.targetRouteId)),
      affordances: possible.affordances.filter((a) =>
        ready.has(a.targetRouteId),
      ),
    };
    available.set(ref, navigation);
    if (instanceId) emitted.set(ref, instanceId);
    const step: AcceptanceStep = {
      ref,
      contextRef: route.contextRef,

      route,
      navigation: { kind: 'entry', path: route.path },
      dependencies,
      asOf: test.asOf,
      actingRoleRef: test.actorRef,
      status,
      ...((status === 201 || status === 202) && { requiresLocation: true }),
      ...(hasRepresentation(status)
        ? requirementsOf(navigation, format)
        : { requiredLinkRels: [] }),
      inputs,
      assertions,
      ...(route.capabilities.length > 0 && { capabilityResults }),
      ...(positive
        ? {
            responseSchema: itemResponseSchemaOf(contract, route.entityKey),
          }
        : {}),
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
        const candidates = upstream.filter(
          (source) => source.route.entityRef === entityRef,
        );
        if (
          candidates.length !== 1 ||
          !candidates[0]!.route.outputFields.some(
            (field) => field.name === 'id',
          )
        )
          continue;
        source = { stepRef: candidates[0]!.ref, jsonpath: '$.id' };
      }
      const producer = steps.get(source.stepRef);
      if (producer === undefined)
        fail(ref, `capture source '${source.stepRef}' is not an earlier step`);
      step.parameters[name] = capture(producer!, source.jsonpath);
      sources.set(name, source.stepRef);
    }
    if (route.method === 'GET' && route.path === route.itemPath) {
      const source = upstream
        .map(({ ref }) => steps.get(ref))
        .find(
          (candidate) =>
            candidate?.requiresLocation &&
            candidate.route.entityRef === route.entityRef,
        );
      if (source)
        step.navigation = { kind: 'follow-location', fromStepRef: source.ref };
    }
    if (step.navigation.kind === 'entry') {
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
        const { links, affordances } = navigationOf(source.route.id);
        if (route.method === 'GET') {
          const link = links.find(
            ({ rel, targetRouteId }) =>
              rel !== 'self' && targetRouteId === route.id,
          );
          if (!link) continue;
          step.navigation = {
            kind: 'follow-hal',
            fromStepRef: source.ref,
            rel: link.rel,
            ...(link.name === undefined ? {} : { name: link.name }),
          };
        } else {
          const action = affordances.find(
            ({ targetRouteId, breachBranch }) =>
              targetRouteId === route.id && !breachBranch,
          );
          if (!action) continue;
          const required = available
            .get(source.ref)!
            .affordances.includes(action);
          if (!required && names.some((name) => !sources.has(name))) continue;
          const optional = required ? {} : { optional: true as const };
          step.navigation =
            format === 'hal-forms'
              ? {
                  kind: 'follow-template',
                  fromStepRef: source.ref,
                  key: action.templateKey,
                  ...optional,
                }
              : {
                  kind: 'follow-hal',
                  fromStepRef: source.ref,
                  rel: action.rel,
                  ...optional,
                };
        }
        break;
      }
    }
    if (step.navigation.kind === 'entry') {
      const unbound = names.find((name) => !sources.has(name));
      if (unbound)
        fail(
          ref,
          `path parameter '${unbound}' needs an explicit stepRef/jsonpath source`,
        );
    }
    facts.set(ref, values);
    steps.set(ref, step);
    flow.steps.push(step);
  }
  for (const [index, step] of flow.steps.entries()) {
    if (step.status !== 202) continue;
    const read = readRoutes.get(step.route.entityRef);
    if (!read) fail(step.ref, 'accepted request needs a detail route');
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
              ancestors(cases.get(candidate.ref)!).some(
                ({ ref }) => ref === step.ref,
              ),
          );
        if (!confirmation || name === undefined) return [];
        const detail = readRoutes.get(confirmation.route.entityRef)!;
        const reader =
          [step.actingRoleRef, confirmation.actingRoleRef].find((role) =>
            detail.allowedPartyRoleRefs.includes(role),
          ) ?? detail.allowedPartyRoleRefs[0];
        if (!reader)
          return fail(
            step.ref,
            `result '${name}' has no authorized party reader`,
          );
        const upstream = ancestors(cases.get(confirmation.ref)!);
        const parameters: Record<string, string> = {};
        for (const [, name] of detail.path.matchAll(/\{([^{}]+)\}/g)) {
          const ref = detail.parameterEntityRefs[name!];
          if (ref === confirmation.route.entityRef)
            parameters[name!] = capture(confirmation, '$.id');
          else if (Object.hasOwn(confirmation.parameters, name!))
            parameters[name!] = confirmation.parameters[name!]!;
          else {
            const candidates = upstream.filter(
              (source) => source.route.entityRef === ref,
            );
            const source =
              candidates.length === 1 && steps.get(candidates[0]!.ref);
            if (source) parameters[name!] = capture(source, '$.id');
          }
        }
        return [
          {
            name,
            afterStepRef: confirmation.ref,
            parameters,
            readerRoleRef: reader,
          },
        ];
      });
    step.asyncPoll = {
      maxAttempts: 20,
      intervalMs: 250,
      ...requirementsOf(
        {
          links: detailNavigation.links.filter((l) =>
            available
              .get(step.ref)
              ?.links.some((link) => link.targetRouteId === l.targetRouteId),
          ),
          affordances: [],
        },
        format,
      ),
      results,
    };
  }
  return flow;
}
