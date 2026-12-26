import {
  deliveryHypermediaSchema,
  deliveryPaginationSchema,
  DYNAMIC_PROBLEM_CONTRACTS,
  fixedProblem,
} from '@evidence/delivery-contracts';
import { z } from 'zod';

const text = z.string();
const nonempty = text.min(1);
const path = text.regex(/^\//);
const method = z.enum(['GET', 'POST', 'PATCH', 'PUT', 'DELETE']);
const singletonConflict = fixedProblem('state.conflict');
const purpose = z.enum([
  'create',
  'update',
  'replace',
  'delete',
  'sign',
  'read',
  'request',
  'confirm',
  'open',
  'propose',
  'compensate',
  'escalate',
]);
const exposure = z.enum(['external', 'internal']);
const rel = text.regex(
  /^(self|first|prev|next|last|search|collection|up|start|status|service-desc|service-doc|service-meta|ev:[a-z0-9-]+)$/,
);
const object = z.looseObject({});
const list = z.array(z.unknown());
const strings = z.array(text);
const stringMap = z.record(text, text);
const uniqueStrings = strings
  .refine(
    (values) => new Set(values).size === values.length,
    'Duplicate reference',
  )
  .meta({ uniqueItems: true });

const breach = {
  relationshipRef: text,
  breachedRequestRef: text,
  breachRuleRef: text.optional(),
  condition: text.optional(),
};
const breachBranch = z.discriminatedUnion('kind', [
  z.strictObject({ ...breach, kind: z.literal('breach_compensation') }),
  z.strictObject({
    ...breach,
    kind: z.literal('escalation'),
    remedyKind: text,
  }),
]);
const capabilityField = z.looseObject({
  name: text,
  label: text,
  meaning: text,
  valueType: text,
  required: z.boolean(),
});
const capability = z.looseObject({
  roleRef: text,
  roleKey: text,
  roleKind: z.enum(['domain', 'third_party']),
  operation: text,
  label: text,
  description: text,
  inputs: z.array(capabilityField),
  outputs: z.array(capabilityField).min(1),
  errors: z.array(
    z.looseObject({
      code: text,
      label: text,
      httpStatus: z.literal(
        DYNAMIC_PROBLEM_CONTRACTS['capability.rejected'].allowedStatuses,
      ),
      retryable: z.boolean(),
    }),
  ),
  bindings: z
    .array(
      z.looseObject({ attribute: text, output: text, required: z.boolean() }),
    )
    .min(1),
});
const route = z.looseObject({
  id: text,
  contextRef: nonempty,
  namingId: text,
  entityKey: text,
  operationId: text,
  purpose,
  method,
  path,
  entityRef: text,
  breachBranch: breachBranch.optional(),
  channelBasisRef: nonempty.optional(),
  subjectInputs: z
    .array(
      z.strictObject({
        name: nonempty,
        targetRef: nonempty,
        cardinality: z.strictObject({
          min: z.number().int().nonnegative(),
          max: z.union([z.number().int().positive(), z.literal('many')]),
        }),
      }),
    )
    .optional(),
  uniquenessScope: z
    .strictObject({
      parentEntityRefs: strings,
      entityRef: text,
      conflictStatus: z.literal(singletonConflict.status),
      conflictCode: z.literal(singletonConflict.code),
    })
    .optional(),
  lineageRefs: uniqueStrings.optional(),
  causalPredecessors: uniqueStrings.optional(),
  cacheContract: z
    .strictObject({
      cacheControl: nonempty,
      vary: uniqueStrings,
      supportsEtag: z.boolean(),
    })
    .optional(),
  requiresAuth: z.boolean().optional(),
  idempotencyHeader: z
    .strictObject({
      name: nonempty,
      required: z.boolean(),
      payloadMismatchStatus: z.literal(
        DYNAMIC_PROBLEM_CONTRACTS['idempotency.conflict'].allowedStatuses,
      ),
    })
    .optional(),
  pagination: deliveryPaginationSchema.optional(),
  hypermedia: deliveryHypermediaSchema.optional(),
  fields: list,
  derived: list,
  stamped: list,
  capabilities: z.array(capability),
  serviceValues: list.optional(),
  serviceIds: list,
  operation: z
    .object({
      guards: strings,
      derivations: strings,
      invariants: strings,
      completions: strings,
      breaches: strings,
    })
    .catchall(strings)
    .optional(),
  responses: list,
  shape: z.enum(['singleton', 'collection']),
  itemPath: path,
  allowedCallbackRoleRefs: z
    .array(nonempty)
    .min(1)
    .refine(
      (values) => new Set(values).size === values.length,
      'Duplicate reference',
    )
    .meta({ uniqueItems: true })
    .optional(),
  allowedPartyRoleRefs: uniqueStrings,
  exposure,
  outputFields: list,
  rules: list,
  responseShape: z.enum(['item', 'collection']),
  parameterEntityRefs: stringMap,
});
const link = z.strictObject({
  sourceRouteId: text,
  targetRouteId: text,
  rel,
  href: text,
  templated: z.boolean(),
  cardinality: z.enum(['single', 'many']),
  name: text.optional(),
});
const affordance = z.strictObject({
  sourceRouteId: text,
  targetRouteId: text,
  rel: text.regex(/^ev:[a-z0-9-]+$/),
  actionKey: text.regex(/^[a-z0-9-]+$/),
  title: text,
  target: path,
  breachBranch: breachBranch.optional(),
});
const node = z.strictObject({
  id: text,
  contextRef: text,
  label: text,
  allowedRoleRefs: uniqueStrings,
  isEntrypoint: z.boolean(),
  reachable: z.boolean(),
  pruned: z.boolean(),
});
const routeNode = { entityRef: text, method, path, purpose, exposure };
const networkNode = z.discriminatedUnion('kind', [
  node.extend({ kind: z.literal('route'), ...routeNode }),
  node.extend({
    kind: z.literal('capability'),
    entityRef: text.optional(),
    method: method.optional(),
    path: path.optional(),
    purpose: purpose.optional(),
    exposure: exposure.optional(),
  }),
]);
const edge = z.strictObject({
  id: text,
  sourceId: text,
  targetId: text,
  sourceEntityRef: text.optional(),
  targetEntityRef: text.optional(),
  rel,
  allowedRoleRefs: uniqueStrings,
  brokenByOverlay: z.boolean(),
});
const networkEdge = z.discriminatedUnion('layer', [
  edge.extend({ layer: z.enum(['transition', 'breach']), affordance }),
  edge.extend({ layer: z.enum(['navigation', 'reference', 'capability']) }),
]);

/** The structural wire contract; the compiler owns the richer delivery types. */
export const apiProjectionSchema = z
  .strictObject({
    apiId: nonempty,
    modelId: text,
    modelName: text,
    routes: z.array(route),
    hypermedia: z.array(link),
    affordances: z.array(affordance),
    network: z.strictObject({
      nodes: z.array(networkNode),
      edges: z.array(networkEdge),
      prunedEdges: z.array(networkEdge),
      entrypoints: uniqueStrings,
      clusters: z.array(
        z.strictObject({ contextRef: text, nodeIds: uniqueStrings }),
      ),
      breachDeclarations: z.array(
        z.strictObject({
          id: text,
          requestRef: text,
          outcomeRef: text,
          label: text,
        }),
      ),
      roleLabels: stringMap,
    }),
    contexts: z.array(
      z.looseObject({
        id: text,
        kind: z.enum(['channel', 'fulfillment', 'domain', 'capability']),
        routePrefixes: z
          .array(path)
          .refine(
            (values) => new Set(values).size === values.length,
            'Duplicate prefix',
          )
          .meta({ uniqueItems: true }),
        routes: uniqueStrings,
        lane: z.never().optional(),
      }),
    ),
    links: z.array(object),
    asyncSeams: z.array(
      z.strictObject({
        id: text,
        kind: z.enum(['fulfillment', 'pre_contract']),
        contextRef: text,
        requestEntityRef: text,
        requestRouteId: text,
        confirmRouteIds: uniqueStrings,
        breachRouteIds: uniqueStrings,
        httpAsyncAcceptance: z.boolean(),
        rationale: text,
      }),
    ),
    variationPoints: z.array(
      z.strictObject({
        id: text,
        kind: z.enum(['capability_socket', 'pre_contract_channel']),
        consumerContextRef: text,
        socketRef: text,
        providerContextRefs: uniqueStrings,
        asyncSeamIds: uniqueStrings,
        rationale: text,
      }),
    ),
    openapi: z.looseObject({
      openapi: z.literal('3.1.0'),
      info: object,
      paths: object,
      components: object,
    }),
    limitations: strings,
    diagnostics: z.array(
      z.looseObject({
        code: text,
        severity: z.enum(['error', 'gap', 'warning']),
        message: text,
      }),
    ),
    digests: z.strictObject({
      model: text.regex(/^sha256:[a-f0-9]{64}$/),
      checkReport: text.regex(/^[a-f0-9]{64}$/).optional(),
    }),
  })
  .meta({
    $id: 'https://evidence.local/api-snapshot/api-projection.schema.json',
  });
