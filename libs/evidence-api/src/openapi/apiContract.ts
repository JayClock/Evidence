import { z } from 'zod';
import {
  AttributeSourceSchema,
  contractDigestSchema,
  contractSourceSchema,
  generateContractSchema,
  problemCodes,
  compactCanonicalJson,
  isRecord,
  requireContractJson,
  RuleCommonFieldsSchema,
  RuleTargetSchema,
  RuleTriggerSchema,
  readVersionedContract,
  STORY_KINDS,
  AttributeASTSchema,
  CapabilityIdempotencySchema,
  CapabilityOperationSchema,
  TerminalRemedyKindSchema,
  workspaceConfigSchema,
  type ContractSource,
  type ContractSnapshot,
  type DeliveryProjectionPolicy,
  type DomainModelDocument,
} from '@evidence/schema';
import { digestOf } from '@evidence/model-core';
import { apiProjectionSchema } from '../schemas/apiProjectionSchema.js';
import { apiRootRoute } from '../projection/routes.js';
import type { EvidenceApiSnapshot } from '../types.js';
import { mapContractReferences } from './contractReferences.js';
import { openApiOperationPointer, pointerTarget } from './operationExcerpt.js';
import { compensationRequestsOf } from './tagGroups.js';

const id = z.string().min(1);
const method = apiProjectionSchema.shape.routes.element.shape.method;
const path = z.string().regex(/^\/[^\s?#]*$/);
const httpStatus = z.int().min(100).max(599);
const field = z.strictObject({
  name: id,
  label: z.string(),
  valueType: id,
  required: z.boolean(),
  reason: z.enum([
    'caller',
    'derived',
    'service-time',
    'service-id',
    'service-value',
  ]),
  meaning: z.string(),
  keyData: z.boolean().optional(),
  timeRole: AttributeASTSchema.shape.timeRole,
  capability: AttributeSourceSchema.options[2].omit({ kind: true }).optional(),
  ruleRef: id.optional(),
  ruleExpression: z.string().optional(),
});
const fields = z.array(field);
const jsonObject = z.record(z.string(), z.json());
const routeShape = apiProjectionSchema.shape.routes.element.shape;
const breachBranch = z.discriminatedUnion('kind', [
  routeShape.breachBranch.unwrap().options[0],
  routeShape.breachBranch
    .unwrap()
    .options[1].extend({ remedyKind: TerminalRemedyKindSchema }),
]);
const capability = z.strictObject({
  ...CapabilityOperationSchema.omit({ name: true }).shape,
  idempotency: CapabilityIdempotencySchema,
  // Keep the delivery capability order used by the legacy contract cards.
  operation: id,
  roleRef: id,
  roleKey: id,
  roleKind: z.enum(['domain', 'third_party']),
  bindings: routeShape.capabilities.element.shape.bindings.element
    .strict()
    .array()
    .min(1),
});
const relation = z.templateLiteral(['ev:', z.string().regex(/^[a-z0-9-]+$/)]);
const hypermedia = apiProjectionSchema.shape.hypermedia.element.extend({
  rel: z.union([
    z.enum([
      'self',
      'first',
      'prev',
      'next',
      'last',
      'search',
      'collection',
      'up',
      'start',
      'status',
      'service-desc',
      'service-doc',
      'service-meta',
    ]),
    relation,
  ]),
});
const affordance = apiProjectionSchema.shape.affordances.element.extend({
  rel: relation,
  breachBranch: breachBranch.optional(),
});
const route = z.strictObject({
  ...routeShape,
  id,
  operationId: id,
  path,
  requiresAuth: z.boolean(),
  breachBranch: breachBranch.optional(),
  capabilities: z.array(capability),
  contractRef: id.nullable(),
  requestRef: id.nullable(),
  requestRefs: z.array(id).optional(),
  confirmationRef: id.nullable(),
  summary: z.string(),
  collectionRel: id.optional(),
  activatedByStories: z.array(id).optional(),
  domainWrite: z
    .strictObject({
      rootRef: id,
      ownerRoleRefs: z.array(id),
      requiresIfMatch: z.boolean(),
    })
    .optional(),
  lineageRefs: routeShape.lineageRefs.unwrap(),
  causalPredecessors: routeShape.causalPredecessors.unwrap(),
  fields,
  derived: fields,
  stamped: fields,
  serviceValues: fields,
  serviceIds: fields,
  outputFields: fields,
  operation: routeShape.operation.unwrap().strict(),
  responses: z
    .array(
      z.strictObject({
        status: httpStatus,
        description: z.string(),
        entityRef: id.optional(),
      }),
    )
    .min(1),
  examples: z.array(
    z.strictObject({
      storyId: id,
      storyKind: z.enum(STORY_KINDS),
      stepId: id,
      expectedStatus: httpStatus,
      inputs: jsonObject.optional(),
      expect: jsonObject.optional(),
      label: z.string(),
      description: z.string().optional(),
      value: jsonObject,
    }),
  ),
  rules: z.array(
    RuleCommonFieldsSchema.pick({ id: true, bindings: true, expression: true })
      .extend({
        kind: z.enum([
          'precondition',
          'eligibility',
          'invariant',
          'completion',
          'breach',
          'derivation',
        ]),
        resultType: z.union([
          z.literal('bool'),
          AttributeASTSchema.shape.valueType,
        ]),
        target: RuleTargetSchema.optional(),
        trigger: RuleTriggerSchema.optional(),
      })
      .strict(),
  ),
});
const policy = workspaceConfigSchema.shape.delivery.unwrap().pick({
  auth: true,
  cache: true,
  pagination: true,
  idempotency: true,
  hypermedia: true,
});

export const apiContractSchema = z.strictObject({
  kind: z.literal('ApiContract'),
  schemaVersion: z.literal(1),
  source: contractSourceSchema,
  data: z.strictObject({
    modelName: z.string(),
    compensationRequestRefs: z.array(id),
    policy,
    routes: z.array(route),
    hypermedia: z.array(hypermedia),
    affordances: z.array(affordance),
    problemTypes: z.array(z.enum(problemCodes)),
  }),
});
export type ApiContract = z.infer<typeof apiContractSchema>;

export function readApiContract(input: unknown): ApiContract {
  const contract = readVersionedContract(
    apiContractSchema,
    input,
    'API_CONTRACT_SHAPE',
  );
  const { data, source } = contract;
  if (digestOf(data.policy) !== source.policyDigest)
    throw new Error('API_CONTRACT_POLICY: policy digest mismatch');
  const ids = new Set<string>();
  const operations = new Set<string>();
  const addresses = new Set<string>();
  if (data.policy.hypermedia.exposeApiRoot) {
    operations.add(apiRootRoute.operationId);
    addresses.add(`${apiRootRoute.method} ${apiRootRoute.path}`);
  }
  for (const operation of data.routes) {
    const { id, operationId, method, path } = operation;
    const key = `${method} ${path.replace(/\{[^{}]+\}/g, '{}')}`;
    if (ids.has(id) || operations.has(operationId) || addresses.has(key))
      throw new Error(
        `API_CONTRACT_OPERATION: duplicate operation ${operationId}`,
      );
    ids.add(id);
    operations.add(operationId);
    addresses.add(key);
    const statuses = new Set(operation.responses.map(({ status }) => status));
    if (
      statuses.size !== operation.responses.length ||
      operation.examples.some(
        ({ expectedStatus }) => !statuses.has(expectedStatus),
      )
    )
      throw new Error(
        `API_CONTRACT_RESPONSE: invalid response binding ${operationId}`,
      );
  }
  for (const edge of [...data.hypermedia, ...data.affordances]) {
    if (!ids.has(edge.sourceRouteId) || !ids.has(edge.targetRouteId))
      throw new Error(
        `API_CONTRACT_RELATION: unbound route ${edge.sourceRouteId}/${edge.targetRouteId}`,
      );
  }
  if (new Set(data.problemTypes).size !== data.problemTypes.length)
    throw new Error('API_CONTRACT_PROBLEM: duplicate problem type');
  return contract;
}

export function apiContractOf(
  document: DomainModelDocument,
  snapshot: Pick<
    EvidenceApiSnapshot,
    | 'modelId'
    | 'digests'
    | 'modelName'
    | 'routes'
    | 'hypermedia'
    | 'affordances'
  >,
  policy: DeliveryProjectionPolicy,
  source?: ContractSource | ContractSnapshot,
): ApiContract {
  const { modelId, digests, modelName, routes, hypermedia, affordances } =
    snapshot;
  if (
    source &&
    'modelId' in source &&
    (source.modelId !== modelId || source.modelDigest !== digests.model)
  )
    throw new Error(
      'API_CONTRACT_SOURCE: contract source does not match the delivery',
    );
  const {
    auth,
    cache,
    pagination,
    idempotency,
    hypermedia: hypermediaPolicy,
  } = policy;
  const routePolicy = {
    auth,
    cache,
    pagination,
    idempotency,
    hypermedia: hypermediaPolicy,
  };
  const data = {
    modelName,
    compensationRequestRefs: compensationRequestsOf(document),
    policy: routePolicy,
    routes,
    hypermedia,
    affordances,
    problemTypes: problemCodes,
  };
  requireContractJson(
    data,
    () => new Error('API_CONTRACT_SHAPE: expected finite JSON facts'),
    true,
  );
  return readApiContract({
    kind: 'ApiContract',
    schemaVersion: 1,
    source: {
      ...(source ?? { kind: 'workspace' }),
      modelId,
      modelDigest: digests.model,
      policyDigest: digestOf(routePolicy),
    },
    data: JSON.parse(compactCanonicalJson(data)),
  });
}

const operationBinding = z.strictObject({
  operationId: id,
  routeId: id.optional(),
  method,
  path,
  pointer: z
    .string()
    .regex(
      /^#\/paths\/(?:[^/%~\s]|~[01]|%[0-9a-fA-F]{2})+\/(?:get|post|patch|put|delete)$/,
    ),
});
export const openApiOperationBindingsSchema = z.strictObject({
  kind: z.literal('OpenApiOperationBindings'),
  schemaVersion: z.literal(1),
  source: contractSourceSchema,
  data: z.strictObject({
    format: z.literal('openapi-3.1'),
    contractDigest: contractDigestSchema,
    documentDigest: contractDigestSchema,
    operations: z.array(operationBinding),
  }),
});
export type OpenApiOperationBindings = z.infer<
  typeof openApiOperationBindingsSchema
>;

function expectedBindings(contract: ApiContract, document: object) {
  const paths: unknown = Reflect.get(document, 'paths');
  if (Reflect.get(document, 'openapi') !== '3.1.0' || !isRecord(paths))
    throw new Error(
      'OPENAPI_BINDINGS_FORMAT: expected an OpenAPI 3.1.0 paths object',
    );
  const resolved = new Set<string>();
  mapContractReferences(document, 'oas', (reference) => {
    if (!resolved.has(reference)) {
      try {
        const target = pointerTarget(document, reference);
        if (!isRecord(target) && typeof target !== 'boolean') throw new Error();
      } catch {
        throw new Error(`OPENAPI_BINDINGS_REFERENCE: ${reference}`);
      }
      resolved.add(reference);
    }
    return reference;
  });
  const routes = new Map(
    contract.data.routes.map((route) => [route.operationId, route]),
  );
  const seen = new Set<string>();
  const operations: OpenApiOperationBindings['data']['operations'] = [];
  for (const path of Object.keys(paths).sort()) {
    const item = paths[path];
    if (
      !isRecord(item) ||
      ['head', 'options', 'trace'].some((verb) => Object.hasOwn(item, verb))
    )
      throw new Error(
        `OPENAPI_BINDINGS_OPERATION: invalid or unsupported path item ${path}`,
      );
    for (const verb of method.options) {
      const operation = item[verb.toLowerCase()];
      if (operation === undefined) continue;
      const operationId = isRecord(operation)
        ? operation.operationId
        : undefined;
      if (typeof operationId !== 'string' || seen.has(operationId))
        throw new Error(
          `OPENAPI_BINDINGS_OPERATION: missing or duplicate operationId at ${verb} ${path}`,
        );
      seen.add(operationId);
      const matched = routes.get(operationId);
      if (
        (matched && (matched.method !== verb || matched.path !== path)) ||
        (!matched &&
          (operationId === apiRootRoute.operationId
            ? !contract.data.policy.hypermedia.exposeApiRoot ||
              verb !== apiRootRoute.method ||
              path !== apiRootRoute.path
            : !isRecord(operation) || operation.deprecated !== true))
      )
        throw new Error(
          `OPENAPI_BINDINGS_OPERATION: ${operationId} has no matching operation in the API contract`,
        );
      operations.push({
        operationId,
        ...(matched && { routeId: matched.id }),
        method: verb,
        path,
        pointer: openApiOperationPointer(path, verb),
      });
    }
  }
  for (const operationId of routes.keys()) {
    if (!seen.has(operationId))
      throw new Error(`OPENAPI_BINDINGS_OPERATION: missing ${operationId}`);
  }
  if (
    contract.data.policy.hypermedia.exposeApiRoot &&
    !seen.has(apiRootRoute.operationId)
  )
    throw new Error('OPENAPI_BINDINGS_OPERATION: missing API root');
  return operations;
}

export function bindOpenApiOperations(
  input: unknown,
  document: object,
): OpenApiOperationBindings {
  const contract = readApiContract(input);
  return readVersionedContract(
    openApiOperationBindingsSchema,
    {
      kind: 'OpenApiOperationBindings',
      schemaVersion: 1,
      source: contract.source,
      data: {
        format: 'openapi-3.1',
        contractDigest: digestOf(contract),
        documentDigest: digestOf(document),
        operations: expectedBindings(contract, document),
      },
    },
    'OPENAPI_BINDINGS_SHAPE',
  );
}

export function readOpenApiOperationBindings(
  input: unknown,
  contract: ApiContract,
  document: object,
): OpenApiOperationBindings {
  const bindings = readVersionedContract(
    openApiOperationBindingsSchema,
    input,
    'OPENAPI_BINDINGS_SHAPE',
  );
  if (
    digestOf(bindings) !== digestOf(bindOpenApiOperations(contract, document))
  )
    throw new Error(
      'OPENAPI_BINDINGS_IDENTITY: bindings differ from the contract or document',
    );
  return bindings;
}

export const generateApiContractSchema = () =>
  generateContractSchema('api-contract', apiContractSchema);
export const generateOpenApiOperationBindingsSchema = () =>
  generateContractSchema(
    'openapi-operation-bindings',
    openApiOperationBindingsSchema,
  );
