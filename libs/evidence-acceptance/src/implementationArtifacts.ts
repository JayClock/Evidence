import {
  acceptancePlanDigest,
  readContract,
  validateAcceptancePlan,
  type AcceptancePlan,
} from '@evidence/acceptance-compiler';
import type {
  ExtensionRegistry,
  ExtensionValidationRun,
  ExtensionProjection,
  Projector,
  Validator,
} from '@evidence/acceptance-compiler/extensions';
import {
  buildImplementationContext,
  validateImplementationSlice,
  type ImplementationContext,
  type ImplementationContextInput,
  type ImplementationSlice,
  type ImplementationTarget,
} from '@evidence/acceptance-compiler/implementation';
import {
  buildValidationReport,
  buildVerificationPlan,
  verificationPlanDigest,
  type ValidationReport,
} from '@evidence/acceptance-compiler/verification';
import { pointerTarget } from '@evidence/api/delivery';
import {
  compactCanonicalJson,
  digestBytes,
  equalJsonData,
  isRecord,
  prettyCanonicalJson,
} from '@evidence/schema';
import { digestOf } from '@evidence/model-core';
import {
  indexImplementationOccurrences,
  indexedImplementationOccurrence,
  matchesIndexedImplementationOccurrences,
} from './implementationOccurrenceIndex.js';
import {
  implementationManifestTarget,
  checkImplementationManifest,
  implementationManifestSchema,
  implementationVerificationDigest,
  assignmentIndex,
  validateImplementationManifest,
  type ImplementationManifest,
} from './implementationManifest.js';
import { projectImplementationProducts } from './renderers/implementationProducts.js';
import type { ProjectionResult } from './renderers/bruno/projectionResult.js';
import { protocolContract, triageCatalog } from './implementationGuidance.js';

import {
  protocolSchema,
  domainResourcesSchema,
  triageSchema,
} from './implementationSharedSchemas.js';

export interface ImplementationArtifacts {
  context: ImplementationContext;
  manifest: ImplementationManifest;
  files: Readonly<Record<string, string>>;
  acceptanceFiles: Readonly<Record<string, string>>;
  openApi: string;
}

export interface ImplementationPublicationInput
  extends ImplementationContextInput {
  openApiPublication?: 'release' | 'projection';
}

export interface ImplementationArtifactReader {
  diagnosticPath?(source: 'acceptance' | 'openapi', file: string): string;
  readImplementation(file: string): string | Uint8Array | undefined;
  readAcceptance(file: string): string | Uint8Array | undefined;
  readOpenApi(file: string): string | Uint8Array | undefined;
  readModelSource?(file: string): string | Uint8Array | undefined;
  listImplementation?(): readonly string[];
  /** Lists implementation products relative to the acceptance root. */
  listAcceptance?(): readonly string[];
}

type ImplementationValidationInput = {
  readonly input: ImplementationPublicationInput;
  readonly plan: AcceptancePlan;
  readonly context: ImplementationContext;
  readonly reader: ImplementationArtifactReader;
  readonly registry: ExtensionRegistry;
};

type SliceProjectionInput = {
  readonly input: ImplementationContextInput;
  readonly plan: AcceptancePlan;
};

export const implementationSliceProjector: Projector<
  SliceProjectionInput,
  ImplementationContext
> = {
  descriptor: {
    kind: 'projector',
    id: 'implementation-slices',
    implementationVersion: '2',
    input: { kind: 'ImplementationContext' },
    output: { kind: 'ImplementationContext' },
    capabilities: ['implementation.slice'],
    capabilityEvidence: [
      {
        capability: 'implementation.slice',
        fixtureId: 'implementation-slices-v2',
        fixtureVersion: '2',
      },
    ],
    dependencies: [],
    outputPaths: [
      'implementation/slices',
      'implementation/manifest.json',
      'implementation/protocol.json',
      'implementation/domain-resources.json',
      'implementation/triage.json',
      'implementation/plan.json',
      'implementation/tasks.md',
      'implementation/interactions.md',
    ],
    stateGroups: ['implementation-slice-publication'],
    environments: [],
    requiresAuthorization: true,
  },
  project(input, context): ExtensionProjection<ImplementationContext> {
    context.signal.throwIfAborted();
    return {
      kind: 'ExtensionProjection',
      descriptor: {
        id: 'implementation-slices',
        implementationVersion: '2',
        output: { kind: 'ImplementationContext' },
      },
      input: context.input,
      provenance: context.provenance,
      output: buildImplementationContext({ ...input.input, plan: input.plan }),
      diagnostics: [],
    };
  },
};

export const implementationAssetsValidator: Validator<ImplementationValidationInput> =
  {
    descriptor: {
      kind: 'validator',
      id: 'implementation-assets',
      implementationVersion: '1',
      input: { kind: 'ImplementationPublication' },
      output: { kind: 'ValidationReport' },
      capabilities: ['publication.integrity'],
      capabilityEvidence: [
        {
          capability: 'publication.integrity',
          fixtureId: 'implementation-assets-integrity-v1',
          fixtureVersion: '1',
        },
      ],
      dependencies: ['bruno', 'implementation-slices'],
      outputPaths: [],
      stateGroups: ['implementation-publication'],
      environments: [],
      requiresAuthorization: false,
    },
    validate(input, _context, run) {
      return verifyImplementationArtifactsCore(input, run);
    },
  };

export const implementationByteDigest = (value: string | Uint8Array) =>
  `sha256:${digestBytes(value)}`;

function jsonFrom(
  bytes: string | Uint8Array | undefined,
  file: string,
): unknown {
  if (bytes === undefined)
    throw new Error(`IMPLEMENTATION_ASSET_MISSING: ${file}`);
  try {
    return JSON.parse(
      typeof bytes === 'string'
        ? bytes
        : new TextDecoder('utf-8', { fatal: true }).decode(bytes),
    );
  } catch (cause) {
    throw new Error(`IMPLEMENTATION_ASSET_JSON: ${file}`, { cause });
  }
}

/** Collection layout from the ordered plan, independent of any slice's selected requests. */
function implementationLookups(context: ImplementationContext) {
  const storySlices = new Map<string, Set<string>>();
  const entitySlices = new Map<string, Set<string>>();
  const fieldSlices = new Map<string, Set<string>>();
  const ruleSlices = new Map<string, Set<string>>();
  const contextSlices = new Map<string, Set<string>>();
  function add(index: Map<string, Set<string>>, id: string, key: string) {
    const keys = index.get(id) ?? new Set<string>();
    keys.add(key);
    index.set(id, keys);
  }
  for (const { data } of context.slices) {
    const key = data.sliceKey;
    add(contextSlices, data.identity.contextRef, key);
    for (const id of data.entityRefs) add(entitySlices, id, key);
    for (const { id, reads } of data.rules) {
      add(ruleSlices, id, key);
      for (const { entityRef, attribute } of reads) {
        add(entitySlices, entityRef, key);
        add(fieldSlices, JSON.stringify([entityRef, attribute]), key);
      }
    }
    for (const {
      activatedByStories,
      contract,
      contextRef,
      entityRef,
    } of data.operations) {
      add(contextSlices, contextRef, key);
      for (const id of activatedByStories) add(storySlices, id, key);
      for (const field of Array.isArray(contract.outputFields)
        ? contract.outputFields
        : []) {
        if (
          field &&
          typeof field === 'object' &&
          'name' in field &&
          typeof field.name === 'string'
        )
          add(fieldSlices, JSON.stringify([entityRef, field.name]), key);
      }
    }
    for (const {
      flowId,
      step: { provenance },
    } of data.cases) {
      add(storySlices, flowId, key);
      add(storySlices, provenance.storyId, key);
      if (provenance.journeyId) add(storySlices, provenance.journeyId, key);
    }
  }
  return {
    contexts: context.contexts.map((value) => ({
      ...value,
      sliceKeys: [...(contextSlices.get(value.id) ?? [])],
    })),
    stories: context.stories.map((value) => ({
      ...value,
      sliceKeys: [...(storySlices.get(value.id) ?? [])],
    })),
    entities: context.entities.map(({ fields, ...value }) => ({
      ...value,
      sliceKeys: [...(entitySlices.get(value.id) ?? [])],
      fields: fields.map(({ name: id, source }) => ({
        id,
        source,
        sliceKeys: [...(fieldSlices.get(JSON.stringify([value.id, id])) ?? [])],
      })),
    })),
    rules: context.rules.map((value) => ({
      ...value,
      sliceKeys: [...(ruleSlices.get(value.id) ?? [])],
    })),
  };
}

function implementationSliceInventory({ data, source }: ImplementationSlice) {
  return {
    sliceKey: data.sliceKey,
    contextRef: data.identity.contextRef,
    semanticDigest: source.contentDigest,
    dependsOn: data.dependsOn,
    coverage: data.coverage.status,
    operations: data.operations.map(
      ({
        routeId,
        operationId,
        method,
        path,
        pointer,
        status,
        entityRef,
        purpose,
        canonicalReadRouteId,
        allowedRoles,
      }) => ({
        routeId,
        operationId,
        method,
        path,
        pointer,
        status,
        entityRef,
        purpose,
        ...(canonicalReadRouteId && { canonicalReadRouteId }),
        allowedRoles,
      }),
    ),
  };
}

function requestDecisionInventory({
  requestLifecycles,
}: ImplementationSlice['data']) {
  return requestLifecycles.map(({ requestRef, transitions }) => ({
    requestRef,
    transitions: transitions.map(({ to, event, ruleRef, operationIds }) => ({
      to,
      event,
      ruleRef,
      operationIds,
    })),
  }));
}

function matchesAssignment(
  entry: ImplementationManifest['data']['slices'][number],
  expected: ReturnType<ReturnType<typeof assignmentIndex>>,
) {
  return (
    entry.serviceTaskId === expected.serviceTaskId &&
    equalJsonData(entry.taskIds, expected.taskIds)
  );
}
function matchesSliceInventory(
  entry: ImplementationManifest['data']['slices'][number],
  slice: ImplementationSlice,
) {
  const expected = implementationSliceInventory(slice);
  return (Object.keys(expected) as (keyof typeof expected)[]).every((key) =>
    equalJsonData(entry[key], expected[key]),
  );
}

const emptyImplementationReason =
  'No domain implementation routes in this snapshot.';
/** Assemble a source-bound implementation publication and its tool bindings. */
export function assembleImplementationArtifacts(
  registry: ExtensionRegistry,
  input: ImplementationPublicationInput,
  tool?: ProjectionResult,
): ImplementationArtifacts {
  const plan = validateAcceptancePlan(input.plan, input.expectedSource);
  const planDigest = acceptancePlanDigest(plan);
  const provenance = {
    sourceDigest: plan.source.modelDigest,
    modelId: plan.source.modelId,
    planDigest,
    sourceKind: plan.source.kind,
  };
  const authorization = { allowed: true, scope: 'publication' };
  const context = registry.projectSync<ImplementationContext>(
    'implementation-slices',
    { input, plan },
    {
      input: {
        kind: 'ImplementationContext',
        digest: planDigest,
      },
      provenance,
      requiredCapabilities: ['implementation.slice'],
      authorization,
    },
  ).output;
  const products = projectImplementationProducts(
    registry,
    plan,
    input.delivery,
    context,
    'publish',
    tool,
  );
  const files: Record<string, string> = { ...products.implementationFiles };
  const assignments = assignmentIndex(context);
  const openApi = prettyCanonicalJson(input.delivery.openapi);
  const asset = (file: string, value: unknown, compact = false) => {
    const bytes = compact
      ? `${compactCanonicalJson(value)}\n`
      : prettyCanonicalJson(value);
    files[file] = bytes;
    return { file, byteDigest: implementationByteDigest(bytes) };
  };
  const cards = new Map(
    context.slices.map((slice) => [slice.data.sliceKey, slice]),
  );
  const slices = context.slices.map((slice) => {
    const { data } = slice;
    return {
      ...implementationSliceInventory(slice),
      ...assignments(data.sliceKey),
      requestDecisions: requestDecisionInventory(data),
      verificationDigest: implementationVerificationDigest(slice),
      toolDigests: products.sliceDigests(data.sliceKey),
      ...asset(`slices/${data.sliceKey}.json`, slice, true),
    };
  });
  const shared = sharedImplementationEvidence(plan, context, cards);
  const sharedAsset = (
    file: string,
    value: { data: unknown },
    compact = false,
  ) => ({
    ...asset(file, value, compact),
    contentDigest: digestOf(value.data),
  });
  const occurrenceIndex = indexImplementationOccurrences(context.slices, plan);
  const projectedOpenApi = input.openApiPublication === 'projection';
  const openApiDigest = implementationByteDigest(openApi);
  const manifest = validateImplementationManifest({
    kind: 'ImplementationManifest',
    source: plan.source,
    data: {
      planDigest: context.planDigest,
      fileBase: 'implementation-root',
      modelSourceBase: 'model-root',
      ...(projectedOpenApi
        ? {
            openApiBase: 'model-projection',
            openApi: { byteDigest: openApiDigest },
          }
        : {
            openApiBase: 'release-root',
            openApi: { file: 'openapi.json', byteDigest: openApiDigest },
          }),
      ...(!slices.length && { emptyReason: emptyImplementationReason }),
      ...implementationLookups(context),
      excludedOperations: context.excludedOperations,
      slices,
      occurrenceIndex,
      shared: {
        protocol: sharedAsset('protocol.json', shared.protocol),
        domainResources: sharedAsset(
          'domain-resources.json',
          shared.domainResources,
        ),
        triage: sharedAsset('triage.json', shared.triage),
      },
      products: products.inventory,
    },
  });
  files['manifest.json'] = `${compactCanonicalJson(manifest)}\n`;
  return { context, manifest, files, acceptanceFiles: products.files, openApi };
}

export function readPublishedImplementation(
  reader: Pick<ImplementationArtifactReader, 'readImplementation'>,
  target: ImplementationTarget,
): ImplementationSlice {
  const manifest = validateImplementationManifest(
    jsonFrom(reader.readImplementation('manifest.json'), 'manifest.json'),
  );
  return readCheckedImplementationCard(
    reader,
    manifest,
    implementationManifestTarget(manifest, target),
  );
}

const sharedImplementationSchemas = {
  protocol: protocolSchema,
  domainResources: domainResourcesSchema,
  triage: triageSchema,
};
const sharedImplementationKeys = Object.keys(
  sharedImplementationSchemas,
) as (keyof typeof sharedImplementationSchemas)[];

type SharedImplementationKey = keyof typeof sharedImplementationSchemas;

function checkPublishedSharedImplementation(
  manifest: ImplementationManifest,
  key: SharedImplementationKey,
  value: unknown,
  actualDigest: string,
): void {
  const { file, byteDigest, contentDigest } = manifest.data.shared[key];
  const invalid = `IMPLEMENTATION_ASSET_IDENTITY: ${file}`;
  const { modelId, modelDigest, policyDigest } = manifest.source;
  const { planDigest } = manifest.data;
  const asset = readContract<{ source: unknown; data: object }>(
    sharedImplementationSchemas[key],
    value,
    invalid,
  );
  if (
    !equalJsonData(asset.source, {
      kind: 'publication',
      modelId,
      modelDigest,
      policyDigest,
      planDigest,
    }) ||
    ('planDigest' in asset.data && asset.data.planDigest !== planDigest) ||
    digestOf(asset.data) !== contentDigest ||
    actualDigest !== byteDigest ||
    actualDigest !== implementationByteDigest(prettyCanonicalJson(asset))
  )
    throw new Error(invalid);
}

/** Check surviving assets against their own publication before replacing a tree. */
export function checkPublishedImplementationAssets(
  reader: Pick<ImplementationArtifactReader, 'readImplementation'>,
  manifest: ImplementationManifest,
  missingFiles: ReadonlySet<string>,
  onCard?: (card: ImplementationSlice) => void,
): void {
  for (const key of sharedImplementationKeys) {
    const { file } = manifest.data.shared[key];
    if (missingFiles.has(file)) continue;
    const bytes = reader.readImplementation(file);
    const value = jsonFrom(bytes, file);
    checkPublishedSharedImplementation(
      manifest,
      key,
      value,
      implementationByteDigest(bytes!),
    );
  }
  for (const [index, { file }] of manifest.data.slices.entries()) {
    if (missingFiles.has(file)) continue;
    const card = readCheckedImplementationCard(reader, manifest, index);
    onCard?.(card);
  }
}

function readCheckedImplementationCard(
  reader: Pick<ImplementationArtifactReader, 'readImplementation'>,
  manifest: ImplementationManifest,
  index: number,
) {
  const { slices, excludedOperations, occurrenceIndex } = manifest.data;
  const entry = slices[index]!;
  const bytes = reader.readImplementation(entry.file);
  const publishedOperations = slices.flatMap(({ operations }) => operations);
  const commandsByEntity = Map.groupBy(
    publishedOperations.filter(({ method }) => method === 'POST'),
    ({ entityRef }) => entityRef,
  );
  const card = validateImplementationSlice(
    jsonFrom(bytes, entry.file),
    commandsByEntity,
  );
  if (implementationByteDigest(bytes!) !== entry.byteDigest)
    throw new Error(`IMPLEMENTATION_ASSET_BYTES: ${entry.file}`);
  const { data, source } = card;
  if (
    source.modelId !== manifest.source.modelId ||
    !matchesSliceInventory(entry, card) ||
    !matchesIndexedImplementationOccurrences(occurrenceIndex, index, data) ||
    implementationVerificationDigest(card) !== entry.verificationDigest
  )
    throw new Error(`IMPLEMENTATION_ASSET_IDENTITY: ${entry.file}`);
  const ruleIds = new Set(data.rules.map(({ id }) => id));
  for (const { id, sliceKeys } of manifest.data.rules)
    if (sliceKeys.includes(data.sliceKey) && !ruleIds.delete(id))
      throw new Error(`IMPLEMENTATION_ASSET_RULES: ${entry.file}/${id}`);
  if (ruleIds.size)
    throw new Error(
      `IMPLEMENTATION_ASSET_RULES: ${entry.file}/${ruleIds.values().next().value}`,
    );
  if (!equalJsonData(entry.requestDecisions, requestDecisionInventory(data)))
    throw new Error(
      `IMPLEMENTATION_ASSET_LIFECYCLE: ${entry.file} request decisions differ`,
    );
  const slicesByKey = new Map(slices.map((entry) => [entry.sliceKey, entry]));
  const operationsByRoute = new Map(
    publishedOperations.map((op) => [op.routeId, op]),
  );
  for (const {
    targetSliceKey,
    targetRouteId,
    kind,
    rel,
    hrefTemplate,
  } of data.navigation) {
    const targets = targetSliceKey
      ? slicesByKey.get(targetSliceKey)?.operations
      : excludedOperations;
    const target = targets?.find(({ routeId }) => routeId === targetRouteId);
    if (
      !target ||
      (target.method === 'GET') !== (kind === 'link') ||
      target.path !== hrefTemplate
    )
      throw new Error(`SLICE_NAVIGATION: ${rel} -> ${targetRouteId}`);
  }
  for (const { flowId, step } of data.cases) {
    if (!step.asyncPoll) continue;
    const pollRoute = operationsByRoute.get(
      step.route.id,
    )?.canonicalReadRouteId;
    const poll =
      pollRoute === undefined ? undefined : operationsByRoute.get(pollRoute);
    if (
      poll?.method !== 'GET' ||
      (!step.asyncPoll.omitAuth &&
        poll.allowedRoles.length &&
        !poll.allowedRoles.includes(step.actingRoleRef))
    )
      throw new Error(
        `SLICE_POLL: ${flowId}/${step.occurrenceId} polling operation or role`,
      );
    for (const { name, afterStepRef, readerRoleRef, omitAuth } of step.asyncPoll
      .results) {
      const row = indexedImplementationOccurrence(occurrenceIndex, {
        flowId,
        occurrenceId: afterStepRef,
      });
      const confirmation =
        row && row[3] !== null ? slices[row[1]]?.operations[row[3]] : undefined;
      const edge = data.navigation.find(
        (link) =>
          link.sourceRouteId === pollRoute &&
          link.kind === 'link' &&
          link.rel === 'ev:result' &&
          link.name === name,
      );
      const target = edge && operationsByRoute.get(edge.targetRouteId);
      const wrongWriteResult = data.navigation.some(
        (link) =>
          link.sourceRouteId === step.route.id &&
          link.kind === 'link' &&
          link.rel === 'ev:result' &&
          link.name === name &&
          link.targetRouteId !== target?.routeId,
      );
      if (
        confirmation?.method !== 'POST' ||
        confirmation.purpose !== 'confirm' ||
        target?.method !== 'GET' ||
        target.routeId !== confirmation.canonicalReadRouteId ||
        target.entityRef !== confirmation.entityRef ||
        wrongWriteResult ||
        (!omitAuth &&
          target.allowedRoles.length &&
          !target.allowedRoles.includes(readerRoleRef))
      )
        throw new Error(
          `SLICE_POLL: ${flowId}/${step.occurrenceId}/${name} result operation or role`,
        );
    }
  }
  return card;
}

function sharedImplementationEvidence(
  plan: AcceptancePlan,
  context: ImplementationContext,
  slices: ReadonlyMap<string, ImplementationSlice>,
) {
  const { modelId, modelDigest, policyDigest } = plan.source;
  const source = {
    kind: 'publication',
    modelId,
    modelDigest,
    policyDigest,
    planDigest: context.planDigest,
  };
  const protocol = protocolContract(
    plan.data.execution.auth,
    plan.data.execution.acceptance,
    plan.data.execution.curieHrefTemplate,
  );
  return {
    protocol: readContract(
      protocolSchema,
      {
        kind: 'ImplementationProtocol',
        source,
        data: {
          ...protocol,
          backend: {
            ...protocol.backend,
            contextBoundaries:
              'Business flows only read domain resources. Domain stories use selected aggregate writes with the latest strong ETag in If-Match after root creation. Signing does not write back to the channel. See the manifest for Context ownership.',
          },
        },
      },
      'IMPLEMENTATION_PROTOCOL_SHAPE',
    ),
    domainResources: readContract(
      domainResourcesSchema,
      {
        kind: 'ImplementationDomainResources',
        source,
        data: {
          seeds: context.domainResources.seeds,
          reset:
            'Reset the test ledger and reload seeds before each independent flow, including derived flows and retries.',
          reads: context.domainResources.reads.map((read) => {
            const { data } = slices.get(read.sliceKey)!;
            const checks = data.cases.filter(
              ({ step }) => step.route.id === read.routeId,
            );
            return {
              ...read,
              navigation: data.navigation.filter(
                ({ sourceRouteId }) => sourceRouteId === read.routeId,
              ),
              occurrences: checks
                .filter(({ origin }) => origin === 'authored')
                .map(({ flowId, occurrenceId }) => ({ flowId, occurrenceId })),
              derivedChecks: checks
                .filter(({ origin }) => origin !== 'authored')
                .map(({ flowId, occurrenceId }) => ({ flowId, occurrenceId })),
            };
          }),
        },
      },
      'IMPLEMENTATION_DOMAIN_RESOURCES_SHAPE',
    ),
    triage: readContract(
      triageSchema,
      {
        kind: 'ImplementationTriage',
        source,
        data: {
          cases: triageCatalog.cases.map((item) => ({
            ...item,
            retest:
              'Resolve the obligation ID in the manifest and use its occurrence on the card. Run the selected prefix or formal acceptance.',
          })),
          lookup: 'manifest.json',
        },
      },
      'IMPLEMENTATION_TRIAGE_SHAPE',
    ),
  };
}

const implementationAssetsTaskId = 'implementation-assets';

/** Derive the expected inventory from the selected source before reading publication bytes. */
function verifyImplementationArtifactsCore(
  { input, plan, context, reader, registry }: ImplementationValidationInput,
  { plan: verification, runId }: ExtensionValidationRun,
): ValidationReport {
  const startedAt = new Date().toISOString();
  const taskId = implementationAssetsTaskId;
  const findings: ValidationReport['data']['findings'] = [];
  function finding(file: string, error: unknown) {
    const reason = String(error instanceof Error ? error.message : error);
    findings.push({
      code: reason.split(':')[0]!,
      file,
      taskId,
      reason,
    });
  }
  function readChecked<T>(
    file: string,
    read: () => string | Uint8Array | undefined,
    validate: (value: unknown, bytes: string | Uint8Array) => T,
  ): T | undefined {
    try {
      const bytes = read();
      if (bytes === undefined)
        throw new Error(`IMPLEMENTATION_ASSET_MISSING: ${file}`);
      return validate(jsonFrom(bytes, file), bytes);
    } catch (error) {
      finding(file, error);
      return undefined;
    }
  }
  const modelSources = new Map<string, unknown>();
  function checkModelSource(
    artifact: string,
    { file, pointer }: { file: string; pointer: string },
    id: string,
    field?: string,
  ) {
    if (!reader.readModelSource) return;
    try {
      if (input.sourcePaths?.get(id) !== file)
        throw Error('source path differs');
      if (!modelSources.has(file)) {
        const bytes = reader.readModelSource(file);
        modelSources.set(file, jsonFrom(bytes, file));
      }
      const source = modelSources.get(file);
      if (!isRecord(source) || source.id !== id)
        throw Error('source ID differs');
      const target = pointer === '#' ? source : pointerTarget(source, pointer);
      if (field !== undefined && (!isRecord(target) || target.name !== field))
        throw Error('source field differs');
    } catch (error) {
      finding(
        artifact,
        new Error(
          `IMPLEMENTATION_MODEL_SOURCE: ${file}${pointer}: ${String(error)}`,
        ),
      );
    }
  }
  const inventory = readChecked(
    'manifest.json',
    () => reader.readImplementation('manifest.json'),
    (value) =>
      readContract(
        implementationManifestSchema,
        value,
        'IMPLEMENTATION_MANIFEST_SHAPE',
      ),
  );
  let manifest: ImplementationManifest | undefined;
  if (inventory) {
    try {
      checkImplementationManifest(inventory);
      manifest = inventory;
    } catch (error) {
      finding('manifest.json', error);
    }
  }
  const expectedSlices = new Map(
    context.slices.map((slice) => [slice.data.sliceKey, slice]),
  );
  const publishedSlices = new Map(
    inventory?.data.slices.map((slice) => [slice.sliceKey, slice]) ?? [],
  );
  const occurrenceIndex = indexImplementationOccurrences(context.slices, plan);
  if (inventory) {
    for (const { id, source } of [
      ...inventory.data.stories,
      ...inventory.data.rules,
    ])
      checkModelSource('manifest.json', source, id);
    for (const { id, source, fields } of inventory.data.entities) {
      checkModelSource('manifest.json', source, id);
      for (const field of fields)
        checkModelSource('manifest.json', field.source, id, field.id);
    }
    if (
      !equalJsonData(inventory.source, plan.source) ||
      inventory.data.planDigest !== context.planDigest
    )
      finding(
        'manifest.json',
        new Error(
          'IMPLEMENTATION_ASSET_IDENTITY: manifest source or plan differs',
        ),
      );
    const sourceInventory = {
      ...implementationLookups(context),
      excludedOperations: context.excludedOperations,
      occurrenceIndex,
      emptyReason: context.slices.length
        ? undefined
        : emptyImplementationReason,
    };
    for (const field of Object.keys(
      sourceInventory,
    ) as (keyof typeof sourceInventory)[]) {
      if (!equalJsonData(inventory.data[field], sourceInventory[field]))
        finding(
          'manifest.json',
          new Error(`IMPLEMENTATION_ASSET_INVENTORY: ${field} differs`),
        );
    }
    if (
      !equalJsonData(
        inventory.data.slices.map(({ sliceKey }) => sliceKey),
        [...expectedSlices.keys()],
      )
    )
      finding(
        'manifest.json',
        new Error('IMPLEMENTATION_ASSET_INVENTORY: slice inventory differs'),
      );
    const assignments = assignmentIndex(context);
    for (const entry of inventory.data.slices) {
      const expected = expectedSlices.get(entry.sliceKey);
      if (
        expected &&
        (!matchesSliceInventory(entry, expected) ||
          !matchesAssignment(entry, assignments(entry.sliceKey)) ||
          !equalJsonData(
            entry.requestDecisions,
            requestDecisionInventory(expected.data),
          ))
      )
        finding(
          'manifest.json',
          new Error(
            `IMPLEMENTATION_ASSET_INVENTORY: ${entry.sliceKey} differs`,
          ),
        );
    }
    for (const key of expectedSlices.keys())
      if (!publishedSlices.has(key)) {
        const cardFile = `slices/${key}.json`;
        finding(
          'manifest.json',
          new Error(`IMPLEMENTATION_ASSET_MISSING: ${cardFile}`),
        );
        if (reader.readImplementation(cardFile) === undefined)
          finding(
            cardFile,
            new Error(`IMPLEMENTATION_ASSET_MISSING: ${cardFile}`),
          );
      }
    for (const key of publishedSlices.keys())
      if (!expectedSlices.has(key))
        finding(
          'manifest.json',
          new Error(`IMPLEMENTATION_ASSET_UNEXPECTED: slices/${key}.json`),
        );
  }
  if (manifest) {
    const products = projectImplementationProducts(
      registry,
      plan,
      input.delivery,
      context,
      'verify',
    );
    if (!equalJsonData(products.inventory, manifest.data.products))
      finding(
        'manifest.json',
        new Error('IMPLEMENTATION_ASSET_INVENTORY: product inventory differs'),
      );
    for (const [key, expected] of expectedSlices) {
      const entry = publishedSlices.get(key);
      if (!entry) continue;
      const { file } = entry;
      readChecked(
        file,
        () => reader.readImplementation(file),
        (value, bytes) => {
          if (implementationByteDigest(bytes) !== entry.byteDigest)
            finding(file, new Error(`IMPLEMENTATION_ASSET_BYTES: ${file}`));
          const { data, source } = validateImplementationSlice(value);
          for (const rule of data.rules)
            checkModelSource(file, rule.source, rule.id);
          if (
            !equalJsonData(data, expected.data) ||
            !equalJsonData(source, expected.source)
          )
            throw new Error(`IMPLEMENTATION_ASSET_IDENTITY: ${file}`);
          if (!equalJsonData(entry.toolDigests, products.sliceDigests(key)))
            finding(
              file,
              new Error(
                `IMPLEMENTATION_ASSET_IDENTITY: ${file}: tool digest differs`,
              ),
            );
          if (
            implementationVerificationDigest(expected) !==
            entry.verificationDigest
          )
            finding(
              file,
              new Error(
                `IMPLEMENTATION_ASSET_IDENTITY: ${file}: verification digest differs`,
              ),
            );
        },
      );
    }
    const shared = manifest.data.shared;
    const expectedShared = sharedImplementationEvidence(
      plan,
      context,
      expectedSlices,
    );
    for (const key of sharedImplementationKeys) {
      const { file, byteDigest } = shared[key];
      readChecked(
        file,
        () => reader.readImplementation(file),
        (value, bytes) => {
          const actualDigest = implementationByteDigest(bytes);
          if (actualDigest !== byteDigest)
            finding(file, new Error(`IMPLEMENTATION_ASSET_BYTES: ${file}`));
          checkPublishedSharedImplementation(
            manifest,
            key,
            value,
            actualDigest,
          );
          const expectedBytes = prettyCanonicalJson(expectedShared[key]);
          if (actualDigest !== implementationByteDigest(expectedBytes))
            throw new Error(`IMPLEMENTATION_ASSET_IDENTITY: ${file}`);
        },
      );
    }
    const projectedOpenApi = input.openApiPublication === 'projection';
    const expectedOpenApi = implementationByteDigest(
      prettyCanonicalJson(input.delivery.openapi),
    );
    if (
      projectedOpenApi !==
      (manifest.data.openApiBase === 'model-projection')
    ) {
      finding(
        'manifest.json',
        new Error(
          'IMPLEMENTATION_ASSET_INVENTORY: OpenAPI publication mode differs',
        ),
      );
    }
    if (manifest.data.openApiBase === 'release-root') {
      const { file, byteDigest } = manifest.data.openApi;
      const openApi = reader.readOpenApi(file);
      const location = reader.diagnosticPath?.('openapi', file) ?? file;
      if (openApi === undefined) {
        finding(location, new Error(`IMPLEMENTATION_ASSET_MISSING: ${file}`));
      } else {
        const digest = implementationByteDigest(openApi);
        if (digest !== byteDigest)
          finding(location, new Error(`IMPLEMENTATION_ASSET_BYTES: ${file}`));
        if (digest !== expectedOpenApi)
          finding(
            location,
            new Error(`IMPLEMENTATION_ASSET_IDENTITY: ${file}`),
          );
      }
    } else if (manifest.data.openApi.byteDigest !== expectedOpenApi) {
      finding(
        'manifest.json',
        new Error(
          'IMPLEMENTATION_ASSET_IDENTITY: projected OpenAPI digest differs',
        ),
      );
    }
    for (const [file, expectedDigest] of Object.entries(
      products.implementationDigests,
    )) {
      const actual = reader.readImplementation(file);
      if (actual === undefined)
        finding(file, new Error(`IMPLEMENTATION_ASSET_MISSING: ${file}`));
      else if (implementationByteDigest(actual) !== expectedDigest)
        finding(file, new Error(`IMPLEMENTATION_ASSET_IDENTITY: ${file}`));
    }
    const expectedImplementationFiles = new Set([
      ...Object.keys(products.implementationDigests),
      'manifest.json',
      ...[...expectedSlices.keys()].map((key) => `slices/${key}.json`),
      ...Object.values(shared).map(({ file }) => file),
    ]);
    for (const file of reader.listImplementation?.() ?? [])
      if (!expectedImplementationFiles.has(file))
        finding(file, new Error(`IMPLEMENTATION_ASSET_UNEXPECTED: ${file}`));
    const productFinding = (file: string, error: Error) =>
      finding(reader.diagnosticPath?.('acceptance', file) ?? file, error);
    const byteDigests = Object.assign(
      {},
      ...Object.values(manifest.data.products)
        .filter((p) => p.base === 'acceptance-root')
        .map((x) => x.files),
    );
    for (const [file, expectedDigest] of Object.entries(products.byteDigests)) {
      if (byteDigests[file] !== expectedDigest)
        productFinding(
          file,
          new Error(
            `IMPLEMENTATION_ASSET_INVENTORY: product digest differs for ${file}`,
          ),
        );
      const bytes = reader.readAcceptance(file);
      if (bytes === undefined) {
        productFinding(
          file,
          new Error(`IMPLEMENTATION_ASSET_MISSING: ${file}`),
        );
        continue;
      }
      const digest = implementationByteDigest(bytes);
      if (digest !== byteDigests[file])
        productFinding(file, new Error(`IMPLEMENTATION_ASSET_BYTES: ${file}`));
      if (digest !== expectedDigest)
        productFinding(
          file,
          new Error(`IMPLEMENTATION_ASSET_IDENTITY: ${file}`),
        );
    }
    for (const file of new Set([
      ...Object.keys(byteDigests),
      ...(reader.listAcceptance?.() ?? []),
    ]))
      if (!Object.hasOwn(products.byteDigests, file))
        productFinding(
          file,
          new Error(`IMPLEMENTATION_ASSET_UNEXPECTED: ${file}`),
        );
  }
  const obligationId = verification.data.tasks[0]!.obligations[0]!;
  const observation = findings.length
    ? ('failed' as const)
    : ('passed' as const);
  const reason = findings.length
    ? 'Implementation assets differ from the expected publication'
    : 'Implementation assets match the expected publication';
  return buildValidationReport(verification, {
    validatorId: 'implementation-assets',
    implementationVersion: '1',
    runId,
    startedAt,
    endedAt: new Date().toISOString(),
    completion: 'complete',
    items: [
      {
        taskId,
        obligationId,
        observation,
        code: findings.length
          ? 'IMPLEMENTATION_ASSETS_INVALID'
          : 'IMPLEMENTATION_ASSETS_CURRENT',
        evidenceId: obligationId,
      },
    ],
    findings,
    evidence: [
      {
        taskId,
        obligationId,
        observation,
        evidenceId: obligationId,
        planDigest: verificationPlanDigest(verification),
        runId,
        executedSide: 'candidate',
      },
    ],
    disposition: { allowContinue: !findings.length, reason },
  });
}

export function validateImplementationArtifacts(
  registry: ExtensionRegistry,
  input: ImplementationPublicationInput,
  reader: ImplementationArtifactReader,
): ValidationReport {
  const plan = validateAcceptancePlan(input.plan, input.expectedSource);
  const context = buildImplementationContext({ ...input, plan });
  const candidate = { source: plan.source, inputDigest: context.planDigest };
  const verification = buildVerificationPlan(
    {
      stage: implementationAssetsTaskId,
      candidate,
      baselineRequired: false,
      scope: {
        selectionDigest: digestOf({
          planDigest: context.planDigest,
          sliceKeys: context.slices.map(({ data }) => data.sliceKey),
        }),
      },
      policy: { allowPending: false, strictDrift: true, concurrency: 1 },
    },
    { candidate, authorizedTargets: new Set() },
  );
  const digest = verificationPlanDigest(verification);
  return registry.validateSync(
    implementationAssetsTaskId,
    { input, plan, context, reader, registry },
    {
      input: { kind: 'ImplementationPublication', digest },
      provenance: {
        sourceDigest: plan.source.modelDigest,
        modelId: plan.source.modelId,
        planDigest: digest,
        sourceKind: plan.source.kind,
      },
      verification: {
        plan: verification,
        runId: crypto.randomUUID(),
        obligations: verification.data.tasks[0]!.obligations.map((id) => ({
          id,
          ownerId: implementationAssetsTaskId,
          stateGroup: 'implementation-publication',
          requires: ['publication.integrity'],
        })),
      },
    },
  );
}
