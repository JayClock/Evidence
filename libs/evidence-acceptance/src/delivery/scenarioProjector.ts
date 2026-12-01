import {
  assertValidDomainModel,
  type DomainModelDocument,
  type RuleAST,
} from '@evidence-poc/evidence-schema';
import { evaluateRuleOnExample } from '@evidence-poc/evidence-cel';
import {
  bindStoryFlowsToRoutes,
  type BoundStoryFlow,
  type BoundStoryStep,
  buildDeliveryContract,
  buildDeliveryRoutes,
  compareText,
  componentName,
  type DeliveryRoute,
} from '@evidence-poc/evidence-api/delivery';

/** Ephemeral compiler IR, never a persisted or user-authored suite format. */
export interface AcceptanceStep {
  ref: string;
  route: DeliveryRoute;
  asOf: string;
  actingRoleRef: string;
  status: number;
  /** Successful registration is documented as returning a canonical Location. */
  requiresLocation?: true;
  inputs: Record<string, unknown>;
  assertions: Record<string, unknown>;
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
  source: BoundStoryStep['source'];
  status: number;
  route: DeliveryRoute;
  dependencies: string[];
}
const fail = (ref: string, message: string): never => {
  throw new Error(`ACCEPTANCE_INVALID: ${ref}: ${message}`);
};
const fieldPath = (name: string): string => `$[${JSON.stringify(name)}]`;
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
  routes: readonly DeliveryRoute[] = buildDeliveryRoutes(model),
  storyId?: string,
): AcceptanceProjection {
  assertValidDomainModel(model);
  const schemas = buildDeliveryContract(model, routes).components.schemas;
  if (!model.stories.length) fail(model.manifest.id, 'no domain stories');
  const bound = bindStoryFlowsToRoutes(model, routes);
  const selected =
    storyId === undefined
      ? bound
      : bound.filter((flow) => flow.storyId === storyId);
  if (!selected.length) fail(storyId!, 'unknown story');
  const tags = new Map(model.stories.map((story) => [story.id, story.tags]));
  const flows = selected
    .sort((a, b) => compareText(a.storyId, b.storyId))
    .map((flow) => projectStory(model, flow, tags.get(flow.storyId), schemas));
  return { modelId: model.manifest.id, flows };
}

function projectStory(
  model: DomainModelDocument,
  story: BoundStoryFlow,
  tags: readonly string[] | undefined,
  schemas: ReturnType<typeof buildDeliveryContract>['components']['schemas'],
): AcceptanceFlow {
  const cases = new Map<string, Case>();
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
  for (const item of cases.values()) {
    const { ref, route, source: test, status } = item;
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
      let pending: RuleAST[] = [...rules];
      while (pending.length > 0) {
        const remaining: RuleAST[] = [],
          errors: string[] = [];
        for (const rule of pending) {
          try {
            const bindings: Record<string, unknown> = {};
            for (const [alias, binding] of Object.entries(rule.bindings)) {
              if ('type' in binding) continue; // sandbox injects clock aliases, refuses any other missing literal
              const sources =
                binding.ref === route.entityRef
                  ? [{ values }]
                  : upstream
                      .filter(
                        (source) => source.route.entityRef === binding.ref,
                      )
                      .map((source) => ({ values: facts.get(source.ref)! }));
              if (binding.cardinality === 'many')
                bindings[alias] = sources.map((source) => source.values);
              else {
                if (sources.length !== 1)
                  throw new Error(
                    `binding '${alias}' requires one example for '${binding.ref}', found ${sources.length}`,
                  );
                bindings[alias] = sources[0]!.values;
              }
            }
            const computed = evaluateRuleOnExample(model, rule, {
              asOf: test.asOf,
              bindings,
            });
            const name = rule.target!.attribute;
            if (
              Object.hasOwn(test.values, name) &&
              stable(test.values[name]) !== stable(computed)
            )
              fail(
                ref,
                `expected '${name}' disagrees with ${rule.id}: ${stable(computed)}`,
              );
            values[name] = computed;
          } catch (error) {
            remaining.push(rule);
            errors.push(error instanceof Error ? error.message : String(error));
          }
        }
        if (remaining.length === pending.length)
          fail(ref, `cannot evaluate derivations: ${errors.join('; ')}`);
        pending = remaining;
      }
    }
    const inputs =
      test.inputs === undefined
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
    for (const [path, value] of Object.entries(test.expect ?? {})) {
      if (
        Object.hasOwn(assertions, path) &&
        stable(assertions[path]) !== stable(value)
      )
        fail(ref, `conflicting assertion '${path}'`);
      assertions[path] = value;
    }
    const step: AcceptanceStep = {
      ref,
      route,
      asOf: test.asOf,
      actingRoleRef: test.actorRef,
      status,
      ...(status === 201 &&
        route.purpose === 'register' && { requiresLocation: true }),
      inputs,
      assertions,
      ...(positive
        ? {
            responseSchema: schemas[componentName(route.entityRef)] as Record<
              string,
              unknown
            >,
          }
        : {}),
      parameters: {},
      captures: {},
    };
    const names = [...route.path.matchAll(/\{([^{}]+)\}/g)].map(
      (match) => match[1]!,
    );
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
          fail(
            ref,
            `path parameter '${name}' needs an explicit stepRef/jsonpath source`,
          );
        source = { stepRef: candidates[0]!.ref, jsonpath: '$.id' };
      }
      const producer = steps.get(source.stepRef);
      if (producer === undefined)
        fail(ref, `capture source '${source.stepRef}' is not an earlier step`);
      const existing = Object.entries(producer!.captures).find(
        ([, path]) => path === source!.jsonpath,
      )?.[0];
      const variable =
        existing ??
        `capture_${steps.size}_${Object.keys(producer!.captures).length}`;
      producer!.captures[variable] = source.jsonpath;
      step.parameters[name] = variable;
    }
    facts.set(ref, values);
    steps.set(ref, step);
    flow.steps.push(step);
  }
  return flow;
}
