import { z } from 'zod';
import { parseResponsePath } from '@evidence/fulfillment';
import {
  deliveryAuthSchema,
  DYNAMIC_PROBLEM_CONTRACTS,
  workspaceConfigSchema,
  WORKSPACE_ACCEPTANCE_LIMITS,
} from '@evidence/delivery-contracts';
import { StoryKindSchema } from '@evidence/schema';
import {
  acceptanceTiers,
  negativeDerivationRules,
  type SuiteProjection,
} from './types.js';

const data = z.record(z.string(), z.json());
const bindings = z.record(z.string(), z.string());
export const entryPath = z.string().regex(/^\/(?![/\\])[^\\?#]*$/);
export const name = z.string().min(1);
const pollResult = z.strictObject({
  name,
  afterStepRef: name,
  parameters: bindings,
  readerRoleRef: name,
  omitAuth: z.literal(true).optional(),
});
const navigation = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('entry'),
    path: z.string().regex(/^\/(?![/\\])[^\\#]*$/),
  }),
  z.strictObject({ kind: z.literal('follow-location'), fromStepRef: name }),
  z.strictObject({
    kind: z.literal('follow-hal'),
    fromStepRef: name,
    rel: name,
    name: name.optional(),
  }),
]);
const hypermediaRequirements = {
  requiredLinkRels: z.array(name),
  forbiddenLinkRels: z.array(name).optional(),
};
const networkLayerCoverage = z
  .strictObject({
    total: z.number().int().nonnegative(),
    covered: z.number().int().nonnegative(),
    ratio: z.number().min(0).max(1),
    uncovered: z.array(
      z.strictObject({ id: name, sourceId: name, targetId: name, rel: name }),
    ),
  })
  .refine(
    ({ total, covered, ratio, uncovered }) =>
      total === covered + uncovered.length &&
      ratio === (total ? covered / total : 1),
    'Inconsistent network coverage counts',
  );
export const suiteStepSchema = z.strictObject({
  ref: z.string().min(1),
  stepKind: z
    .enum(['domain_read', 'aggregate_read', 'domain_write'])
    .optional(),
  ifMatchFrom: name.optional(),
  staleIfMatch: z.literal(true).optional(),
  singletonLocation: z.literal(true).optional(),
  seedFallbackPath: entryPath.optional(),
  expectedAllow: z.array(name).optional(),
  instanceLabel: name.optional(),
  contextRef: name,

  navigation,
  dependencies: z.array(name),
  route: z.strictObject({
    method: z.enum(['GET', 'POST', 'PATCH', 'PUT', 'DELETE']),
    path: entryPath,
    operationId: name.optional(),
    requiresAuth: z.boolean().optional(),
    cacheContract: z
      .strictObject({
        cacheControl: name,
        vary: z.array(name),
        supportsEtag: z.boolean(),
      })
      .optional(),
    idempotencyHeader: z
      .strictObject({
        name: z.string().regex(/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/),
        required: z.boolean(),
        payloadMismatchStatus: z.literal(
          DYNAMIC_PROBLEM_CONTRACTS['idempotency.conflict'].allowedStatuses,
        ),
      })
      .optional(),
  }),
  asOf: z.iso.datetime({ offset: true }),
  actingRoleRef: z.string().min(1),
  actorSlot: z.enum(['primary', 'foreign']).optional(),
  omitAuth: z.literal(true).optional(),
  idempotencyMode: z.enum(['replay', 'conflict']).optional(),
  idempotencyInitialStatus: z.literal([201, 202]).optional(),
  idempotencyConflictInputs: data.optional(),
  conditionalGet: z.literal(true).optional(),
  raceCount: z
    .number()
    .int()
    .min(2)
    .max(WORKSPACE_ACCEPTANCE_LIMITS.singletonRaceConcurrency.max)
    .optional(),
  status: z.number().int().min(100).max(599),
  requiresLocation: z.literal(true).optional(),
  generatedId: name.optional(),
  ...hypermediaRequirements,
  asyncPoll: z
    .strictObject({
      maxAttempts: z.number().int().positive().max(1000),
      intervalMs: z.number().int().nonnegative().max(2147483647),
      ...hypermediaRequirements,
      results: z.array(pollResult),
      omitAuth: z.literal(true).optional(),
    })
    .optional(),
  inputs: data,
  assertions: data,
  capabilityResults: z
    .record(
      z.string(),
      z.discriminatedUnion('ok', [
        z.strictObject({ ok: z.literal(true), outputs: data }),
        z.strictObject({
          ok: z.literal(false),
          errorCode: name,
          message: z.string().optional(),
        }),
      ]),
    )
    .optional(),
  responseSchemaRef: name.optional(),
  parameters: bindings,
  captures: bindings,
});
export const suiteFlowSchema = z.strictObject({
  id: z.string().min(1),
  origin: z.enum(['authored', 'derived', 'rule_counterexample']),
  primaryContextRef: name.optional(),
  storyKind: StoryKindSchema,
  tier: z.enum(acceptanceTiers),
  parentFlowId: name.optional(),
  derivation: z
    .strictObject({
      rule: z.enum(negativeDerivationRules),
      sourceFlowId: name,
      sourceStepRef: name,
      distinguishingKey: name,
    })
    .optional(),
  counterexample: z
    .strictObject({
      ruleRef: name,
      counterexampleId: name,
      title: name,
      sourceFlowId: name,
      sourceStepRef: name,
    })
    .optional(),
  tags: z.array(z.string()).optional(),
  domainSeeds: z.array(
    z.strictObject({
      ref: name,
      entityRef: name,
      path: entryPath.refine((path) => !/[{}]/.test(path)).nullable(),
      dependsOn: z.array(name),
      values: data,
      captures: bindings,
    }),
  ),
  steps: z.array(z.int().nonnegative()).nonempty(),
});
const suiteStagePoliciesSchema = z
  .array(
    z.strictObject({
      tier: z.enum(acceptanceTiers),
      bailOnFailure: z.boolean(),
      maxConcurrency: z.number().int().positive().safe().optional(),
    }),
  )
  .length(acceptanceTiers.length)
  .refine(
    (stages) =>
      stages.every(({ tier }, index) => tier === acceptanceTiers[index]),
    'Expected one stage policy per acceptance tier in canonical order',
  );

export const suiteProjectionSchema = z.strictObject({
  modelId: z.string().min(1),
  execution: z.strictObject({
    curieHrefTemplate: z.string().optional(),
    auth: deliveryAuthSchema,
    acceptance: workspaceConfigSchema.shape.acceptance,
  }),
  skippedDerivations: z
    .array(
      z.strictObject({
        rule: z.enum(negativeDerivationRules),
        sourceFlowId: name,
        sourceStepRef: name,
        reason: name,
      }),
    )
    .optional(),
  responseSchemas: z.record(z.string(), data).optional(),
  networkCoverage: z
    .strictObject({
      domainRead: networkLayerCoverage.optional(),
      domainWrite: networkLayerCoverage.optional(),
      transition: networkLayerCoverage,
      breach: networkLayerCoverage,
    })
    .optional(),
  stages: suiteStagePoliciesSchema,
  flows: z.array(suiteFlowSchema).nonempty(),
});
export function validateSuiteReferences(projection: SuiteProjection): void {
  suiteStagePoliciesSchema.parse(projection.stages);
  // Keep step indexes only for validated authored flows, which can be sources.
  const seenFlows = new Map<string, ReadonlyMap<string, number> | undefined>();
  function validateSource(
    sourceFlowId: string,
    sourceStepRef: string,
    context: string,
  ) {
    const sourceSteps = seenFlows.get(sourceFlowId);
    if (!sourceSteps)
      throw new Error(
        `Acceptance source flow '${sourceFlowId}' must be authored in ${context}`,
      );
    if (!sourceSteps.has(sourceStepRef))
      throw new Error(
        `Unknown acceptance source step '${sourceStepRef}' in flow '${sourceFlowId}' for ${context}`,
      );
  }
  let previousTier = -1;
  for (const {
    id,
    origin,
    tier,
    parentFlowId,
    derivation,
    counterexample,
    steps,
    domainSeeds,
  } of projection.flows) {
    const rank = acceptanceTiers.indexOf(tier);
    if (rank < previousTier)
      throw new Error(`Invalid acceptance tier order in ${id}`);
    if (seenFlows.has(id))
      throw new Error(`Duplicate acceptance flow ID: ${id}`);
    if (parentFlowId !== undefined && !seenFlows.has(parentFlowId))
      throw new Error(`Parent flow '${parentFlowId}' must precede '${id}'`);
    if (
      (derivation !== undefined) !== (origin === 'derived') ||
      (counterexample !== undefined) !== (origin === 'rule_counterexample')
    )
      throw new Error(`Invalid acceptance provenance metadata in ${id}`);
    const expectedOrigin =
      tier === 'derived_negative'
        ? 'derived'
        : tier === 'rule_counterexample'
          ? 'rule_counterexample'
          : 'authored';
    if (origin !== expectedOrigin)
      throw new Error(`Invalid acceptance origin for tier '${tier}' in ${id}`);
    const source = derivation ?? counterexample;
    if (source) {
      const { sourceFlowId, sourceStepRef } = source;
      if (parentFlowId !== sourceFlowId)
        throw new Error(
          `Acceptance source flow '${sourceFlowId}' must match parent flow in ${id}`,
        );
      validateSource(sourceFlowId, sourceStepRef, id);
    }
    previousTier = rank;
    const seen = new Set<string>();
    const captures = new Map<string, number>();
    for (const { ref, dependsOn, captures: bindings } of domainSeeds) {
      if (
        seen.has(ref) ||
        dependsOn.some((dependency) => !seen.has(dependency))
      )
        throw new Error(`Invalid domain seed reference in ${ref}`);
      seen.add(ref);
      for (const [capture, path] of Object.entries(bindings)) {
        if (captures.has(capture))
          throw new Error(`Duplicate capture in ${ref}: ${capture}`);
        parseResponsePath(path);
        captures.set(capture, -1);
      }
    }
    // A preflight supersedes the local seed with the same reference.
    for (const step of steps)
      if (step.stepKind === 'domain_read') seen.delete(step.ref);
    const indexes = new Map(steps.map(({ ref }, index) => [ref, index]));
    for (const [index, step] of steps.entries()) {
      for (const capture of Object.keys(step.captures)) {
        if (captures.has(capture))
          throw new Error(`Duplicate capture in ${step.ref}: ${capture}`);
        captures.set(capture, index);
      }
    }
    const validBindings = (
      parameters: Record<string, string> | undefined,
      before: number,
    ) =>
      Object.values(parameters ?? {}).every(
        (capture) => (captures.get(capture) ?? Infinity) < before,
      );
    for (const [index, step] of steps.entries()) {
      const { navigation, asyncPoll, responseSchemaRef } = step;
      if (
        responseSchemaRef !== undefined &&
        !Object.hasOwn(projection.responseSchemas ?? {}, responseSchemaRef)
      )
        throw new Error(
          `Unknown response schema '${responseSchemaRef}' in ${step.ref}`,
        );
      const dependencies =
        navigation.kind === 'entry'
          ? step.dependencies
          : [...step.dependencies, navigation.fromStepRef];
      if (navigation.kind !== 'entry' && !indexes.has(navigation.fromStepRef))
        throw new Error(`Invalid navigation source in ${step.ref}`);
      if (seen.has(step.ref) || dependencies.some((ref) => !seen.has(ref)))
        throw new Error(`Invalid step reference in ${step.ref}`);
      seen.add(step.ref);
      if (!validBindings(step.parameters, index))
        throw new Error(`Invalid capture binding in ${step.ref}`);
      const modes = [
        step.idempotencyMode,
        step.conditionalGet,
        step.raceCount,
      ].filter(Boolean);
      const post = step.route.method === 'POST';
      const next = steps[index + 1];
      // API-root discovery runs as its following domain write's actor.
      const rootDiscovery =
        next?.stepKind === 'domain_write' &&
        step.ref === `${next.ref}-discover` &&
        next.dependencies.includes(step.ref) &&
        step.actingRoleRef === next.actingRoleRef &&
        step.actorSlot === next.actorSlot &&
        step.route.method === 'GET' &&
        step.route.path === '/' &&
        step.route.operationId === 'getApiRoot' &&
        step.status === 200 &&
        modes.length === 0;
      if (
        modes.length > 1 ||
        (step.omitAuth &&
          step.route.requiresAuth !== false &&
          (step.actorSlot ||
            step.status !== 401 ||
            modes.length ||
            step.route.requiresAuth !== true ||
            projection.execution.auth.scheme === 'none')) ||
        (step.ifMatchFrom &&
          (!step.dependencies.includes(step.ifMatchFrom) ||
            step.stepKind !== 'domain_write')) ||
        (step.staleIfMatch && (!step.ifMatchFrom || step.status !== 412)) ||
        (step.actorSlot === 'foreign' &&
          step.stepKind !== 'domain_write' &&
          step.stepKind !== 'aggregate_read' &&
          !rootDiscovery &&
          (step.route.requiresAuth !== true ||
            projection.execution.acceptance.ownership.mode !== 'strict' ||
            projection.execution.auth.scheme === 'none' ||
            step.status !==
              projection.execution.acceptance.ownership.rejectionStatus ||
            modes.length)) ||
        (step.conditionalGet &&
          (post ||
            step.status !== 304 ||
            !step.route.cacheContract?.supportsEtag)) ||
        (step.raceCount &&
          (!post ||
            ![201, 202].includes(step.status) ||
            step.route.idempotencyHeader)) ||
        (step.route.idempotencyHeader && !post) ||
        (step.idempotencyMode &&
          (!post || !step.route.idempotencyHeader?.required)) ||
        Boolean(step.idempotencyConflictInputs) !==
          (step.idempotencyMode === 'conflict') ||
        Boolean(step.idempotencyInitialStatus) !==
          (step.idempotencyMode === 'conflict') ||
        (step.idempotencyMode === 'conflict' &&
          step.status !==
            step.route.idempotencyHeader?.payloadMismatchStatus) ||
        (step.idempotencyMode === 'replay' && ![201, 202].includes(step.status))
      )
        throw new Error(`Invalid HTTP check specification in ${step.ref}`);
      if ((step.status === 202 && modes.length === 0) !== Boolean(asyncPoll))
        throw new Error(`Invalid polling specification in ${step.ref}`);
      if (
        step.generatedId !== undefined &&
        (step.route.method !== 'POST' || ![201, 202].includes(step.status))
      )
        throw new Error(`Invalid generated identity in ${step.ref}`);
      if (asyncPoll) {
        if (
          asyncPoll.results.some(({ afterStepRef, parameters }) => {
            const confirmation = indexes.get(afterStepRef);
            return (
              confirmation === undefined ||
              confirmation <= index ||
              !validBindings(parameters, confirmation + 1)
            );
          })
        )
          throw new Error(`Invalid confirmation reference in ${step.ref}`);
      }
      [
        ...Object.keys(step.assertions),
        ...Object.values(step.captures),
      ].forEach(parseResponsePath);
    }
    seenFlows.set(id, origin === 'authored' ? indexes : undefined);
  }
  for (const {
    rule,
    sourceFlowId,
    sourceStepRef,
  } of projection.skippedDerivations ?? [])
    validateSource(sourceFlowId, sourceStepRef, `skipped derivation '${rule}'`);
}
