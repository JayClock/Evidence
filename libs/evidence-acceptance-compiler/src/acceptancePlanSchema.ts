import { z } from 'zod';
import {
  AttributeSourceSchema,
  contractDigestSchema as digest,
  createContractSourceSchema,
  type ContractSource,
} from '@evidence/schema';
import { workspaceConfigSchema } from '@evidence/delivery-contracts';
import {
  name,
  suiteFlowSchema,
  suiteProjectionSchema,
  suiteStepSchema,
} from './suiteProtocol.js';

export const acceptancePlanKind = 'AcceptancePlan';
export const acceptancePlanSchemaId =
  'https://jayclock.dev/evidence/acceptance-plan.schema.json';

const source = createContractSourceSchema(name);
type SourceFields = 'modelId' | 'modelDigest' | 'policyDigest';

export type AcceptancePlanSource = ContractSource;
export type AcceptanceSnapshot =
  | Omit<Extract<AcceptancePlanSource, { kind: 'workspace' }>, SourceFields>
  | Omit<Extract<AcceptancePlanSource, { kind: 'live' }>, SourceFields>
  | Omit<Extract<AcceptancePlanSource, { kind: 'published' }>, SourceFields>;

const callFrame = z.strictObject({
  parentStoryId: name,
  slotStepId: name,
  roleEntityRef: name,
});
const provenance = z.strictObject({
  kind: z.enum(['story', 'aggregate', 'read', 'fixture']),
  storyId: name,
  stepRef: name,
  sourceKind: z
    .enum(['local', 'prerequisite', 'fork_prefix', 'delegated'])
    .optional(),
  journeyId: name.optional(),
  prerequisiteAlias: name.optional(),
  callStack: z.array(callFrame).optional(),
  purpose: z
    .enum(['preflight', 'discovery', 'follow-up', 'negative'])
    .optional(),
});

const field = z.strictObject({
  entityRef: name,
  name,
  reason: z.enum([
    'caller',
    'derived',
    'service-time',
    'service-id',
    'service-value',
  ]),
  valueType: name,
  meaning: z.string(),
  source: AttributeSourceSchema.optional(),
  ruleRef: name.optional(),
});

export const acceptanceOccurrenceSchema = z.strictObject({
  flowId: name,
  occurrenceId: name,
  routeId: name,
  method: suiteStepSchema.shape.route.shape.method,
  path: suiteStepSchema.shape.route.shape.path,
  caseId: name.optional(),
});
export type AcceptanceOccurrence = z.infer<typeof acceptanceOccurrenceSchema>;

const step = suiteStepSchema.omit({ ref: true }).extend({
  occurrenceId: acceptanceOccurrenceSchema.shape.occurrenceId,
  exampleRef: digest.optional(),
  provenance,
  route: suiteStepSchema.shape.route.extend({
    id: name,
    operationId: name,
    itemPath: suiteStepSchema.shape.route.shape.path,
    entityRef: name.optional(),
    parameterEntityRefs: z.record(z.string(), name),
  }),
  fields: z.record(z.string(), field).optional(),
});

const credentials = z.strictObject({
  roleRef: name,
  actorSlot: z.enum(['primary', 'foreign']),
});
const flow = suiteFlowSchema.extend({
  dependsOnFlows: z.array(name),
  initialCredentials: z.array(credentials),
  steps: z.array(step).nonempty(),
});

export const acceptanceCapabilities = [
  'response.status',
  'response.json.equal',
  'response.hypermedia',
  'response.problem',
  'response.schema',
  'response.location',
  'response.identity',
  'response.allow',
  'response.etag',
  'request.if-match',
  'request.conditional-get',
  'request.idempotency',
  'request.concurrent',
  'response.poll',
] as const;

const obligation = z.strictObject({
  obligationId: name,
  flowId: acceptanceOccurrenceSchema.shape.flowId,
  occurrenceId: acceptanceOccurrenceSchema.shape.occurrenceId,
  operationId: name,
  requires: z.array(z.enum(acceptanceCapabilities)).nonempty(),
  assertion: z.strictObject({
    kind: z.enum([
      'status',
      'json-equal',
      'link',
      'problem',
      'schema',
      'location',
      'identity',
      'allow',
      'etag',
      'if-match',
      'conditional-get',
      'idempotency',
      'concurrent',
      'poll',
    ]),
    target: name.optional(),
    expected: z.json(),
  }),
  origin: provenance.extend({
    field: field.optional(),
    ruleRef: name.optional(),
    caseId: name.optional(),
  }),
});

const count = z.int().nonnegative();
const sequence = z.int().positive();
const gapCategory = z.enum(['modeling', 'example']);
const evidenceLocation = z.strictObject({
  storyId: name,
  stepId: name,
  stepRef: name,
  entityRef: name,
  prerequisiteAlias: name.optional(),
  callStack: z.array(callFrame).optional(),
});
const evidenceEdge = z.strictObject({
  fromStepRef: name,
  toStepRef: name,
  reference: name,
});
const bindingDiagnostic = z.strictObject({
  flowId: name,
  journeyId: name.optional(),
  location: evidenceLocation,
  routeId: name.optional(),
  issues: z.array(
    z.strictObject({
      code: z.enum([
        'unknown_path_parameter',
        'invalid_reference',
        'unavailable_reference',
        'wrong_path_source',
        'invalid_path_capture',
      ]),
      message: name,
      field: z.enum(['basedOn', 'pathParameters']),
      reference: name,
      parameter: name.optional(),
    }),
  ),
  binding: z
    .strictObject({
      ruleRef: name,
      alias: name,
      entityRef: name,
      matchedCount: count,
    })
    .optional(),
  unboundPathParameter: name.optional(),
  allowedBasedOn: z.array(name),
  allowedPathParameters: z.array(
    z.strictObject({
      name,
      entityRef: name,
      sources: z.array(z.strictObject({ stepRef: name, jsonpath: name })),
    }),
  ),
  candidates: z.array(
    z.strictObject({
      entityRef: name,
      instanceId: name.optional(),
      occurrences: z.array(evidenceLocation),
      references: z.array(name),
      paths: z.array(
        z.discriminatedUnion('field', [
          evidenceEdge.extend({ field: z.enum(['basedOn', 'dependsOn']) }),
          evidenceEdge.extend({
            field: z.literal('pathParameters'),
            parameter: name,
            jsonpath: name,
          }),
        ]),
      ),
    }),
  ),
});
const gap = z.strictObject({
  storyId: name,
  stepId: name,
  stepSequence: sequence,
  entityId: name,
  fieldName: name.optional(),
  callStack: z.array(callFrame).optional(),
  kind: z.enum([
    'invalid_model_dependency',
    'missing_as_of',
    'unbound_route',
    'missing_causal_dependency',
    'missing_required_input',
    'missing_required_observation',
    'invalid_example_attribute',
    'unresolvable_derivation',
    'rule_failure',
  ]),
  category: gapCategory,
  message: name,
  bindingDiagnostic: bindingDiagnostic.optional(),
  ruleFailure: z
    .strictObject({
      ruleId: name,
      values: z
        .strictObject({ actual: z.json(), expected: z.json() })
        .optional(),
    })
    .optional(),
});
const readinessStep = z.strictObject({
  stepKey: name.optional(),
  stepId: name,
  stepSequence: sequence,
  callStack: z.array(callFrame).optional(),
  ownGaps: z.array(gap),
});
const readiness = z.strictObject({
  storyId: name,
  totalSteps: count,
  template: z.literal(true).optional(),
  compiledPrefixLength: count,
  fullyReady: z.boolean(),
  frontierStepId: name.optional(),
  frontierStepSequence: sequence.optional(),
  frontierCategory: gapCategory.optional(),
  modelingReadyPrefixLength: count,
  steps: z.array(
    z.discriminatedUnion('status', [
      readinessStep.extend({ stepKey: name, status: z.literal('compiled') }),
      readinessStep.extend({
        status: z.enum(['fragment', 'frontier', 'waiting_upstream']),
      }),
    ]),
  ),
});

// Workspace defaults are authoring conveniences. The wire format requires all
// resolved policy fields, including nested policies, to be present on input.
function requirePolicyFields(schema: z.core.$ZodType): z.core.$ZodType {
  if (schema instanceof z.ZodDefault || schema instanceof z.ZodPrefault)
    return requirePolicyFields(schema.unwrap());
  if (schema instanceof z.ZodObject)
    return schema.safeExtend(
      Object.fromEntries(
        Object.entries<z.core.$ZodType>(schema.shape).map(([key, value]) => [
          key,
          requirePolicyFields(value),
        ]),
      ),
    );
  return schema;
}

function resolvedPolicy<T extends z.ZodType>(
  schema: T,
): z.ZodType<z.output<T>> {
  // Unwrapping defaults changes input optionality only.
  return requirePolicyFields(schema) as z.ZodType<z.output<T>>;
}

export const acceptanceRoutePolicySchema = resolvedPolicy(
  workspaceConfigSchema.shape.delivery.unwrap().pick({
    cache: true,
    idempotency: true,
    pagination: true,
    hypermedia: true,
  }),
);
const execution = suiteProjectionSchema.shape.execution.extend({
  auth: resolvedPolicy(suiteProjectionSchema.shape.execution.shape.auth),
  acceptance: resolvedPolicy(workspaceConfigSchema.shape.acceptance),
});

export const acceptancePlanSchema = z.strictObject({
  kind: z.literal(acceptancePlanKind),
  source,
  data: suiteProjectionSchema.extend({
    execution,
    flows: z.array(flow),
    networkCoverage: suiteProjectionSchema.shape.networkCoverage.unwrap(),
    routePolicy: acceptanceRoutePolicySchema,
    openApiResponses: z.record(name, digest),
    storyReadiness: z.array(readiness),
    examples: z.record(
      digest,
      z.strictObject({
        origin: provenance,
        value: z.record(z.string(), z.json()),
      }),
    ),
    obligations: z.array(obligation),
  }),
});

export type AcceptancePlan = z.infer<typeof acceptancePlanSchema>;
export type AcceptancePlanFlow = z.infer<typeof flow>;
export type AcceptancePlanStep = z.infer<typeof step>;
export type AcceptanceObligation = z.infer<typeof obligation>;

/** Generate the reusable, tool-independent assertion and execution wire schema. */
export function generateAcceptancePlanSchema() {
  return {
    $id: acceptancePlanSchemaId,
    $comment: 'Generated by pnpm schemas:generate. Do not edit by hand.',
    ...z.toJSONSchema(acceptancePlanSchema, {
      target: 'draft-2020-12',
      io: 'output',
      reused: 'ref',
    }),
  };
}
