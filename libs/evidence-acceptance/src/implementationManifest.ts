import { z } from 'zod';
import {
  acceptanceObligationPrefix,
  acceptancePlanSchema,
  contractDigestSchema,
  generateContractSchema,
  implementationBatches,
  implementationOccurrenceKey,
  implementationOccurrenceSchema,
  implementationPrefixObligations,
  implementationSliceKeySchema,
  implementationSliceSchema,
  implementationSourceLocationSchema,
  readVersionedContract,
  validateImplementationSlice,
  type ImplementationTarget,
} from '@evidence/acceptance-compiler';
import { digestOf } from '@evidence/model-core';
import { openApiOperationPointer } from '@evidence/api/delivery';
import { equalJsonData } from '@evidence/schema';
import {
  brunoAssetPathSchema,
  brunoBindingMetadataSchema,
} from './renderers/bruno/brunoToolBindingSchema.js';
import {
  packedBrunoFlowsSchema,
  packedBrunoRefSchema,
  packedBrunoStep,
} from './renderers/bruno/packedBrunoBindings.js';
import {
  implementationOccurrenceIndexSchema,
  indexedImplementationSlice,
  validateImplementationOccurrenceIndex,
} from './implementationOccurrenceIndex.js';

const name = z.string().min(1);
const keys = z.array(implementationSliceKeySchema);
const names = z.array(name);
const digests = z.record(brunoAssetPathSchema, contractDigestSchema);
const location = implementationSourceLocationSchema;
const sharedFile = z.strictObject({
  file: brunoAssetPathSchema,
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

export const implementationManifestVersion = 2;
const manifestData = z.strictObject({
  sliceVersion: implementationSliceSchema.shape.schemaVersion,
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
      file: brunoAssetPathSchema,
      byteDigest: contractDigestSchema,
      semanticDigest: contractDigestSchema,
      verificationDigest: contractDigestSchema,
      bindingDigest: contractDigestSchema,
      dependsOn: keys,
      coverage: z.enum(['exercised', 'unexercised']),
      operations: z.array(operationAddress).nonempty(),
      requestDecisions: requestDecisionInventory,
    }),
  ),
  occurrenceIndex: implementationOccurrenceIndexSchema,
  batches: z.array(
    z.strictObject({
      id: name,
      sliceKeys: keys.nonempty(),
      dependsOn: names,
    }),
  ),
  shared: z.strictObject({
    protocol: sharedImplementationFile,
    domainResources: sharedImplementationFile,
    triage: sharedImplementationFile,
    toolBinding: sharedImplementationFile,
  }),
  bruno: brunoBindingMetadataSchema.extend({
    byteDigests: digests,
    layout: z.strictObject({
      occurrenceIds: names,
      flows: z
        .array(
          z
            .strictObject({
              folder: brunoAssetPathSchema,
              requests: z
                .array(z.int().nonnegative())
                .nonempty()
                .describe('Request order as indexes into occurrenceIds'),
            })
            .nullable(),
        )
        .describe(
          'Layouts in occurrenceIndex.flows order. Null means native-only.',
        ),
    }),
  }),
});

export const implementationManifestSchema = z.strictObject({
  kind: z.literal('ImplementationManifest'),
  schemaVersion: z.literal(implementationManifestVersion),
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

const brunoCard = brunoBindingMetadataSchema
  .pick({ cwd: true, cwdBase: true, requestFileBase: true, environment: true })
  .extend({
    flows: packedBrunoFlowsSchema,
    cases: z.array(
      z.strictObject({
        binding: packedBrunoRefSchema,
        detailReads: z.array(packedBrunoRefSchema),
      }),
    ),
    negatives: z.array(packedBrunoRefSchema),
    prefixes: z.array(packedBrunoRefSchema),
    prefixCommands: z
      .record(name, name)
      .describe(
        'Copyable commands from the project root, keyed by the JSON-encoded [flowId, occurrenceId] pair',
      ),
    firstEntry: implementationOccurrenceSchema.optional(),
    noEntryReason: name.optional(),
    formalAcceptance: name,
  });
export const publishedImplementationSliceSchema =
  implementationSliceSchema.extend({
    bindings: z.strictObject({ bruno: brunoCard }),
  });

export type ImplementationManifest = z.infer<
  typeof implementationManifestSchema
>;
export type PublishedImplementationSlice = z.infer<
  typeof publishedImplementationSliceSchema
>;
export type ImplementationBrunoCard = z.infer<typeof brunoCard>;

export function validateImplementationManifest(
  input: unknown,
): ImplementationManifest {
  const manifest = readVersionedContract(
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
  const { layout } = data.bruno;
  if (layout.flows.length !== data.occurrenceIndex.flows.length)
    throw new Error('IMPLEMENTATION_MANIFEST_LAYOUT: flow inventory differs');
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
  if (
    !equalJsonData(
      data.batches,
      implementationBatches(
        new Map(
          data.slices.map(({ sliceKey, dependsOn }) => [sliceKey, dependsOn]),
        ),
      ),
    )
  )
    throw new Error(
      'IMPLEMENTATION_MANIFEST_DEPENDENCY: invalid implementation batches',
    );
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
    toolBinding: 'bruno-tool-binding.json',
  };
  for (const name of Object.keys(sharedPaths) as (keyof typeof sharedPaths)[])
    if (data.shared[name].file !== sharedPaths[name])
      throw new Error(`IMPLEMENTATION_MANIFEST_FILE: ${name}`);
  if (
    (data.openApiBase === 'release-root' &&
      data.openApi.file !== 'openapi.json') ||
    data.bruno.planDigest !== data.planDigest
  )
    throw new Error(
      'IMPLEMENTATION_MANIFEST_SOURCE: invalid API file or acceptance plan digest',
    );
}

export function validatePublishedImplementationSlice(
  input: unknown,
  commandsByEntity?: Parameters<typeof validateImplementationSlice>[1],
): PublishedImplementationSlice {
  const parsed = readVersionedContract(
    publishedImplementationSliceSchema,
    input,
    'PUBLISHED_SLICE_SHAPE',
  );
  const { bindings, ...slice } = parsed;
  validateImplementationSlice(slice, commandsByEntity);
  const {
    flows,
    cases,
    negatives,
    prefixes,
    prefixCommands,
    firstEntry,
    noEntryReason,
  } = bindings.bruno;
  if (
    cases.length !== slice.data.cases.length ||
    prefixes.length !== slice.data.derivedPrefixes.length
  )
    throw new Error(`PUBLISHED_SLICE_BINDING: ${slice.data.sliceKey}`);
  const used = new Set<string>();
  const resolve = (ref: z.infer<typeof packedBrunoRefSchema>) => {
    const { flow, step } = packedBrunoStep(flows, ref);
    const key = implementationOccurrenceKey({
      flowId: flow.flowId,
      occurrenceId: step.occurrenceId,
    });
    used.add(key);
    return { flow, step, key };
  };
  const authored = new Set<string>();
  let first: z.infer<typeof implementationOccurrenceSchema> | undefined;
  for (const [index, instance] of slice.data.cases.entries()) {
    const { binding, detailReads } = cases[index]!;
    const { flow, step, key } = resolve(binding);
    const { route } = instance.step;
    const obligationPrefix = acceptanceObligationPrefix(
      flow.flowId,
      step.occurrenceId,
    );
    if (
      key !== implementationOccurrenceKey(instance) ||
      step.routeId !== route.id ||
      step.operationId !== route.operationId ||
      step.method !== route.method ||
      step.path !== route.path ||
      flow.tier !== instance.tier ||
      !equalJsonData(
        step.obligations.map((suffix) => obligationPrefix + suffix),
        instance.obligations.map(({ obligationId }) => obligationId),
      ) ||
      !equalJsonData(step.negativeOf, instance.negativeOf)
    )
      throw new Error(`PUBLISHED_SLICE_BINDING: ${key}`);
    if (!step.negativeOf) {
      authored.add(key);
      if (!first && flow.entry.status === 'available')
        first = { flowId: flow.flowId, occurrenceId: step.occurrenceId };
    }
    const detail = slice.data.operations.find(
      ({ routeId }) => routeId === route.id,
    )?.canonicalReadRouteId;
    const detailKeys = new Set<string>();
    for (const ref of detailReads) {
      const read = resolve(ref);
      if (
        detailKeys.has(read.key) ||
        read.flow !== flow ||
        read.step.routeId !== detail ||
        read.step.method !== 'GET'
      )
        throw new Error(`PUBLISHED_SLICE_DETAIL: ${key}`);
      detailKeys.add(read.key);
    }
  }
  if (
    !equalJsonData(firstEntry, first) ||
    Boolean(noEntryReason) === Boolean(first)
  )
    throw new Error(`PUBLISHED_SLICE_ENTRY: ${slice.data.sliceKey}`);
  const negativeKeys = new Set<string>();
  for (const ref of negatives) {
    const { step, key } = resolve(ref);
    if (
      negativeKeys.has(key) ||
      !step.negativeOf ||
      !authored.has(implementationOccurrenceKey(step.negativeOf))
    )
      throw new Error(`PUBLISHED_SLICE_NEGATIVE: ${key}`);
    negativeKeys.add(key);
  }
  for (const [index, prefix] of slice.data.derivedPrefixes.entries()) {
    const { flow, step, key } = resolve(prefixes[index]!);
    const obligationPrefix = acceptanceObligationPrefix(
      flow.flowId,
      step.occurrenceId,
    );
    if (
      key !== implementationOccurrenceKey(prefix) ||
      step.routeId !== prefix.routeId ||
      !equalJsonData(
        step.obligations.map((suffix) => obligationPrefix + suffix),
        implementationPrefixObligations(slice.data, prefix).map(
          ({ obligationId }) => obligationId,
        ),
      )
    )
      throw new Error(`PUBLISHED_SLICE_PREFIX: ${key}`);
  }
  const flowIds = new Set<string>();
  let commandCount = 0;
  for (const { flowId, entry, steps } of flows) {
    if (flowIds.has(flowId))
      throw new Error(`PUBLISHED_SLICE_BINDING: ${flowId}`);
    flowIds.add(flowId);
    const requests =
      entry.status === 'available' ? entry.requestFiles.length : 0;
    let last = 0;
    for (const {
      occurrenceId,
      requestCount,
      obligations,
      unsupported,
    } of steps) {
      const key = implementationOccurrenceKey({ flowId, occurrenceId });
      if (requests) commandCount++;
      if (
        !used.delete(key) ||
        Object.hasOwn(prefixCommands, key) !== Boolean(requests) ||
        (requests
          ? requestCount === undefined ||
            requestCount <= last ||
            requestCount > requests
          : requestCount !== undefined) ||
        new Set(obligations).size !== obligations.length ||
        unsupported.some((suffix) => !obligations.includes(suffix))
      )
        throw new Error(`PUBLISHED_SLICE_BINDING: ${key}`);
      last = requestCount ?? 0;
    }
    if (last !== requests)
      throw new Error(`PUBLISHED_SLICE_BINDING: ${flowId}`);
  }
  if (used.size || commandCount !== Object.keys(prefixCommands).length)
    throw new Error(`PUBLISHED_SLICE_BINDING: ${slice.data.sliceKey}`);
  return parsed;
}

export function implementationVerificationDigest({
  card,
  bytes,
}: {
  card: ImplementationBrunoCard;
  bytes: Readonly<Record<string, string>>;
}) {
  const inputs = new Set<string>();
  for (const { entry } of card.flows)
    if (entry.status === 'available') {
      for (const file of entry.configFiles) inputs.add(file);
      for (const file of entry.requestFiles)
        inputs.add(`${entry.folder}/${file}`);
    }
  return digestOf({
    card,
    bytes: [...inputs].sort().map((path) => {
      if (!Object.hasOwn(bytes, path))
        throw new Error(`PUBLISHED_SLICE_FILE: ${path}`);
      return [path, bytes[path]];
    }),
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
export const generatePublishedImplementationSliceSchema = () =>
  generateContractSchema(
    'published-implementation-slice',
    publishedImplementationSliceSchema,
  );
