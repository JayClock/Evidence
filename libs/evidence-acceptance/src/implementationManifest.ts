import { z } from 'zod';
import {
  acceptancePlanSchema,
  contractDigestSchema,
  generateContractSchema,
  implementationSliceKeySchema,
  implementationTaskSchema,
  clientObligationSchema,
  implementationSliceSchema,
  implementationSourceLocationSchema,
  readContract,
  type ImplementationTarget,
} from '@evidence/acceptance-compiler';
import { digestOf } from '@evidence/model-core';
import { openApiOperationPointer } from '@evidence/api/delivery';
import { deliveryAssetPathSchema } from '@evidence/schema';
import type { ImplementationSlice } from '@evidence/acceptance-compiler';
import {
  implementationOccurrenceIndexSchema,
  indexedImplementationSlice,
  validateImplementationOccurrenceIndex,
} from './implementationOccurrenceIndex.js';

const name = z.string().min(1);
const keys = z.array(implementationSliceKeySchema);
const digests = z.record(deliveryAssetPathSchema, contractDigestSchema);
const location = implementationSourceLocationSchema;
const sharedFile = z.strictObject({
  file: deliveryAssetPathSchema,
  byteDigest: contractDigestSchema,
});
const sharedImplementationFile = sharedFile.extend({
  contentDigest: contractDigestSchema,
});
const operationAddress =
  implementationSliceSchema.shape.data.shape.operations.element.pick({
    routeId: true,
    operationId: true,
    method: true,
    path: true,
    pointer: true,
    status: true,
    entityRef: true,
    purpose: true,
    canonicalReadRouteId: true,
    allowedRoles: true,
  });
const searchEntry = z.strictObject({
  id: name,
  source: location,
  sliceKeys: keys,
});
const requestLifecycle =
  implementationSliceSchema.shape.data.shape.requestLifecycles.element;
const requestDecisionInventory = z
  .array(
    requestLifecycle.pick({ requestRef: true }).extend({
      transitions: z.array(
        requestLifecycle.shape.transitions.element.omit({ from: true }),
      ),
    }),
  )
  .describe(
    'Declared terminal transitions per request, independent of polling results',
  );

const manifestData = z.strictObject({
  planDigest: contractDigestSchema,
  fileBase: z.literal('implementation-root'),
  modelSourceBase: z.literal('model-root'),
  emptyReason: name.optional(),
  contexts: z.array(
    z.strictObject({
      id: name,
      kind: z.enum(['channel', 'fulfillment', 'domain', 'capability']),
      name,
      sliceKeys: keys,
    }),
  ),
  stories: z.array(searchEntry),
  entities: z.array(searchEntry.extend({ fields: z.array(searchEntry) })),
  rules: z.array(searchEntry),
  excludedOperations: z.array(
    operationAddress
      .pick({
        routeId: true,
        operationId: true,
        method: true,
        path: true,
        pointer: true,
      })
      .extend({ reason: name }),
  ),
  slices: z.array(
    z.strictObject({
      sliceKey: implementationSliceKeySchema,
      contextRef: name,
      file: deliveryAssetPathSchema,
      byteDigest: contractDigestSchema,
      semanticDigest: contractDigestSchema,
      verificationDigest: contractDigestSchema,
      taskIds: z.array(implementationTaskSchema.shape.taskId).nonempty(),
      serviceTaskId: implementationTaskSchema.shape.taskId,
      clientObligationIds: z.array(
        clientObligationSchema.shape.clientObligationId,
      ),
      serviceDigest: contractDigestSchema,
      toolDigests: z.record(name, contractDigestSchema),
      dependsOn: keys,
      coverage: z.enum(['exercised', 'unexercised']),
      operations: z.array(operationAddress).nonempty(),
      requestDecisions: requestDecisionInventory,
    }),
  ),
  occurrenceIndex: implementationOccurrenceIndexSchema,
  shared: z.strictObject({
    protocol: sharedImplementationFile,
    domainResources: sharedImplementationFile,
    triage: sharedImplementationFile,
  }),
  products: z.record(
    name,
    z.strictObject({
      base: z.enum(['acceptance-root', 'implementation-root']),
      files: digests,
    }),
  ),
});

export const implementationManifestSchema = z.strictObject({
  kind: z.literal('ImplementationManifest'),
  source: acceptancePlanSchema.shape.source,
  data: z.discriminatedUnion('openApiBase', [
    manifestData.extend({
      openApiBase: z.literal('release-root'),
      openApi: sharedFile,
    }),
    manifestData.extend({
      openApiBase: z.literal('model-projection'),
      openApi: sharedFile.omit({ file: true }),
    }),
  ]),
});

export type ImplementationManifest = z.infer<
  typeof implementationManifestSchema
>;
export function validateImplementationManifest(
  input: unknown,
): ImplementationManifest {
  const manifest = readContract(
    implementationManifestSchema,
    input,
    'IMPLEMENTATION_MANIFEST_SHAPE',
  );
  checkImplementationManifest(manifest);
  return manifest;
}

export function checkImplementationManifest(
  manifest: ImplementationManifest,
): void {
  const { data } = manifest;
  const sliceKeys = new Set<string>();
  const routes = new Set<string>();
  const operations = new Set<string>();
  const addresses = new Set<string>();
  validateImplementationOccurrenceIndex(
    data.occurrenceIndex,
    data.slices,
    data.excludedOperations.some(({ routeId }) => routeId === 'api.root'),
  );
  const paths = new Set<string>();
  for (const { base, files } of Object.values(data.products))
    for (const file of Object.keys(files)) {
      const key = `${base}/${file.toLowerCase()}`;
      if (paths.has(key))
        throw new Error(`IMPLEMENTATION_MANIFEST_FILE: duplicate ${file}`);
      paths.add(key);
    }
  if (Boolean(data.emptyReason) === Boolean(data.slices.length))
    throw new Error(
      'IMPLEMENTATION_MANIFEST_COVERAGE: empty reason differs from inventory',
    );
  for (const item of data.slices) {
    if (
      sliceKeys.has(item.sliceKey) ||
      item.file !== `slices/${item.sliceKey}.json`
    )
      throw new Error(`IMPLEMENTATION_MANIFEST_SLICE: ${item.sliceKey}`);
    sliceKeys.add(item.sliceKey);
  }
  for (const { routeId, operationId, method, path, pointer } of [
    ...data.slices.flatMap(({ operations }) => operations),
    ...data.excludedOperations,
  ]) {
    const address = `${method} ${path}`;
    if (pointer !== openApiOperationPointer(path, method))
      throw new Error(`IMPLEMENTATION_MANIFEST_POINTER: ${operationId}`);
    if (
      routes.has(routeId) ||
      operations.has(operationId) ||
      addresses.has(address)
    )
      throw new Error(`IMPLEMENTATION_MANIFEST_OPERATION: ${operationId}`);
    routes.add(routeId);
    operations.add(operationId);
    addresses.add(address);
  }
  for (const { sliceKey, dependsOn, serviceTaskId, taskIds } of data.slices) {
    if (
      !taskIds.includes(serviceTaskId) ||
      new Set(taskIds).size !== taskIds.length ||
      dependsOn.some((key) => key === sliceKey || !sliceKeys.has(key))
    )
      throw new Error(`IMPLEMENTATION_MANIFEST_DEPENDENCY: ${sliceKey}`);
  }
  for (const { sliceKeys: targets } of [
    ...data.contexts,
    ...data.stories,
    ...data.entities,
    ...data.rules,
    ...data.entities.flatMap(({ fields }) => fields),
  ]) {
    if (
      new Set(targets).size !== targets.length ||
      targets.some((key) => !sliceKeys.has(key))
    )
      throw new Error('IMPLEMENTATION_MANIFEST_INDEX: invalid lookup entry');
  }
  const sharedPaths = {
    protocol: 'protocol.json',
    domainResources: 'domain-resources.json',
    triage: 'triage.json',
  };
  for (const name of Object.keys(sharedPaths) as (keyof typeof sharedPaths)[])
    if (data.shared[name].file !== sharedPaths[name])
      throw new Error(`IMPLEMENTATION_MANIFEST_FILE: ${name}`);
  if (
    data.openApiBase === 'release-root' &&
    data.openApi.file !== 'openapi.json'
  )
    throw new Error('IMPLEMENTATION_MANIFEST_SOURCE: invalid API file');
}

export function serviceDigest({ data, source }: ImplementationSlice) {
  const { interactions: _interactions, ...facts } = data;
  return digestOf({ data: facts, policyDigest: source.policyDigest });
}
export function assignmentIndex(
  context: import('@evidence/acceptance-compiler').ImplementationContext,
) {
  const perSlice = Map.groupBy(
    context.implementationPlan.data.tasks,
    (t) => t.sliceKey,
  );
  return (key: string) => {
    const tasks = perSlice.get(key)!;
    const serviceTaskId = tasks.find(
      (t) => t.responsibility === 'service',
    )!.taskId;
    const client = tasks.find((t) => t.responsibility === 'client');
    return {
      taskIds: tasks.map((t) => t.taskId),
      serviceTaskId,
      clientObligationIds:
        client?.obligationRefs.flatMap((ref) =>
          ref.kind === 'client' ? [ref.clientObligationId] : [],
        ) ?? [],
    };
  };
}
export function implementationVerificationDigest({
  data,
  source,
}: ImplementationSlice) {
  const { cases, derivedPrefixes, prefixChecks, skippedDerivations } = data;
  return digestOf({
    policyDigest: source.policyDigest,
    cases,
    derivedPrefixes,
    prefixChecks,
    skippedDerivations,
    interactions: data.interactions,
  });
}

export function implementationManifestTarget(
  manifest: ImplementationManifest,
  target: ImplementationTarget,
) {
  const { occurrenceIndex, slices } = manifest.data;
  const index =
    'flowId' in target || 'obligationId' in target
      ? indexedImplementationSlice(occurrenceIndex, target)
      : slices.findIndex(({ sliceKey, operations }) =>
          'sliceKey' in target
            ? sliceKey === target.sliceKey
            : operations.some((operation) =>
                'operationId' in target
                  ? operation.operationId === target.operationId
                  : operation.method === target.method &&
                    operation.path === target.path,
              ),
        );
  if (index === undefined || index < 0)
    throw new Error(
      'IMPLEMENTATION_MANIFEST_TARGET: expected one matching slice',
    );
  return index;
}

export type ImplementationLookup =
  | { contextRef: string }
  | { storyId: string }
  | { entityId: string; attribute?: string }
  | { ruleId: string }
  | { obligationId: string };

export function lookupImplementationSlices(
  manifest: ImplementationManifest,
  lookup: ImplementationLookup,
) {
  const { contexts, stories, entities, rules, slices, occurrenceIndex } =
    manifest.data;
  if ('obligationId' in lookup) {
    const index = indexedImplementationSlice(occurrenceIndex, lookup);
    return index === undefined ? [] : [slices[index]!];
  }
  let keys: string[] | undefined;
  if ('contextRef' in lookup)
    keys = contexts.find(({ id }) => id === lookup.contextRef)?.sliceKeys;
  else if ('storyId' in lookup)
    keys = stories.find(({ id }) => id === lookup.storyId)?.sliceKeys;
  else if ('ruleId' in lookup)
    keys = rules.find(({ id }) => id === lookup.ruleId)?.sliceKeys;
  else {
    const entity = entities.find(({ id }) => id === lookup.entityId);
    keys =
      lookup.attribute === undefined
        ? entity?.sliceKeys
        : entity?.fields.find(({ id }) => id === lookup.attribute)?.sliceKeys;
  }
  const selected = new Set(keys);
  return slices.filter(({ sliceKey }) => selected.has(sliceKey));
}

export const generateImplementationManifestSchema = () =>
  generateContractSchema(
    'implementation-manifest',
    implementationManifestSchema,
  );
