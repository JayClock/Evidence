import { z } from 'zod';
import { digestOf } from '@evidence/model-core';
import { excerptOpenApiOperation } from '@evidence/api/delivery';
import { acceptanceObligationId } from './acceptancePlan.js';
import {
  acceptancePlanSchema,
  type AcceptanceObligation,
} from './acceptancePlanSchema.js';
import {
  contractDigestSchema,
  equalJsonData,
  generateContractSchema,
  readVersionedContract,
  RuleASTSyntaxSchema,
  RuleTriggerSchema,
  type RuleAST,
} from '@evidence/schema';
import { entryPath, name } from './suiteProtocol.js';
import { domainSeedResourceId } from './pathValues.js';
import { sameAuthor } from './negativePlanBindings.js';

const planData = acceptancePlanSchema.shape.data.shape;
const flow = planData.flows.element.shape;
const step = flow.steps.element;
const jsonObject = z.record(z.string(), z.json());
const names = z.array(name);
export const implementationSliceKeySchema = z
  .string()
  .regex(/^cap-[a-z0-9-]{1,40}-[0-9a-f]{64}$/);
export const implementationOccurrenceSchema = z.strictObject({
  flowId: name,
  occurrenceId: name,
});
export const implementationSourceLocationSchema = z.strictObject({
  // A portable, model-root-relative JSON file. Names may contain Unicode and spaces.
  file: z.string().regex(
    // eslint-disable-next-line no-control-regex -- Filesystem control characters are unsafe in portable source references.
    /^(?:(?!\.)[^/\\:\x00-\x1f\x7f]+\/)+(?!\.)[^/\\:\x00-\x1f\x7f]+\.json(?![\s\S])/,
  ),
  pointer: z.string().regex(/^#(?:\/(?:[^~#]|~[01])*)?$/),
});
export const implementationSeedSchema = flow.domainSeeds.element.extend({
  flowId: name,
  instanceId: name,
});

const navigationAddress = z.strictObject({
  sourceRouteId: name,
  targetRouteId: name,
  targetSliceKey: implementationSliceKeySchema.optional(),
  rel: name,
  hrefTemplate: name,
});
export const implementationNavigationSchema = z.discriminatedUnion('kind', [
  navigationAddress.extend({
    kind: z.literal('link'),
    name: name.optional(),
    cardinality: z.enum(['single', 'many']),
    templated: z.boolean(),
  }),
  navigationAddress.extend({ kind: z.literal('action') }),
]);

export const implementationSliceVersion = 2;

const route = z.strictObject({
  routeId: name,
  operationId: name,
  method: step.shape.route.shape.method,
  path: entryPath,
  itemPath: entryPath,
  pointer: z.string().regex(/^#\/paths\//),
  operation: jsonObject,
  parameters: z.array(z.json()).optional(),
  references: z.record(z.string().regex(/^#\//), z.json()),
  contextRef: name,
  entityRef: name,
  purpose: name,
  allowedRoles: names,
  contract: z.strictObject({
    fields: z.array(jsonObject),
    derived: z.array(jsonObject),
    stamped: z.array(jsonObject),
    serviceIds: z.array(jsonObject),
    serviceValues: z.array(jsonObject),
    outputFields: z.array(jsonObject),
    forbiddenFields: z.array(
      z.strictObject({
        name,
        reason: z.enum([
          'caller',
          'derived',
          'service-time',
          'service-id',
          'service-value',
        ]),
      }),
    ),
    domainWrite: z
      .strictObject({
        rootRef: name,
        ownerRoleRefs: names,
        requiresIfMatch: z.boolean(),
      })
      .optional(),
    requiresAuth: z.boolean().optional(),
    cacheContract: step.shape.route.shape.cacheContract,
    idempotencyHeader: step.shape.route.shape.idempotencyHeader,
    capabilities: z.array(jsonObject),
    ruleRefs: z.strictObject({
      guards: names,
      derivations: names,
      invariants: names,
      completions: names,
      breaches: names,
    }),
    contractRef: name.nullable(),
    requestRef: name.nullable(),
    confirmationRef: name.nullable(),
    shape: z.enum(['singleton', 'collection']),
    uniquenessScope: jsonObject.optional(),
    parameterEntityRefs: z.record(z.string(), name),
    lineageRefs: names,
    causalPredecessors: names,
    channelBasisRef: name.optional(),
    subjectInputs: z.array(jsonObject).optional(),
    exposure: z.enum(['external', 'internal']),
    breachBranch: jsonObject.optional(),
  }),
  canonicalReadRouteId: name.optional(),
  activatedByStories: names,
  status: z.enum(['exercised', 'unexercised']),
});
const implementationCaseSchema = implementationOccurrenceSchema.extend({
  tier: flow.tier,
  origin: flow.origin,
  parentFlowId: flow.parentFlowId,
  initialCredentials: flow.initialCredentials,
  step,
  obligations: planData.obligations,
  calculations: z.array(
    z.strictObject({ ruleRef: name, field: name, display: name }),
  ),
  dependsOn: z.array(implementationSliceKeySchema),
  seeds: z.array(implementationSeedSchema),
  negativeOf: implementationOccurrenceSchema.optional(),
  derivation: flow.derivation,
  counterexample: flow.counterexample,
});

export const implementationPrefixCheckSchema =
  planData.obligations.element.pick({
    assertion: true,
    origin: true,
    requires: true,
  });
export const implementationDerivedPrefixSchema =
  implementationOccurrenceSchema.extend({
    routeId: name,
    failureOccurrenceId: name,
    checkRefs: z.array(z.int().nonnegative()).nonempty(),
  });
const prefixCheck = implementationPrefixCheckSchema;
const derivedPrefix = implementationDerivedPrefixSchema;

export const implementationSliceSchema = z.strictObject({
  kind: z.literal('ImplementationSlice'),
  schemaVersion: z.literal(implementationSliceVersion),
  source: z.strictObject({
    kind: z.literal('model'),
    modelId: name,
    contentDigest: contractDigestSchema,
    policyDigest: contractDigestSchema,
  }),
  data: z.strictObject({
    sliceKey: implementationSliceKeySchema,
    identity: z.strictObject({
      contextRef: name,
      capabilityRef: name,
      kind: z.enum(['read', 'write']),
    }),
    summary: name,
    entityRefs: names,
    dependsOn: z.array(implementationSliceKeySchema),
    operations: z.array(route).nonempty(),
    supportingReads: z.array(route),
    cases: z.array(implementationCaseSchema),
    derivedPrefixes: z.array(derivedPrefix),
    prefixChecks: z.array(prefixCheck),
    firstCase: implementationOccurrenceSchema.optional(),
    coverage: z.discriminatedUnion('status', [
      z.strictObject({
        status: z.literal('exercised'),
        unexercisedRouteIds: names,
      }),
      z.strictObject({
        status: z.literal('unexercised'),
        unexercisedRouteIds: names,
        reason: name,
      }),
    ]),
    rules: z.array(
      z.strictObject({
        id: name,
        source: implementationSourceLocationSchema,
        definition: jsonObject,
        reads: z.array(
          z.strictObject({ entityRef: name, attribute: name, binding: name }),
        ),
        unknownReads: z.array(
          z.strictObject({ alias: name, entityId: name.optional() }),
        ),
      }),
    ),
    navigation: z.array(implementationNavigationSchema),
    requestLifecycles: z.array(
      z.strictObject({
        requestRef: name,
        stateField: z.literal('requestState'),
        initialState: z.literal('open'),
        terminalStates: z.tuple([
          z.literal('completed'),
          z.literal('breached'),
        ]),
        transitions: z.array(
          z.strictObject({
            from: z.literal('open'),
            to: z.enum(['completed', 'breached']),
            event: RuleTriggerSchema.shape.event,
            ruleRef: name,
            operationIds: names,
          }),
        ),
      }),
    ),
    asyncSeams: z.array(jsonObject),
    variationPoints: z.array(jsonObject),
    skippedDerivations: planData.skippedDerivations.unwrap(),
  }),
});

export type ImplementationSlice = z.infer<typeof implementationSliceSchema>;
export type ImplementationCase = z.infer<typeof implementationCaseSchema>;
export type ImplementationSeed = z.infer<typeof implementationSeedSchema>;
export type ImplementationOccurrence = z.infer<
  typeof implementationOccurrenceSchema
>;
export type ImplementationOperation = z.infer<typeof route>;
export type ImplementationDerivedPrefix = z.infer<typeof derivedPrefix>;
export type ImplementationPrefixCheck = z.infer<typeof prefixCheck>;

/** Resolve the exact formal obligations of a replayed prefix request. */
export function implementationPrefixObligations(
  data: ImplementationSlice['data'],
  { flowId, occurrenceId, routeId, checkRefs }: ImplementationDerivedPrefix,
): AcceptanceObligation[] {
  const operationId =
    routeId === 'api.root'
      ? 'getApiRoot'
      : data.operations.find((operation) => operation.routeId === routeId)!
          .operationId;
  return checkRefs.map((ref) => {
    const check = data.prefixChecks[ref]!;
    return {
      ...check,
      flowId,
      occurrenceId,
      operationId,
      obligationId: acceptanceObligationId(
        flowId,
        occurrenceId,
        check.assertion,
      ),
    };
  });
}

export const implementationOccurrenceKey = ({
  flowId,
  occurrenceId,
}: ImplementationOccurrence) => JSON.stringify([flowId, occurrenceId]);

export function implementationSliceKey(
  identity: ImplementationSlice['data']['identity'],
) {
  const slug =
    identity.kind +
    '-' +
    identity.capabilityRef.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `cap-${slug.slice(0, 40)}-${digestOf(identity).slice('sha256:'.length)}`;
}

export const implementationSemanticDigest = (
  data: ImplementationSlice['data'],
  policyDigest: string,
) => digestOf({ data, policyDigest });

const ruleCategory = {
  precondition: 'guards',
  eligibility: 'guards',
  derivation: 'derivations',
  invariant: 'invariants',
  completion: 'completions',
  breach: 'breaches',
} satisfies Record<
  RuleAST['kind'],
  keyof ImplementationOperation['contract']['ruleRefs']
>;

export function validateImplementationSlice(
  input: unknown,
  commandsByEntity?: ReadonlyMap<string, readonly { operationId: string }[]>,
): ImplementationSlice {
  const slice = readVersionedContract(
    implementationSliceSchema,
    input,
    'SLICE_SHAPE',
  );
  const { data, source } = slice;
  if (
    data.sliceKey !== implementationSliceKey(data.identity) ||
    data.dependsOn.includes(data.sliceKey) ||
    new Set(data.dependsOn).size !== data.dependsOn.length
  )
    throw new Error(`SLICE_IDENTITY: ${data.sliceKey}`);
  const operations = new Map(
    data.operations.map((operation) => [operation.routeId, operation]),
  );
  const all = [...data.operations, ...data.supportingReads];
  const supporting = new Map(
    data.supportingReads.map((operation) => [operation.routeId, operation]),
  );
  if (
    new Set(all.map(({ routeId }) => routeId)).size !== all.length ||
    new Set(all.map(({ operationId }) => operationId)).size !== all.length
  )
    throw new Error(
      `SLICE_OPERATION: duplicated operation in ${data.sliceKey}`,
    );
  const rules = data.rules.map(({ id, definition }) => {
    const parsed = RuleASTSyntaxSchema.safeParse(definition);
    if (!parsed.success || parsed.data.id !== id)
      throw new Error(`SLICE_RULE: ${id}`);
    return parsed.data;
  });
  if (new Set(rules.map(({ id }) => id)).size !== rules.length)
    throw new Error(`SLICE_RULE: duplicate rule in ${data.sliceKey}`);
  const rulesBySubject = Map.groupBy(rules, (rule) =>
    rule.kind === 'derivation'
      ? rule.target.entityRef
      : rule.trigger.subjectRef,
  );
  const commandRoutes =
    commandsByEntity ??
    Map.groupBy(
      all.filter(({ method }) => method === 'POST'),
      ({ entityRef }) => entityRef,
    );
  const visibleRouteIds = new Set(all.map(({ routeId }) => routeId));
  const lifecycleEntities = new Set(
    all
      .filter(({ contract, entityRef }) => contract.requestRef === entityRef)
      .map(({ entityRef }) => entityRef),
  );
  for (const { sourceRouteId, rel } of data.navigation)
    if (!visibleRouteIds.has(sourceRouteId))
      throw new Error(`SLICE_NAVIGATION: ${sourceRouteId}/${rel}`);
  const decisions = Map.groupBy(
    rules.flatMap((rule) =>
      rule.kind === 'completion' || rule.kind === 'breach'
        ? [{ id: rule.id, kind: rule.kind, trigger: rule.trigger }]
        : [],
    ),
    ({ trigger }) => trigger.requestRef ?? trigger.subjectRef,
  );
  for (const { requestRef, transitions } of data.requestLifecycles) {
    if (!lifecycleEntities.delete(requestRef))
      throw new Error(`SLICE_LIFECYCLE: ${requestRef}`);
    const expected = new Map(
      decisions.get(requestRef)?.map((rule) => [rule.id, rule]),
    );
    for (const { ruleRef, to, event, operationIds } of transitions) {
      const rule = expected.get(ruleRef);
      if (
        rule?.kind !== (to === 'completed' ? 'completion' : 'breach') ||
        rule.trigger.event !== event
      )
        throw new Error(`SLICE_LIFECYCLE: ${requestRef}/${ruleRef}`);
      const commands =
        event !== 'on_emit'
          ? []
          : (commandRoutes.get(rule.trigger.subjectRef) ?? []);
      const bound = new Set(operationIds);
      if (
        bound.size !== operationIds.length ||
        ((commandsByEntity || event !== 'on_emit') &&
          bound.size !== commands.length) ||
        commands.some(({ operationId }) => !bound.has(operationId)) ||
        (!commandsByEntity &&
          all.some(
            ({ operationId, method, entityRef }) =>
              bound.has(operationId) &&
              (method !== 'POST' || entityRef !== rule.trigger.subjectRef),
          ))
      )
        throw new Error(
          `SLICE_LIFECYCLE: ${requestRef}/${ruleRef} operation binding`,
        );
      expected.delete(ruleRef);
    }
    if (expected.size)
      throw new Error(`SLICE_LIFECYCLE: missing decision for ${requestRef}`);
  }
  if (lifecycleEntities.size)
    throw new Error(
      `SLICE_LIFECYCLE: missing ${lifecycleEntities.values().next().value}`,
    );
  for (const {
    operation,
    path,
    method,
    operationId,
    pointer,
    parameters,
    references,
    canonicalReadRouteId,
    routeId,
    entityRef,
    itemPath,
    contract: { ruleRefs },
  } of all) {
    const expected = Map.groupBy(
      rulesBySubject.get(entityRef) ?? [],
      ({ kind }) => ruleCategory[kind],
    );
    for (const category of Object.keys(ruleRefs) as (keyof typeof ruleRefs)[]) {
      const bound = new Set(ruleRefs[category]);
      const required = expected.get(category) ?? [];
      if (
        bound.size !== ruleRefs[category].length ||
        bound.size !== required.length ||
        required.some(({ id }) => !bound.has(id))
      )
        throw new Error(`SLICE_RULE: ${routeId}/${category}`);
    }
    const excerpt = excerptOpenApiOperation(
      { paths: { [path]: { [method.toLowerCase()]: operation, parameters } } },
      { path, method, operationId },
      (ref) => (Object.hasOwn(references, ref) ? references[ref] : undefined),
    );
    if (
      excerpt.pointer !== pointer ||
      !equalJsonData(excerpt.references, references)
    )
      throw new Error(`SLICE_OPENAPI_REF: ${pointer}`);
    if (canonicalReadRouteId) {
      const read =
        operations.get(canonicalReadRouteId) ??
        supporting.get(canonicalReadRouteId);
      if (
        read?.method !== 'GET' ||
        read.path !== itemPath ||
        read.entityRef !== entityRef
      )
        throw new Error(`SLICE_OPERATION: wrong detail read for ${routeId}`);
    }
  }
  const authored = data.cases.filter(({ origin }) => origin === 'authored');
  const authoredByOccurrence = new Map(
    authored.map((item) => [implementationOccurrenceKey(item), item]),
  );
  const authoredByFlow = Map.groupBy(authored, ({ flowId }) => flowId);
  const prefixesByFlow = Map.groupBy(
    data.derivedPrefixes,
    ({ flowId }) => flowId,
  );
  const instances = new Set<string>();
  const obligations = new Set<string>();
  for (const item of data.cases) {
    const key = implementationOccurrenceKey(item);
    const { step, flowId, occurrenceId } = item;
    const operation = operations.get(step.route.id);
    const methodProbe = item.derivation?.rule === 'method.notAllowed';
    if (
      instances.has(key) ||
      occurrenceId !== step.occurrenceId ||
      operation?.operationId !== step.route.operationId ||
      operation.path !== step.route.path ||
      operation.itemPath !== step.route.itemPath ||
      operation.entityRef !== step.route.entityRef ||
      (!methodProbe && operation.method !== step.route.method)
    )
      throw new Error(`SLICE_OCCURRENCE: ${key}`);
    instances.add(key);
    if (step.asyncPoll) {
      const { canonicalReadRouteId } = operation;
      if (
        !canonicalReadRouteId ||
        step.asyncPoll.results.some(
          ({ name }) =>
            data.navigation.filter(
              (link) =>
                link.sourceRouteId === canonicalReadRouteId &&
                link.kind === 'link' &&
                link.rel === 'ev:result' &&
                link.name === name,
            ).length !== 1,
        )
      )
        throw new Error(`SLICE_POLL: ${key}`);
    }
    const seedRefs = new Set<string>();
    for (const seed of item.seeds) {
      if (
        seed.flowId !== flowId ||
        seed.instanceId !== domainSeedResourceId(seed.ref, seed.values) ||
        seedRefs.has(seed.ref) ||
        seed.dependsOn.some((ref) => !seedRefs.has(ref))
      )
        throw new Error(`SLICE_SEED: ${key}/${seed.ref}`);
      seedRefs.add(seed.ref);
    }
    if (
      item.dependsOn.includes(data.sliceKey) ||
      (item.origin === 'authored' &&
        item.dependsOn.some(
          (dependency) => !data.dependsOn.includes(dependency),
        ))
    )
      throw new Error(`SLICE_DEPENDENCY: ${key}`);
    for (const obligation of item.obligations) {
      if (
        obligations.has(obligation.obligationId) ||
        obligation.flowId !== flowId ||
        obligation.occurrenceId !== occurrenceId ||
        obligation.operationId !== operation.operationId ||
        obligation.obligationId !==
          acceptanceObligationId(flowId, occurrenceId, obligation.assertion)
      )
        throw new Error(`SLICE_OBLIGATION: ${obligation.obligationId}`);
      obligations.add(obligation.obligationId);
    }
    const negative = item.derivation ?? item.counterexample;
    if (item.origin === 'authored') {
      if (item.negativeOf || negative || step.provenance.purpose === 'negative')
        throw new Error(`SLICE_NEGATIVE_SOURCE: ${key}`);
      continue;
    }
    if (
      !negative ||
      (item.origin === 'derived'
        ? !item.derivation || item.counterexample
        : !item.counterexample || item.derivation) ||
      step.provenance.purpose !== 'negative' ||
      item.parentFlowId !== negative.sourceFlowId ||
      item.negativeOf?.flowId !== negative.sourceFlowId ||
      item.negativeOf.occurrenceId !== negative.sourceStepRef
    )
      throw new Error(`SLICE_NEGATIVE_SOURCE: ${key}`);

    const rule = item.derivation?.rule;
    const { sourceFlowId, sourceStepRef } = negative;
    const original = authoredByOccurrence.get(
      implementationOccurrenceKey(item.negativeOf),
    );
    // Canonical detail probes and breach checks can live on a different card.
    const detail =
      (rule === 'auth.unauthenticated' ||
        rule === 'auth.foreign_instance' ||
        rule === 'cache.conditional_get') &&
      step.route.method === 'GET' &&
      step.navigation.kind === 'follow-location' &&
      step.navigation.fromStepRef === sourceStepRef;
    const breach =
      rule === 'state.breach_not_open' &&
      step.dependencies.includes(sourceStepRef);
    if (!original) {
      if (!detail && !breach) throw new Error(`SLICE_NEGATIVE_SOURCE: ${key}`);
      continue;
    }
    const sourceStep = original.step;
    const sameRoute = sourceStep.route.id === step.route.id;
    if (
      !sameAuthor(sourceStep.provenance, step.provenance) ||
      (sameRoute
        ? rule === 'state.breach_not_open' ||
          (methodProbe
            ? sourceStep.route.method !== 'GET'
            : sourceStep.route.method !== step.route.method)
        : !(detail && sourceStep.route.entityRef === step.route.entityRef) &&
          !(
            breach &&
            item.derivation?.distinguishingKey === sourceStep.route.entityRef
          ))
    )
      throw new Error(`SLICE_NEGATIVE_SOURCE: ${key}`);

    // Authored rule examples and domain rule probes can choose a different
    // prefix length to exercise the required aggregate state.
    if (!rule || rule === 'domain.before_write' || rule === 'domain.on_write')
      continue;
    // When an authored step is expanded more than once with the same origin,
    // its copied occurrences distinguish which execution the probe was built for.
    const throughSource = !sameRoute || rule === 'state.duplicate_singleton';
    const replayed = prefixesByFlow.get(flowId);
    let beforeSource = true;
    for (const sibling of authoredByFlow.get(sourceFlowId) ?? []) {
      if (sibling === original) {
        beforeSource = false;
        continue;
      }
      if (
        sibling.step.route.id === sourceStep.route.id &&
        sameAuthor(sibling.step.provenance, sourceStep.provenance) &&
        Boolean(
          replayed?.some(
            (prefix) => prefix.occurrenceId === sibling.occurrenceId,
          ),
        ) !== beforeSource
      )
        throw new Error(`SLICE_NEGATIVE_SOURCE: ${key}`);
    }
    if (
      throughSource !==
      Boolean(replayed?.some((prefix) => prefix.occurrenceId === sourceStepRef))
    )
      throw new Error(`SLICE_NEGATIVE_SOURCE: ${key}`);
  }
  const usedChecks = new Set<number>();
  for (const prefix of data.derivedPrefixes) {
    const { routeId, occurrenceId, failureOccurrenceId, checkRefs } = prefix;
    const key = implementationOccurrenceKey(prefix);
    if (
      instances.has(key) ||
      occurrenceId === failureOccurrenceId ||
      (!operations.has(routeId) && routeId !== 'api.root') ||
      checkRefs.some((ref) => ref >= data.prefixChecks.length)
    )
      throw new Error(`SLICE_PREFIX: ${key}`);
    instances.add(key);
    for (const ref of checkRefs) usedChecks.add(ref);
    for (const { obligationId } of implementationPrefixObligations(
      data,
      prefix,
    )) {
      if (obligations.has(obligationId))
        throw new Error(`SLICE_OBLIGATION: ${obligationId}`);
      obligations.add(obligationId);
    }
  }
  if (usedChecks.size !== data.prefixChecks.length)
    throw new Error(`SLICE_PREFIX_CHECKS: ${data.sliceKey}`);
  const first = data.cases.find(({ origin }) => origin === 'authored');
  const missing = data.operations
    .filter(({ routeId, status }) => {
      const exercised = data.cases.some(
        ({ step, origin }) =>
          origin === 'authored' && step.route.id === routeId,
      );
      if (exercised !== (status === 'exercised'))
        throw new Error(`SLICE_COVERAGE: ${routeId}`);
      return !exercised;
    })
    .map(({ routeId }) => routeId);
  if (
    !equalJsonData(
      data.firstCase,
      first && { flowId: first.flowId, occurrenceId: first.occurrenceId },
    ) ||
    data.coverage.status !== (first ? 'exercised' : 'unexercised') ||
    !equalJsonData(data.coverage.unexercisedRouteIds, missing)
  )
    throw new Error(`SLICE_COVERAGE: ${data.sliceKey}`);
  if (
    source.contentDigest !==
    implementationSemanticDigest(data, source.policyDigest)
  )
    throw new Error(`SLICE_SEMANTIC_DIGEST: ${data.sliceKey}`);
  return slice;
}

export const generateImplementationSliceSchema = () =>
  generateContractSchema('implementation-slice', implementationSliceSchema);
