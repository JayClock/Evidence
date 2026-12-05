import type {
  DomainModelDocument,
  RuleAST,
} from '@evidence-poc/evidence-schema';
import {
  createFulfillmentRuntime,
  createDomainGraph,
  deriveExampleValues,
  exampleCapabilityResults,
  storyResponseAssertions,
} from '@evidence-poc/evidence-model-core';
import {
  type BoundStoryFlow,
  type BoundStoryStep,
  compareText,
  itemResponseSchemaOf,
  type DeliveryContract,
  type DeliveryRoute,
  type HypermediaFormat,
  type HypermediaGraph,
} from '@evidence-poc/evidence-api/delivery';
import { requirementsOf } from './hypermediaRequirements.js';
import type {
  AcceptanceFlow,
  AcceptanceStep,
  AsyncPollResult,
} from './types.js';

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

export const compilerFail = (ref: string, message: string): never => {
  throw new Error(`ACCEPTANCE_INVALID: ${ref}: ${message}`);
};

const fieldPath = (name: string): string => `$[${JSON.stringify(name)}]`;

const hasRepresentation = (status: number): boolean =>
  [200, 201, 202].includes(status);

const stable = (value: unknown): string =>
  JSON.stringify(value, (_key, item: unknown) =>
    item !== null && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(
          Object.entries(item).sort(([a], [b]) => compareText(a, b)),
        )
      : item,
  );

export function projectStory(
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
      return compilerFail(
        ref,
        bindingError ?? 'no fixture caller or business clock',
      );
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
    if (!route) return compilerFail(ref, bindingError!);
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
      compilerFail(ref, `status ${status} is not declared by ${route.id}`);
    const positive = status < 400;
    const fields = new Set(route.outputFields.map((field) => field.name));
    for (const name of Object.keys(test.values))
      if (!fields.has(name))
        compilerFail(ref, `unknown example attribute '${name}'`);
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
        compilerFail(ref, `missing derivation for '${field.name}'`);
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
      if (error) compilerFail(ref, `cannot evaluate derivations: ${error.error}`);
      for (const rule of rules) {
        const name = rule.target!.attribute;
        if (
          Object.hasOwn(test.values, name) &&
          stable(test.values[name]) !== stable(values[name])
        )
          compilerFail(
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
          compilerFail(ref, `missing required input '${field.name}'`);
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
        compilerFail(ref, `conflicting assertion '${path}'`);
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
        compilerFail(
          ref,
          'Runtime did not produce the expected capability rejection',
        );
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
        compilerFail(
          ref,
          `capture source '${source.stepRef}' is not an earlier step`,
        );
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
        compilerFail(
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
    if (!read) compilerFail(step.ref, 'accepted request needs a detail route');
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
          return compilerFail(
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
