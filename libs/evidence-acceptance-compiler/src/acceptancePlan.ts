import { parseResponsePath } from '@evidence/fulfillment';
import { withoutContractExamples } from '@evidence/api/delivery';
import { createDomainGraph, digestOf } from '@evidence/model-core';
import {
  compactCanonicalJson,
  DEFAULT_WORKSPACE_CONFIG,
  escapeJsonPointerSegment,
  equalJsonData,
  freezeContractData,
  isRecord,
  problemTypeUri,
  workspaceConfigSchema,
  type ProblemCode,
  type DeliveryProjectionPolicy,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  acceptancePlanKind,
  acceptancePlanSchema,
  type AcceptanceObligation,
  type AcceptanceOccurrence,
  type AcceptancePlan,
  type AcceptancePlanFlow,
  type AcceptancePlanSource,
  type AcceptancePlanStep,
  type AcceptanceSnapshot,
} from './acceptancePlanSchema.js';
import { validateSuiteReferences } from './suiteProtocol.js';
import {
  matchesNegativeExecution,
  sameAuthor,
} from './negativePlanBindings.js';
import { openApiResponseDigests } from './openApiResponses.js';
import { requireContractJson } from '@evidence/schema';
import type {
  AcceptanceProjection,
  AcceptanceStep,
  SuiteFlow,
  SuiteProjection,
  SuiteStep,
} from './types.js';

export class AcceptancePlanError extends Error {
  constructor(
    readonly code:
      | 'KIND'
      | 'SHAPE'
      | 'SNAPSHOT'
      | 'REFERENCE'
      | 'BINDING'
      | 'PROVENANCE'
      | 'OBLIGATION',
    detail: string,
  ) {
    super(`ACCEPTANCE_PLAN_${code}: ${detail}`);
  }
}

/** Only the internal compiler may use undefined for an absent object field. */
function assertJson(value: unknown, allowAbsentFields = false): void {
  requireContractJson(
    value,
    () =>
      new AcceptancePlanError('SHAPE', 'Expected finite, acyclic JSON data'),
    allowAbsentFields,
  );
}

function policyDigest(
  data: Pick<AcceptancePlan['data'], 'execution' | 'routePolicy' | 'stages'>,
): string {
  const { execution, routePolicy, stages } = data;
  // Public read contexts are membership tests. Preserve all ordered protocol data.
  const auth = {
    ...execution.auth,
    publicReadContexts: [...new Set(execution.auth.publicReadContexts)].sort(),
  };
  return digestOf({ execution: { ...execution, auth }, routePolicy, stages });
}

/** Transport identity for the complete published plan, including example bytes. */
export function acceptancePlanDigest(plan: AcceptancePlan): string {
  const compiled = compiledPlans.get(plan);
  if (!compiled) return digestOf(plan);
  return (compiled.digest ??= digestOf(plan));
}

/** Bind the runner to executable requests, checks and contract bindings only. */
export function acceptanceExecutionDigest(
  plan: AcceptancePlan,
  openApi?: object,
) {
  const { examples: _examples, flows, ...data } = plan.data;
  return digestOf({
    source: plan.source,
    contract: withoutContractExamples(openApi),
    ...data,
    flows: flows.map(({ steps, ...flow }) => ({
      ...flow,
      steps: steps.map(({ exampleRef: _example, ...step }) => step),
    })),
  });
}

function credentialsOf(
  flow: Pick<AcceptancePlanFlow, 'steps'>,
  execution: AcceptancePlan['data']['execution'],
): AcceptancePlanFlow['initialCredentials'] {
  if (execution.auth.scheme === 'none') return [];
  const slots = new Map<
    string,
    AcceptancePlanFlow['initialCredentials'][number]
  >();
  const add = (
    roleRef: string,
    actorSlot: 'primary' | 'foreign' = 'primary',
  ) => {
    slots.set(JSON.stringify([roleRef, actorSlot]), { roleRef, actorSlot });
    if (actorSlot === 'foreign') add(roleRef);
  };
  for (const step of flow.steps) {
    if (step.route.requiresAuth !== false && !step.omitAuth)
      add(step.actingRoleRef, step.actorSlot);
    if (step.asyncPoll && !step.asyncPoll.omitAuth)
      add(step.actingRoleRef, step.actorSlot);
    for (const result of step.asyncPoll?.results ?? [])
      if (!result.omitAuth) add(result.readerRoleRef);
  }
  return [...slots.values()];
}

function pointerOf(path: string): string {
  return parseResponsePath(path)
    .map((segment) => '/' + escapeJsonPointerSegment(String(segment)))
    .join('');
}

export function acceptanceOccurrenceOf(
  flowId: string,
  step:
    | Pick<AcceptanceStep, 'ref' | 'route'>
    | Pick<AcceptancePlanStep, 'occurrenceId' | 'route'>,
  caseId?: string,
): AcceptanceOccurrence {
  const { id: routeId, method, path } = step.route;
  return {
    flowId,
    occurrenceId: 'ref' in step ? step.ref : step.occurrenceId,
    routeId,
    method,
    path,
    ...(caseId !== undefined && { caseId }),
  };
}

export function acceptanceObligationPrefix(
  flowId: string,
  occurrenceId: string,
): string {
  return `${encodeURIComponent(flowId)}/${encodeURIComponent(occurrenceId)}/`;
}

export function acceptanceObligationId(
  flowId: string,
  occurrenceId: string,
  { kind, target }: Pick<AcceptanceObligation['assertion'], 'kind' | 'target'>,
): string {
  return (
    acceptanceObligationPrefix(flowId, occurrenceId) +
    encodeURIComponent(kind) +
    (target === undefined ? '' : `/${encodeURIComponent(target)}`)
  );
}

export function acceptanceObligationOccurrence(id: string) {
  const separator = id.indexOf('/');
  const end = id.indexOf('/', separator + 1);
  if (separator <= 0 || end <= separator + 1 || end === id.length - 1)
    return undefined;
  try {
    const flowId = decodeURIComponent(id.slice(0, separator));
    const occurrenceId = decodeURIComponent(id.slice(separator + 1, end));
    if (!id.startsWith(acceptanceObligationPrefix(flowId, occurrenceId)))
      return undefined;
    return { flowId, occurrenceId, suffix: id.slice(end + 1) };
  } catch {
    return undefined;
  }
}

export type AcceptanceExecutionObligation = Pick<
  AcceptanceObligation,
  'obligationId' | 'flowId' | 'occurrenceId' | 'requires' | 'assertion'
>;

type AddAcceptanceCheck = (
  capability: AcceptanceObligation['requires'][number],
  kind: AcceptanceObligation['assertion']['kind'],
  expected: AcceptanceObligation['assertion']['expected'],
  target?: string,
  field?: AcceptanceObligation['origin']['field'],
) => void;

export function suiteAcceptanceObligations(
  flows: readonly SuiteFlow[],
): AcceptanceExecutionObligation[] {
  const obligations: AcceptanceExecutionObligation[] = [];
  for (const { id: flowId, steps } of flows) {
    for (const step of steps) {
      const occurrenceId = step.ref;
      acceptanceChecksOf(step, (capability, kind, expected, target) => {
        const assertion = {
          kind,
          expected,
          ...(target !== undefined && { target }),
        };
        obligations.push({
          obligationId: acceptanceObligationId(flowId, occurrenceId, assertion),
          flowId,
          occurrenceId,
          requires: [capability],
          assertion,
        });
      });
    }
  }
  return obligations;
}

function obligationsOf(
  flow: Pick<AcceptancePlanFlow, 'id' | 'derivation' | 'counterexample'>,
  step: AcceptancePlanStep,
): AcceptanceObligation[] {
  const { occurrenceId, route, provenance } = step;
  const negative = provenance.purpose === 'negative';
  const ruleRef = negative
    ? (flow.counterexample?.ruleRef ??
      (typeof step.assertions['$.failedRuleRef'] === 'string'
        ? step.assertions['$.failedRuleRef']
        : undefined))
    : undefined;
  const caseId = negative
    ? (flow.counterexample?.counterexampleId ?? flow.id)
    : undefined;
  const rows: AcceptanceObligation[] = [];
  acceptanceChecksOf(
    step,
    (capability, kind, expected, target, field) => {
      rows.push({
        obligationId: acceptanceObligationId(flow.id, occurrenceId, {
          kind,
          target,
        }),
        flowId: flow.id,
        occurrenceId,
        operationId: route.operationId,
        requires: [capability],
        assertion: { kind, expected, ...(target !== undefined && { target }) },
        origin: {
          ...provenance,
          ...(field && { field }),
          ...((field?.ruleRef ?? ruleRef) && {
            ruleRef: field?.ruleRef ?? ruleRef,
          }),
          ...(caseId && { caseId }),
        },
      });
    },
    step.fields,
  );
  return rows;
}

function acceptanceChecksOf(
  step: Omit<SuiteStep, 'ref' | 'route'> & {
    route: Pick<SuiteStep['route'], 'method'>;
  },
  add: AddAcceptanceCheck,
  fields?: AcceptancePlanStep['fields'],
) {
  add('response.status', 'status', step.status);
  for (const [path, expected] of Object.entries(step.assertions)) {
    const key = parseResponsePath(path)[0];
    add(
      'response.json.equal',
      'json-equal',
      expected as AcceptanceObligation['assertion']['expected'],
      path,
      typeof key === 'string' ? fields?.[key] : undefined,
    );
  }
  for (const rel of step.requiredLinkRels)
    add('response.hypermedia', 'link', true, rel);
  for (const rel of step.forbiddenLinkRels ?? [])
    add('response.hypermedia', 'link', false, rel);
  if (step.status >= 400) {
    add('response.problem', 'problem', step.status, 'status');
    for (const field of ['type', 'title', 'code', 'detail', 'instance'])
      add('response.problem', 'problem', true, field);
  }
  if (step.responseSchemaRef)
    add('response.schema', 'schema', step.responseSchemaRef);
  if (step.requiresLocation || step.status === 201 || step.status === 202)
    add('response.location', 'location', true);
  if (step.generatedId) add('response.identity', 'identity', step.generatedId);
  for (const method of step.expectedAllow ?? [])
    add('response.allow', 'allow', true, method);
  if (step.expectedAllow)
    add('response.allow', 'allow', false, step.route.method);
  if (
    (step.stepKind === 'aggregate_read' || step.stepKind === 'domain_write') &&
    step.status < 300
  )
    add('response.etag', 'etag', 'strong');
  if (step.ifMatchFrom) {
    add(
      'request.if-match',
      'if-match',
      step.staleIfMatch ? 'stale' : 'current',
      step.ifMatchFrom,
    );
    if (step.status < 300)
      add('response.etag', 'etag', 'advanced', step.ifMatchFrom);
  }
  if (step.conditionalGet) {
    add('request.conditional-get', 'conditional-get', 200, 'initial-status');
    add('request.conditional-get', 'conditional-get', true, 'initial-etag');
    add(
      'request.conditional-get',
      'conditional-get',
      true,
      'empty-representation',
    );
  }
  if (step.idempotencyMode) {
    add(
      'request.idempotency',
      'idempotency',
      step.idempotencyInitialStatus ?? step.status,
      'initial-status',
    );
    if (step.idempotencyMode === 'replay') {
      add('request.idempotency', 'idempotency', 'same', 'location');
      add('request.idempotency', 'idempotency', 'same-if-present', 'identity');
    }
  }
  if (step.raceCount) {
    add('request.concurrent', 'concurrent', 1, 'winners');
    add('request.concurrent', 'concurrent', step.raceCount - 1, 'conflicts');
  }
  if (step.asyncPoll) {
    add('response.poll', 'poll', 200);
    for (const result of step.asyncPoll.results)
      add('response.poll', 'poll', 200, result.name);
  }
}

export function buildAcceptancePlan(
  ...args: Parameters<typeof buildPlan>
): AcceptancePlan {
  return buildPlan(...args).plan;
}

interface PlanInputs {
  readonly plan: AcceptancePlan;
  readonly suite: SuiteProjection;
}

const compiledBrand: unique symbol = Symbol('compiled acceptance plan');
export type CompiledAcceptancePlan = PlanInputs & {
  readonly [compiledBrand]: true;
};
const compiledPlans = new WeakMap<
  object,
  { handle: CompiledAcceptancePlan; digest?: string }
>();

/** Reuse the checked plan and suite across internal consumers. Only the
 * compiler can create a handle, and its owned JSON graph is immutable. */
export function compileAcceptancePlan(
  ...args: Parameters<typeof buildPlan>
): CompiledAcceptancePlan {
  const compiled = Object.freeze({
    ...buildPlan(...args),
    [compiledBrand]: true as const,
  });
  freezeContractData(compiled.plan);
  freezeContractData(compiled.suite);
  compiledPlans.set(compiled.plan, { handle: compiled });
  return compiled;
}

export function readCompiledAcceptancePlan(
  compiled: CompiledAcceptancePlan,
): PlanInputs {
  if (compiledPlans.get(compiled.plan)?.handle !== compiled)
    throw new AcceptancePlanError(
      'SHAPE',
      'Expected a compiled acceptance plan',
    );
  return compiled;
}

// Zod owns the parsed tree. Preserve canonical key order for renderers and
// remove absent optional fields without serializing and parsing the entire plan.
function normalizeData(value: unknown): void {
  if (Array.isArray(value)) {
    for (const child of value) normalizeData(child);
  } else if (isRecord(value)) {
    const keys = Object.keys(value);
    const sorted = [...keys].sort();
    if (keys.some((key, index) => key !== sorted[index])) {
      const entries = sorted.map((key) => [key, value[key]] as const);
      for (const key of keys) delete value[key];
      for (const [key, child] of entries) {
        if (child === undefined) continue;
        Object.defineProperty(value, key, {
          value: child,
          enumerable: true,
          configurable: true,
          writable: true,
        });
        normalizeData(child);
      }
    } else {
      for (const key of keys) {
        const child = value[key];
        if (child === undefined) delete value[key];
        else normalizeData(child);
      }
    }
  }
}

function buildPlan(
  model: DomainModelDocument,
  projection: AcceptanceProjection,
  snapshot: AcceptanceSnapshot = { kind: 'workspace' },
  deliveryPolicy: DeliveryProjectionPolicy = DEFAULT_WORKSPACE_CONFIG.delivery,
): PlanInputs {
  const { modelDigest } = projection;
  if (
    model.manifest.id !== projection.modelId ||
    digestOf(model) !== modelDigest
  )
    throw new AcceptancePlanError(
      'SNAPSHOT',
      'Model does not match the compiled projection',
    );
  const {
    auth: _auth,
    cache,
    idempotency,
    pagination,
    hypermedia,
  } = deliveryPolicy;
  const graph = createDomainGraph(model);
  const {
    examples,
    flows,
    openApi,
    modelDigest: _modelDigest,
    partialStories: _partial,
    incompleteStories: _incomplete,
    ...data
  } = projection;
  const compiled = {
    ...data,
    routePolicy: { cache, idempotency, pagination, hypermedia },
    openApiResponses: {},
    examples: Object.fromEntries(examples),
    obligations: [],
    flows: flows.map(({ id, steps, dependsOnFlows, ...flow }) => ({
      ...flow,
      id,
      dependsOnFlows:
        dependsOnFlows ?? (flow.parentFlowId ? [flow.parentFlowId] : []),
      initialCredentials: [],
      steps: steps.map(({ ref, route, provenance, ...step }) => {
        const {
          id,
          method,
          path,
          itemPath,
          operationId,
          requiresAuth,
          cacheContract,
          idempotencyHeader,
          entityRef,
          parameterEntityRefs,
        } = route;
        const fields = Object.fromEntries(
          route.outputFields.map(
            ({ name, reason, valueType, meaning, ruleRef }) => {
              const attribute = graph.attribute(entityRef, name);
              const source =
                attribute?.source ??
                (attribute && reason === 'caller'
                  ? { kind: 'fact' }
                  : undefined);
              return [
                name,
                {
                  entityRef,
                  name,
                  reason,
                  valueType,
                  meaning,
                  ruleRef,
                  source,
                },
              ];
            },
          ),
        );
        return {
          ...step,
          occurrenceId: ref,
          provenance,
          route: {
            id,
            method,
            path,
            itemPath,
            operationId,
            requiresAuth,
            cacheContract,
            idempotencyHeader,
            entityRef: id === 'api.root' ? undefined : entityRef,
            parameterEntityRefs,
          },
          fields:
            id === 'api.root' || !Object.keys(fields).length
              ? undefined
              : fields,
        };
      }),
    })),
  };
  assertJson(compiled, true);
  const shape = acceptancePlanSchema.shape.data.safeParse(compiled);
  if (!shape.success) throw shapeError(shape.error);
  const { data: checked } = shape;
  normalizeData(checked);
  checked.openApiResponses = openApiResponseDigests(openApi, checked.flows);
  for (const flow of checked.flows)
    flow.initialCredentials = credentialsOf(flow, checked.execution);
  const source = {
    ...snapshot,
    modelId: projection.modelId,
    modelDigest,
    policyDigest: policyDigest(checked),
  };
  assertJson(source);
  const parsedSource = acceptancePlanSchema.shape.source.safeParse(source);
  if (!parsedSource.success) throw shapeError(parsedSource.error);
  return finishPlan(
    {
      kind: acceptancePlanKind,
      source: parsedSource.data,
      data: checked,
    },
    undefined,
    true,
  );
}

function shapeError(error: {
  issues: readonly { path: readonly PropertyKey[] }[];
}): AcceptancePlanError {
  return new AcceptancePlanError(
    'SHAPE',
    `Invalid plan field at ${error.issues[0]?.path.map(String).join('.') || '(root)'}`,
  );
}

export function validateAcceptancePlan(
  raw: unknown,
  expected?: AcceptancePlanSource,
): AcceptancePlan {
  return consumeAcceptancePlan(raw, expected).plan;
}

function executionSuite(data: AcceptancePlan['data']): SuiteProjection {
  const {
    examples: _examples,
    storyReadiness: _readiness,
    routePolicy: _policy,
    openApiResponses: _openApiResponses,
    obligations: _obligations,
    flows,
    ...projection
  } = data;
  return {
    ...projection,
    flows: flows.map(
      ({
        initialCredentials: _credentials,
        dependsOnFlows: _dependencies,
        steps,
        ...flow
      }) => ({
        ...flow,
        steps: steps.map(
          ({
            occurrenceId,
            exampleRef: _example,
            provenance: _origin,
            route,
            fields: _fields,
            ...step
          }) => {
            const {
              id: _routeId,
              entityRef: _entity,
              itemPath: _itemPath,
              parameterEntityRefs: _parameters,
              ...binding
            } = route;
            return {
              ...step,
              ref: occurrenceId,
              route: binding,
            } satisfies SuiteStep;
          },
        ),
      }),
    ),
  };
}

/** Both production consumers validate the original plan before using the shared
 * executable view. The view is also the input to the existing disk renderer. */
export function consumeAcceptancePlan(
  raw: unknown,
  expected?: AcceptancePlanSource,
): PlanInputs {
  if (
    !isRecord(raw) ||
    Object.getOwnPropertyDescriptor(raw, 'kind')?.value !== acceptancePlanKind
  )
    throw new AcceptancePlanError('KIND', 'Expected AcceptancePlan');
  const compiled = compiledPlans.get(raw);
  if (compiled) {
    checkSource(compiled.handle.plan.source, expected);
    return compiled.handle;
  }
  assertJson(raw);
  if (
    isRecord(raw.data) &&
    (Object.hasOwn(raw.data, 'exampleValues') ||
      !Object.hasOwn(raw.data, 'examples'))
  )
    throw new AcceptancePlanError(
      'SHAPE',
      'Obsolete acceptance plan. Run evidence export to regenerate the complete delivery.',
    );
  const result = acceptancePlanSchema.safeParse(raw);
  if (!result.success) throw shapeError(result.error);
  return finishPlan(result.data, expected);
}

function checkSource(
  source: AcceptancePlanSource,
  expected?: AcceptancePlanSource,
) {
  if (expected && !equalJsonData(expected, source))
    throw new AcceptancePlanError(
      'SNAPSHOT',
      'Plan does not match the expected model, policy or source',
    );
}

function finishPlan(
  plan: AcceptancePlan,
  expected?: AcceptancePlanSource,
  building = false,
): PlanInputs {
  const { data, source } = plan;
  checkSource(source, expected);
  if (
    source.modelId !== data.modelId ||
    source.policyDigest !== policyDigest(data)
  )
    throw new AcceptancePlanError(
      'SNAPSHOT',
      'Plan does not match the expected model, policy or source',
    );
  const effectivePolicy = workspaceConfigSchema.safeParse({
    delivery: { ...data.routePolicy, auth: data.execution.auth },
    acceptance: data.execution.acceptance,
  });
  if (!effectivePolicy.success)
    throw new AcceptancePlanError('BINDING', 'Contradictory acceptance policy');
  for (const href of [
    data.execution.curieHrefTemplate,
    data.routePolicy.hypermedia.curieHrefTemplate,
    data.routePolicy.hypermedia.serviceDocUrl,
    data.routePolicy.hypermedia.statusUrl,
  ]) {
    if (!href) continue;
    const url = URL.parse(href.replace('{rel}', 'self'));
    if (
      !url ||
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password
    )
      throw new AcceptancePlanError(
        'SHAPE',
        'Expected a credential-free HTTP(S) hypermedia URL',
      );
  }
  const suite = executionSuite(data);
  try {
    validateSuiteReferences(suite);
  } catch (error) {
    throw new AcceptancePlanError(
      'REFERENCE',
      error instanceof Error ? error.message : String(error),
    );
  }
  validatePlanBindings(data, building);
  return { plan, suite };
}

function validatePlanBindings(
  data: AcceptancePlan['data'],
  building: boolean,
): void {
  const flows = new Map<
    string,
    { flow: AcceptancePlanFlow; steps: Map<string, AcceptancePlanStep> }
  >();
  const unusedExamples = new Set(Object.keys(data.examples));
  const routeBindings = new Map<string, string>();
  const operationBindings = new Map<string, string>();
  const obligations = new Map<string, AcceptanceObligation>();
  for (const obligation of data.obligations) {
    if (obligations.has(obligation.obligationId))
      throw new AcceptancePlanError(
        'OBLIGATION',
        `Duplicate obligation ${obligation.obligationId}`,
      );
    obligations.set(obligation.obligationId, obligation);
  }
  for (const flow of data.flows) {
    const { id, parentFlowId, dependsOnFlows, derivation, counterexample } =
      flow;
    if (
      new Set(dependsOnFlows).size !== dependsOnFlows.length ||
      dependsOnFlows.some((dependency) => !flows.has(dependency)) ||
      (parentFlowId && !dependsOnFlows.includes(parentFlowId))
    )
      throw new AcceptancePlanError(
        'REFERENCE',
        `Invalid flow dependencies in ${id}`,
      );
    if (
      !equalJsonData(
        flow.initialCredentials,
        credentialsOf(flow, data.execution),
      )
    )
      throw new AcceptancePlanError(
        'BINDING',
        `Invalid credential slots in ${id}`,
      );
    const source = derivation ?? counterexample;
    const sourceFlow = source && flows.get(source.sourceFlowId);
    const sourceStep = source && sourceFlow?.steps.get(source.sourceStepRef);
    const negativeSteps = flow.steps.filter(
      ({ provenance }) => provenance.purpose === 'negative',
    );
    if (
      negativeSteps.length !== Number(Boolean(source)) ||
      (sourceStep &&
        (!sameAuthor(sourceStep.provenance, negativeSteps[0]!.provenance) ||
          !matchesNegativeExecution(
            flow,
            sourceFlow!.flow,
            sourceStep,
            negativeSteps[0]!,
            data.execution,
          )))
    )
      throw new AcceptancePlanError(
        'PROVENANCE',
        `Invalid negative source in ${id}`,
      );
    const byOccurrence = new Map(
      flow.steps.map((step) => [step.occurrenceId, step]),
    );
    flows.set(id, { flow, steps: byOccurrence });
    const captureOrigins = new Map<
      string,
      { entityRef?: string; path: string }
    >();
    const seeds = new Map(flow.domainSeeds.map((seed) => [seed.ref, seed]));
    for (const seed of flow.domainSeeds)
      for (const [key, path] of Object.entries(seed.captures))
        captureOrigins.set(key, { entityRef: seed.entityRef, path });
    for (const occurrence of flow.steps)
      for (const [key, path] of Object.entries(occurrence.captures))
        captureOrigins.set(key, {
          entityRef: occurrence.route.entityRef,
          path,
        });
    for (const step of flow.steps) {
      const { route, occurrenceId, navigation, provenance } = step;
      const context = `${id}/${occurrenceId}`;
      const hasFact =
        provenance.purpose !== 'negative' &&
        provenance.kind !== 'read' &&
        !(
          provenance.kind === 'aggregate' && provenance.purpose === 'discovery'
        ) &&
        step.status >= 200 &&
        step.status < 300 &&
        step.status !== 204;
      if (hasFact !== (step.exampleRef !== undefined))
        throw new AcceptancePlanError(
          'REFERENCE',
          `Missing or unexpected example reference in ${context}`,
        );
      const fact = step.exampleRef ? data.examples[step.exampleRef] : undefined;
      if (step.exampleRef) {
        if (!fact)
          throw new AcceptancePlanError(
            'REFERENCE',
            `Unknown example in ${context}`,
          );
        if (!equalJsonData(fact.origin, provenance))
          throw new AcceptancePlanError(
            'PROVENANCE',
            `Wrong example origin in ${context}`,
          );
        if (
          unusedExamples.delete(step.exampleRef) &&
          digestOf(fact) !== step.exampleRef
        )
          throw new AcceptancePlanError(
            'BINDING',
            `Changed example in ${context}`,
          );
        if (provenance.kind === 'fixture') {
          const seed = seeds.get(occurrenceId);
          if (
            provenance.purpose !== 'preflight' ||
            step.stepKind !== 'domain_read' ||
            !seed ||
            seed.entityRef !== route.entityRef ||
            !equalJsonData(seed.values, fact.value)
          )
            throw new AcceptancePlanError(
              'PROVENANCE',
              `Invalid fixture binding in ${context}`,
            );
        }
        if (
          (step.generatedId !== undefined &&
            fact.value.id !== step.generatedId) ||
          Object.entries(step.inputs).some(
            ([key, value]) =>
              Object.hasOwn(fact.value, key) &&
              !equalJsonData(value, fact.value[key]),
          )
        )
          throw new AcceptancePlanError(
            'BINDING',
            `Example contradicts the call in ${context}`,
          );
      }
      const methodProbe =
        provenance.purpose === 'negative' &&
        derivation?.rule === 'method.notAllowed';
      const signature = compactCanonicalJson([
        methodProbe ? sourceStep?.route.method : route.method,
        route.path,
        route.itemPath,
        route.parameterEntityRefs,
        route.cacheContract,
        route.idempotencyHeader,
      ]);
      const routeBinding = compactCanonicalJson([
        route.operationId,
        signature,
        route.entityRef,
      ]);
      const opBinding = compactCanonicalJson([route.id, signature]);
      if (
        (routeBindings.has(route.id) &&
          routeBindings.get(route.id) !== routeBinding) ||
        (operationBindings.has(route.operationId) &&
          operationBindings.get(route.operationId) !== opBinding)
      )
        throw new AcceptancePlanError(
          'BINDING',
          `Conflicting route or operation in ${context}`,
        );
      routeBindings.set(route.id, routeBinding);
      operationBindings.set(route.operationId, opBinding);
      const method = methodProbe ? sourceStep!.route.method : route.method;
      if (
        !Object.hasOwn(
          data.openApiResponses,
          JSON.stringify([route.path, method.toLowerCase()]),
        )
      )
        throw new AcceptancePlanError(
          'BINDING',
          `Missing OpenAPI response binding in ${context}`,
        );
      const placeholders = (path: string) =>
        [...path.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1]!);
      const routeParameters = new Set(placeholders(route.path));
      const itemParameters = new Set(placeholders(route.itemPath));
      if (
        Object.keys(step.parameters).some((key) => !routeParameters.has(key)) ||
        Object.keys(route.parameterEntityRefs).some(
          (key) => !routeParameters.has(key) && !itemParameters.has(key),
        )
      )
        throw new AcceptancePlanError(
          'BINDING',
          `Unexpected route parameter in ${context}`,
        );
      for (const [parameter, capture] of Object.entries(step.parameters)) {
        const binding = captureOrigins.get(capture);
        const entityRef = route.parameterEntityRefs[parameter];
        if (
          entityRef &&
          binding?.entityRef &&
          binding.entityRef !== entityRef &&
          pointerOf(binding.path) === '/id'
        )
          throw new AcceptancePlanError(
            'BINDING',
            `Wrong resource capture in ${context}`,
          );
      }
      if (navigation.kind === 'follow-location') {
        const producer = byOccurrence.get(navigation.fromStepRef)!;
        if (
          (producer.status !== 201 &&
            producer.status !== 202 &&
            !producer.requiresLocation) ||
          producer.route.entityRef !== route.entityRef
        )
          throw new AcceptancePlanError(
            'BINDING',
            `Location does not bind the target resource in ${context}`,
          );
      }
      if (
        provenance.purpose === 'negative' &&
        sourceStep?.route.id !== route.id &&
        derivation?.rule !== 'state.breach_not_open' &&
        (navigation.kind !== 'follow-location' ||
          navigation.fromStepRef !== sourceStep?.occurrenceId)
      )
        throw new AcceptancePlanError(
          'PROVENANCE',
          `Negative route does not match its source in ${context}`,
        );
      if (step.conditionalGet && route.method !== 'GET')
        throw new AcceptancePlanError(
          'BINDING',
          `Conditional GET requires a GET operation in ${context}`,
        );
      if (navigation.kind === 'entry') {
        const path = navigation.path.split('?')[0]!;
        const missing =
          provenance.purpose === 'negative' &&
          derivation?.rule === 'resource.missing' &&
          /^\/.*\/__missing__$/.test(path) &&
          path.slice(0, path.lastIndexOf('/')) ===
            route.path.slice(0, route.path.lastIndexOf('/'));
        if (
          placeholders(path).some(
            (key) => !Object.hasOwn(step.parameters, key),
          ) ||
          (!missing && path !== route.path && !pathMatches(route.path, path))
        )
          throw new AcceptancePlanError(
            'BINDING',
            `Entry path contradicts its route in ${context}`,
          );
      }
      if (
        methodProbe &&
        (route.method === sourceStep?.route.method ||
          !step.expectedAllow?.includes(sourceStep!.route.method) ||
          step.expectedAllow.includes(route.method))
      )
        throw new AcceptancePlanError(
          'BINDING',
          `Contradictory method probe in ${context}`,
        );
      for (const [name, origin] of Object.entries(step.fields ?? {}))
        if (name !== origin.name || route.entityRef !== origin.entityRef)
          throw new AcceptancePlanError(
            'PROVENANCE',
            `Invalid response field origin in ${context}`,
          );
      const assertions = new Map<string, unknown>();
      for (const [path, expected] of Object.entries(step.assertions)) {
        const pointer = pointerOf(path);
        if (
          assertions.has(pointer) &&
          !equalJsonData(assertions.get(pointer), expected)
        )
          throw new AcceptancePlanError(
            'BINDING',
            `Contradictory response assertions in ${context}`,
          );
        if (fact) {
          const [key, ...nested] = parseResponsePath(path);
          if (
            typeof key === 'string' &&
            !nested.length &&
            Object.hasOwn(fact.value, key) &&
            !equalJsonData(fact.value[key], expected)
          )
            throw new AcceptancePlanError(
              'BINDING',
              `Example contradicts response assertion ${path} in ${context}`,
            );
        }
        assertions.set(pointer, expected);
      }
      const problemCode = assertions.get('/code');
      if (
        step.status >= 400 &&
        typeof problemCode === 'string' &&
        (assertions.get('/status') !== step.status ||
          assertions.get('/type') !==
            problemTypeUri(problemCode as ProblemCode))
      )
        throw new AcceptancePlanError(
          'BINDING',
          `Contradictory problem status or type in ${context}`,
        );
      const rows = obligationsOf(flow, step);
      if (building) {
        if (
          new Set(rows.map(({ obligationId }) => obligationId)).size !==
          rows.length
        )
          throw new AcceptancePlanError(
            'OBLIGATION',
            `Duplicate obligations in ${context}`,
          );
        data.obligations.push(...rows);
        continue;
      }
      for (const obligation of rows) {
        if (
          !equalJsonData(obligations.get(obligation.obligationId), obligation)
        )
          throw new AcceptancePlanError(
            'OBLIGATION',
            `Missing or inconsistent obligation ${obligation.obligationId}`,
          );
        obligations.delete(obligation.obligationId);
      }
    }
  }
  if (unusedExamples.size)
    throw new AcceptancePlanError(
      'REFERENCE',
      'Unreferenced example in acceptance plan',
    );
  if (obligations.size)
    throw new AcceptancePlanError(
      'OBLIGATION',
      'Obligation references an unknown flow or occurrence',
    );
  const readinessIds = new Set<string>();
  for (const report of data.storyReadiness) {
    const stepKeys = report.steps.flatMap(({ stepKey }) =>
      stepKey === undefined ? [] : [stepKey],
    );
    const flow = flows.get(report.storyId)?.flow;
    const compiled = (flow?.origin === 'authored' ? flow.steps : []).filter(
      ({ provenance }) =>
        provenance.kind === 'story' && provenance.purpose === undefined,
    );
    if (
      readinessIds.has(report.storyId) ||
      new Set(stepKeys).size !== stepKeys.length ||
      report.steps.length !== report.totalSteps ||
      report.compiledPrefixLength !== compiled.length ||
      report.compiledPrefixLength > report.totalSteps ||
      report.modelingReadyPrefixLength > report.totalSteps ||
      report.steps.some((row, index) => {
        const step = compiled[index];
        if (!step) return row.status === 'compiled';
        return (
          row.status !== 'compiled' ||
          row.stepSequence !== index + 1 ||
          row.stepKey !== step.occurrenceId ||
          row.stepId !== step.provenance.stepRef ||
          !equalJsonData(row.callStack, step.provenance.callStack)
        );
      }) ||
      (!report.template &&
        report.fullyReady !==
          (report.compiledPrefixLength === report.totalSteps))
    )
      throw new AcceptancePlanError(
        'PROVENANCE',
        `Inconsistent readiness for ${report.storyId}`,
      );
    readinessIds.add(report.storyId);
  }
}

function pathMatches(template: string, path: string): boolean {
  const expected = template.split('/');
  const actual = path.split('/');
  return (
    expected.length === actual.length &&
    expected.every(
      (segment, index) =>
        segment === actual[index] ||
        (/^\{[^{}]+\}$/.test(segment) && Boolean(actual[index])),
    )
  );
}
