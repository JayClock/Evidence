import {
  acceptanceObligationPrefix,
  acceptancePlanDigest,
  buildImplementationContext,
  buildValidationReport,
  buildVerificationPlan,
  verificationPlanDigest,
  type ValidationReport,
  implementationDetailOccurrences,
  implementationOccurrenceKey,
  readVersionedContract,
  validateAcceptancePlan,
  type AcceptancePlan,
  type ImplementationContext,
  type ImplementationContextInput,
  type ImplementationOccurrence,
  type ImplementationSlice,
  type ImplementationTarget,
  type ExtensionRegistry,
  type ExtensionValidationRun,
  type ExtensionProjection,
  type Projector,
  type Validator,
} from '@evidence/acceptance-compiler';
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
  implementationManifestVersion,
  implementationVerificationDigest,
  validateImplementationManifest,
  validatePublishedImplementationSlice,
  type ImplementationBrunoCard,
  type ImplementationManifest,
  type PublishedImplementationSlice,
} from './implementationManifest.js';
import {
  brunoLedgerIsolation,
  validateBrunoToolBinding,
} from './renderers/bruno/brunoToolBinding.js';
import {
  readProjectionResult,
  type ProjectionResult,
} from './renderers/bruno/projectionResult.js';
import type { BrunoOccurrenceBinding } from './renderers/bruno/brunoToolBindingSchema.js';
import {
  brunoToolBindingSchema,
  packedBrunoStep,
  type PackedBrunoFlow,
  type PackedBrunoRef,
} from './renderers/bruno/packedBrunoBindings.js';
import { brunoInitialRequestRef } from './renderers/bruno/brunoProjection.js';
import { brunoRequestPath } from './renderers/bruno/brunoLayout.js';
import { protocolContract, triageCatalog } from './implementationGuidance.js';

import {
  protocolSchema,
  domainResourcesSchema,
  triageSchema,
} from './implementationSharedSchemas.js';

export interface ImplementationArtifacts {
  manifest: ImplementationManifest;
  files: Readonly<Record<string, string>>;
  brunoFiles: Readonly<Record<string, string>>;
  openApi: string;
}

export interface ImplementationPublicationInput
  extends ImplementationContextInput {
  openApiPublication?: 'release' | 'projection';
}

export interface ImplementationArtifactReader {
  diagnosticPath?(source: 'bruno' | 'openapi', file: string): string;
  readImplementation(file: string): string | Uint8Array | undefined;
  readBruno(file: string): string | Uint8Array | undefined;
  readOpenApi(file: string): string | Uint8Array | undefined;
  readModelSource?(file: string): string | Uint8Array | undefined;
  listImplementation?(): readonly string[];
  /** Lists Bruno collection assets relative to the collection root. */
  listBruno?(): readonly string[];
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
    input: { kind: 'ImplementationContext', versions: ['1'] },
    output: { kind: 'ImplementationContext', version: '2' },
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
    ],
    stateGroups: ['implementation-slice-publication'],
    environments: [],
    requiresAuthorization: true,
  },
  project(input, context): ExtensionProjection<ImplementationContext> {
    context.signal.throwIfAborted();
    return {
      kind: 'ExtensionProjection',
      schemaVersion: 1,
      descriptor: {
        id: 'implementation-slices',
        implementationVersion: '2',
        output: { kind: 'ImplementationContext', version: '2' },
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
      input: { kind: 'ImplementationPublication', versions: ['1'] },
      output: { kind: 'ValidationReport', version: '1' },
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
function brunoLayoutIndex(
  plan: AcceptancePlan,
  flows: readonly PackedBrunoFlow[],
  occurrenceIndex: ImplementationManifest['data']['occurrenceIndex'],
): ImplementationManifest['data']['bruno']['layout'] {
  const occurrenceIds: string[] = [];
  const indexes = new Map<string, number>();
  function intern(occurrenceId: string) {
    let index = indexes.get(occurrenceId);
    if (index === undefined) {
      index = occurrenceIds.length;
      indexes.set(occurrenceId, index);
      occurrenceIds.push(occurrenceId);
    }
    return index;
  }
  const layouts = new Map<string, { folder: string; requests: number[] }>();
  for (const [index, { entry }] of flows.entries()) {
    if (entry.status !== 'available') continue;
    const { id, steps } = plan.data.flows[index]!;
    const requests: number[] = [];
    for (const { occurrenceId, conditionalGet } of steps) {
      if (conditionalGet)
        requests.push(intern(brunoInitialRequestRef(occurrenceId)));
      requests.push(intern(occurrenceId));
    }
    layouts.set(id, { folder: entry.folder, requests });
  }
  return {
    occurrenceIds,
    flows: occurrenceIndex.flows.map(({ id }) => layouts.get(id) ?? null),
  };
}

function brunoPrefixCommand(
  { cwd, environment }: Pick<ImplementationBrunoCard, 'cwd' | 'environment'>,
  entry: Extract<PackedBrunoFlow['entry'], { status: 'available' }>,
  requestCount: number,
) {
  // The folder and filenames have already passed the wire path schemas.
  // Keep the folder once while passing each exact filename to Bruno.
  const targets = entry.requestFiles
    .slice(0, requestCount)
    .map((file) => `"$p/${file}"`)
    .join(' ');
  return `(cd ${cwd} && p=${entry.folder} && npx @usebruno/cli run ${targets} --env ${environment} --bail)`;
}

function projectImplementationBruno(
  registry: ExtensionRegistry,
  plan: AcceptancePlan,
  planDigest: string,
  delivery: ImplementationContextInput['delivery'],
): ProjectionResult {
  return registry.projectSync<ProjectionResult>(
    'bruno',
    { plan, delivery },
    {
      input: {
        kind: 'AcceptancePlan',
        version: String(plan.schemaVersion),
        digest: planDigest,
      },
      provenance: {
        sourceDigest: plan.source.modelDigest,
        modelId: plan.source.modelId,
        planDigest,
        sourceKind: plan.source.kind,
      },
      requiredCapabilities: ['bruno.collection', 'bruno.occurrence-binding'],
      authorization: { allowed: true, scope: 'publication' },
    },
  ).output;
}

function brunoByteDigests(files: ProjectionResult['data']['files']) {
  return Object.fromEntries(
    Object.entries(files).map(([file, bytes]) => [
      file,
      implementationByteDigest(bytes),
    ]),
  );
}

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
const noBrunoEntryReason =
  'No authored Bruno entry is available for this capability.';
const formalAcceptanceInstruction =
  'Run evidence test for formal plan obligations, including capabilities that Bruno cannot exercise.';

function implementationBrunoCard(
  data: ImplementationSlice['data'],
  evidence: BrunoEvidenceIndex,
  metadata: Pick<
    ImplementationBrunoCard,
    'cwd' | 'cwdBase' | 'requestFileBase' | 'environment'
  >,
): ImplementationBrunoCard {
  const { cwd, cwdBase, requestFileBase, environment } = metadata;
  const bindingFor = ({ flowId, occurrenceId }: ImplementationOccurrence) => {
    const binding = evidence.byFlow.get(flowId)?.steps.get(occurrenceId);
    if (!binding)
      throw new Error(
        `PUBLISHED_SLICE_BINDING: ${implementationOccurrenceKey({ flowId, occurrenceId })}`,
      );
    return binding;
  };
  const relatedNegatives = evidence.negatives.get(data.sliceKey) ?? [];
  const entries = data.cases.map((item) => ({
    binding: bindingFor(item),
    detailReads: detailReadBindings(data, item, evidence),
  }));
  const first = entries.find(
    ({ binding: { flow, step } }) =>
      flow.entry.status === 'available' && !step.negativeOf,
  )?.binding;
  const prefixCases = data.derivedPrefixes.map(bindingFor);
  const selected = new Set([...relatedNegatives, ...prefixCases]);
  for (const { binding, detailReads } of entries) {
    selected.add(binding);
    for (const read of detailReads) selected.add(read);
  }
  const refs = new Map<CaseBinding, PackedBrunoRef>();
  const flows: PackedBrunoFlow[] = [];
  const prefixCommands: ImplementationBrunoCard['prefixCommands'] = {};
  for (const [flow, bindings] of Map.groupBy(
    [...selected].sort(
      (a, b) => a.flowOrder - b.flowOrder || a.index - b.index,
    ),
    ({ flow }) => flow,
  )) {
    const { flowId, entry } = flow;
    const steps = bindings.map((binding, index) => {
      refs.set(binding, [flows.length, index]);
      const { step } = binding;
      if (entry.status === 'available') {
        const key = implementationOccurrenceKey({
          flowId,
          occurrenceId: step.occurrenceId,
        });
        prefixCommands[key] = brunoPrefixCommand(
          metadata,
          entry,
          step.requestCount!,
        );
      }
      return step;
    });
    flows.push({
      ...flow,
      steps,
      entry:
        entry.status === 'available'
          ? {
              ...entry,
              requestFiles: entry.requestFiles.slice(
                0,
                steps.at(-1)!.requestCount!,
              ),
            }
          : entry,
    });
  }
  return {
    cwd,
    cwdBase,
    requestFileBase,
    environment,
    flows,
    cases: entries.map(({ binding, detailReads }) => ({
      binding: refs.get(binding)!,
      detailReads: detailReads.map((read) => refs.get(read)!),
    })),
    negatives: relatedNegatives.map((negative) => refs.get(negative)!),
    prefixes: prefixCases.map((prefix) => refs.get(prefix)!),
    prefixCommands,
    formalAcceptance: formalAcceptanceInstruction,
    ...(first
      ? {
          firstEntry: {
            flowId: first.flow.flowId,
            occurrenceId: first.step.occurrenceId,
          },
        }
      : { noEntryReason: noBrunoEntryReason }),
  };
}

export function verificationDigestForImplementation(
  registry: ExtensionRegistry,
  plan: AcceptancePlan,
  delivery: ImplementationContextInput['delivery'],
  context: ImplementationContext,
  slice: ImplementationSlice,
): string {
  const projection = projectImplementationBruno(
    registry,
    plan,
    context.planDigest,
    delivery,
  );
  const { binding, files } = readProjectionResult(projection, plan).data;
  const evidence = indexBrunoEvidence(plan, context, binding.data.flows);
  const card = implementationBrunoCard(slice.data, evidence, binding.data);
  return implementationVerificationDigest({
    card,
    bytes: brunoByteDigests(files),
  });
}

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
        version: '1',
        digest: planDigest,
      },
      provenance,
      requiredCapabilities: ['implementation.slice'],
      authorization,
    },
  ).output;
  const projected =
    tool ??
    projectImplementationBruno(registry, plan, planDigest, input.delivery);
  const { data: bruno } = readProjectionResult(projected, plan);
  const binding = tool
    ? validateBrunoToolBinding(bruno.binding, plan, input.delivery)
    : bruno.binding;
  const { flows: toolFlows, ...brunoMetadata } = binding.data;
  const evidence = indexBrunoEvidence(plan, context, toolFlows);
  const byteDigests = brunoByteDigests(bruno.files);
  const files: Record<string, string> = {};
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
    const card = implementationBrunoCard(data, evidence, brunoMetadata);
    const published = validatePublishedImplementationSlice({
      ...slice,
      bindings: { bruno: card },
    });
    return {
      ...implementationSliceInventory(slice),
      requestDecisions: requestDecisionInventory(data),
      bindingDigest: digestOf(card),
      verificationDigest: implementationVerificationDigest({
        card,
        bytes: byteDigests,
      }),
      ...asset(`slices/${data.sliceKey}.json`, published, true),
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
    schemaVersion: implementationManifestVersion,
    source: plan.source,
    data: {
      sliceVersion: context.sliceVersion,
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
      batches: context.batches,
      shared: {
        protocol: sharedAsset('protocol.json', shared.protocol),
        domainResources: sharedAsset(
          'domain-resources.json',
          shared.domainResources,
        ),
        triage: sharedAsset('triage.json', shared.triage),
        toolBinding: sharedAsset('bruno-tool-binding.json', binding, true),
      },
      bruno: {
        ...brunoMetadata,
        byteDigests,
        layout: brunoLayoutIndex(plan, toolFlows, occurrenceIndex),
      },
    },
  });
  files['manifest.json'] = `${compactCanonicalJson(manifest)}\n`;
  return { manifest, files, brunoFiles: bruno.files, openApi };
}

type ResolvedBrunoCard = Omit<
  ImplementationBrunoCard,
  'cases' | 'prefixes' | 'negatives' | 'flows' | 'prefixCommands'
> & {
  cases: {
    binding: BrunoOccurrenceBinding;
    inPlaceNegatives: BrunoOccurrenceBinding[];
    otherNegatives: BrunoOccurrenceBinding[];
    detailReads: BrunoOccurrenceBinding[];
  }[];
  prefixes: BrunoOccurrenceBinding[];
};

function resolveBrunoCard({
  flows,
  cases,
  negatives,
  prefixes,
  prefixCommands,
  ...metadata
}: ImplementationBrunoCard): ResolvedBrunoCard {
  const resolved = new Map<string, BrunoOccurrenceBinding>();
  function resolve(
    ref: ImplementationBrunoCard['prefixes'][number],
  ): BrunoOccurrenceBinding {
    const { flow, step } = packedBrunoStep(flows, ref);
    const { flowId, tier } = flow;
    const { obligations, unsupported, requestCount, ...details } = step;
    const key = implementationOccurrenceKey({
      flowId,
      occurrenceId: details.occurrenceId,
    });
    const existing = resolved.get(key);
    if (existing) return existing;
    const prefix = acceptanceObligationPrefix(flowId, details.occurrenceId);
    const entry = flow.entry;
    let resolvedEntry: BrunoOccurrenceBinding['entry'];
    if (entry.status === 'available') {
      const prefixFiles: string[] = [];
      for (let index = 0; index < requestCount!; index++)
        prefixFiles.push(`${entry.folder}/${entry.requestFiles[index]}`);
      resolvedEntry = {
        status: entry.status,
        folder: entry.folder,
        configFiles: entry.configFiles,
        prefixFiles,
        file: prefixFiles.at(-1)!,
        command: prefixCommands[key]!,
      };
    } else {
      resolvedEntry = entry;
    }
    const binding: BrunoOccurrenceBinding = {
      ...details,
      flowId,
      tier,
      obligationIds: obligations.map((suffix) => prefix + suffix),
      unsupportedObligationIds: unsupported.map((suffix) => prefix + suffix),
      entry: resolvedEntry,
    };
    resolved.set(key, binding);
    return binding;
  }
  const allNegatives = negatives.map(resolve);
  const negativesBySource = Map.groupBy(allNegatives, ({ negativeOf }) =>
    implementationOccurrenceKey(negativeOf!),
  );
  return {
    ...metadata,
    cases: cases.map(({ binding: ref, detailReads }) => {
      const binding = resolve(ref);
      const key = implementationOccurrenceKey(binding);
      const inPlaceNegatives = negativesBySource.get(key) ?? [];
      return {
        binding,
        inPlaceNegatives,
        otherNegatives: binding.negativeOf
          ? []
          : inPlaceNegatives.length
            ? allNegatives.filter(
                ({ negativeOf }) =>
                  negativeOf!.flowId !== binding.flowId ||
                  negativeOf!.occurrenceId !== binding.occurrenceId,
              )
            : allNegatives,
        detailReads: detailReads.map(resolve),
      };
    }),
    prefixes: prefixes.map(resolve),
  };
}

export type ResolvedImplementationSlice = Omit<
  PublishedImplementationSlice,
  'bindings'
> & {
  bindings: { bruno: ResolvedBrunoCard };
};

function validateBrunoCardAgainstManifest(
  card: ImplementationBrunoCard,
  { bruno: { layout }, occurrenceIndex }: ImplementationManifest['data'],
  sliceIndex: number,
) {
  const { flows, occurrenceIds, negativeSources } = occurrenceIndex;
  const cardFlows = new Map(card.flows.map((flow) => [flow.flowId, flow]));
  const listedNegatives = new Set(
    card.negatives.map((ref) => packedBrunoStep(card.flows, ref).flow.flowId),
  );
  for (const [index, { id: flowId, steps: indexedSteps }] of flows.entries()) {
    const flow = cardFlows.get(flowId);
    const negative = negativeSources[index];
    let failure: string | undefined;
    let source: ImplementationOccurrence | undefined;
    if (negative) {
      const [failureStep, sourceFlow, sourceStep] = negative;
      const authored = flows[sourceFlow]!;
      const [sourceRef, owner] = authored.steps[sourceStep]!;
      failure = occurrenceIds[indexedSteps[failureStep]![0]]!;
      if (flow)
        source = {
          flowId: authored.id,
          occurrenceId: occurrenceIds[sourceRef]!,
        };
      if (owner === sliceIndex && !listedNegatives.delete(flowId))
        throw new Error(
          `PUBLISHED_SLICE_NEGATIVE: ${implementationOccurrenceKey({ flowId, occurrenceId: failure })}`,
        );
    }
    if (!flow) continue;
    cardFlows.delete(flowId);
    const { entry, steps } = flow;
    const expected = layout.flows[index];
    if (entry.status === 'available') {
      if (!expected || expected.folder !== entry.folder)
        throw new Error(`PUBLISHED_SLICE_LAYOUT: ${flowId}`);
      for (const [index, file] of entry.requestFiles.entries()) {
        const occurrenceId = layout.occurrenceIds[expected.requests[index]!];
        if (
          !occurrenceId ||
          brunoRequestPath(expected.folder, index, occurrenceId) !==
            `${entry.folder}/${file}`
        )
          throw new Error(`PUBLISHED_SLICE_LAYOUT: ${flowId}/${file}`);
      }
    } else if (expected) {
      throw new Error(`PUBLISHED_SLICE_LAYOUT: ${flowId}`);
    }
    for (const { occurrenceId, requestCount, negativeOf } of steps) {
      const key = implementationOccurrenceKey({ flowId, occurrenceId });
      const expectedSource = occurrenceId === failure ? source : undefined;
      if (
        negativeOf?.flowId !== expectedSource?.flowId ||
        negativeOf?.occurrenceId !== expectedSource?.occurrenceId
      )
        throw new Error(`SLICE_NEGATIVE_SOURCE: ${key}`);
      if (entry.status !== 'available') continue;
      if (
        layout.occurrenceIds[expected!.requests[requestCount! - 1]!] !==
        occurrenceId
      )
        throw new Error(`PUBLISHED_SLICE_LAYOUT: ${key}`);
      if (
        card.prefixCommands[key] !==
        brunoPrefixCommand(card, entry, requestCount!)
      )
        throw new Error(`PUBLISHED_SLICE_COMMAND: ${key}`);
    }
  }
  if (cardFlows.size)
    throw new Error(`PUBLISHED_SLICE_LAYOUT: ${cardFlows.keys().next().value}`);
  if (listedNegatives.size)
    throw new Error(
      `PUBLISHED_SLICE_NEGATIVE: ${listedNegatives.values().next().value}`,
    );
}

/** Offline reader. Resolving a card needs only the manifest and that card. */
export function readPublishedImplementation(
  reader: Pick<ImplementationArtifactReader, 'readImplementation'>,
  target: ImplementationTarget,
): ResolvedImplementationSlice {
  const manifest = validateImplementationManifest(
    jsonFrom(reader.readImplementation('manifest.json'), 'manifest.json'),
  );
  const index = implementationManifestTarget(manifest, target);
  const card = readCheckedImplementationCard(reader, manifest, index);
  return {
    ...card,
    bindings: { bruno: resolveBrunoCard(card.bindings.bruno) },
  };
}

const sharedImplementationSchemas = {
  protocol: protocolSchema,
  domainResources: domainResourcesSchema,
  triage: triageSchema,
  toolBinding: brunoToolBindingSchema,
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
  const asset = readVersionedContract<{ source: unknown; data: object }>(
    sharedImplementationSchemas[key],
    value,
    invalid,
  );
  if (
    !equalJsonData(
      asset.source,
      key === 'toolBinding'
        ? manifest.source
        : {
            kind: 'publication',
            modelId,
            modelDigest,
            policyDigest,
            planDigest,
          },
    ) ||
    ('planDigest' in asset.data && asset.data.planDigest !== planDigest) ||
    digestOf(asset.data) !== contentDigest ||
    actualDigest !== byteDigest ||
    actualDigest !==
      (key === 'toolBinding'
        ? digestOf(asset)
        : implementationByteDigest(prettyCanonicalJson(asset)))
  )
    throw new Error(invalid);
}

/** Check surviving assets against their own publication before replacing a tree. */
export function checkPublishedImplementationAssets(
  reader: Pick<ImplementationArtifactReader, 'readImplementation'>,
  manifest: ImplementationManifest,
  missingFiles: ReadonlySet<string>,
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
    if (!missingFiles.has(file))
      readCheckedImplementationCard(reader, manifest, index);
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
  const card = validatePublishedImplementationSlice(
    jsonFrom(bytes, entry.file),
    commandsByEntity,
  );
  if (implementationByteDigest(bytes!) !== entry.byteDigest)
    throw new Error(`IMPLEMENTATION_ASSET_BYTES: ${entry.file}`);
  const { data, source, bindings } = card;
  if (digestOf(bindings.bruno) !== entry.bindingDigest)
    throw new Error(`IMPLEMENTATION_ASSET_INVENTORY: ${entry.file}`);
  if (
    card.schemaVersion !== manifest.data.sliceVersion ||
    source.modelId !== manifest.source.modelId ||
    !matchesSliceInventory(entry, card) ||
    !matchesIndexedImplementationOccurrences(occurrenceIndex, index, data) ||
    implementationVerificationDigest({
      card: bindings.bruno,
      bytes: manifest.data.bruno.byteDigests,
    }) !== entry.verificationDigest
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
  validateBrunoCardAgainstManifest(bindings.bruno, manifest.data, index);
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
    protocol: readVersionedContract(
      protocolSchema,
      {
        kind: 'ImplementationProtocol',
        schemaVersion: 1,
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
    domainResources: readVersionedContract(
      domainResourcesSchema,
      {
        kind: 'ImplementationDomainResources',
        schemaVersion: 2,
        source,
        data: {
          seeds: context.domainResources.seeds,
          reset: brunoLedgerIsolation,
          bindingIndex: 'bruno-tool-binding.json',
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
    triage: readVersionedContract(
      triageSchema,
      {
        kind: 'ImplementationTriage',
        schemaVersion: 1,
        source,
        data: {
          cases: triageCatalog.cases.map((item) => ({
            ...item,
            retest:
              'Resolve the obligation ID in the manifest and use its occurrence on the card. Select the matching Bruno prefix or formal acceptance.',
          })),
          lookup: 'manifest.json',
        },
      },
      'IMPLEMENTATION_TRIAGE_SHAPE',
    ),
  };
}

type CaseBinding = {
  flow: PackedBrunoFlow;
  flowOrder: number;
  step: PackedBrunoFlow['steps'][number];
  index: number;
};

type BrunoEvidenceIndex = {
  byFlow: Map<
    string,
    {
      flow: PackedBrunoFlow;
      order: number;
      steps: Map<string, CaseBinding>;
      planSteps: AcceptancePlan['data']['flows'][number]['steps'];
    }
  >;
  caseOwners: Map<string, string>;
  negatives: Map<string, CaseBinding[]>;
};

function indexBrunoEvidence(
  plan: AcceptancePlan,
  context: ImplementationContext,
  flows: readonly PackedBrunoFlow[],
): BrunoEvidenceIndex {
  const caseOwners = new Map<string, string>();
  for (const { data } of context.slices)
    for (const item of data.cases)
      caseOwners.set(implementationOccurrenceKey(item), data.sliceKey);

  const negatives: BrunoEvidenceIndex['negatives'] = new Map();
  const byFlow: BrunoEvidenceIndex['byFlow'] = new Map();
  for (const [order, flow] of flows.entries()) {
    const steps = new Map(
      flow.steps.map((step, index) => [
        step.occurrenceId,
        { flow, flowOrder: order, step, index },
      ]),
    );
    byFlow.set(flow.flowId, {
      flow,
      order,
      steps,
      planSteps: plan.data.flows[order]!.steps,
    });
    for (const { negativeOf, occurrenceId } of flow.steps) {
      if (!negativeOf) continue;
      const sliceKey = caseOwners.get(implementationOccurrenceKey(negativeOf));
      if (sliceKey === undefined) continue;
      const bindings = negatives.get(sliceKey) ?? [];
      bindings.push(steps.get(occurrenceId)!);
      negatives.set(sliceKey, bindings);
    }
  }
  return { byFlow, caseOwners, negatives };
}

function detailReadBindings(
  data: ImplementationSlice['data'],
  { flowId, occurrenceId, step }: ImplementationSlice['data']['cases'][number],
  { byFlow, caseOwners }: BrunoEvidenceIndex,
) {
  const { planSteps, steps } = byFlow.get(flowId)!;
  const operation = data.operations.find(
    ({ routeId }) => routeId === step.route.id,
  );
  const reads: CaseBinding[] = [];
  for (const readId of implementationDetailOccurrences(
    planSteps,
    steps.get(occurrenceId)!.index,
    operation,
  )) {
    if (
      caseOwners.has(
        implementationOccurrenceKey({ flowId, occurrenceId: readId }),
      )
    )
      reads.push(steps.get(readId)!);
  }
  return reads;
}

/** Check each published binding against source occurrences and the registered Bruno mapping. */
function checkBrunoCardEvidence(
  card: ImplementationBrunoCard,
  { data }: ImplementationSlice,
  metadata: Omit<ProjectionResult['data']['binding']['data'], 'flows'>,
  evidence: BrunoEvidenceIndex,
) {
  const { byFlow, negatives } = evidence;
  const { cwd, cwdBase, requestFileBase, environment } = metadata;
  const invalid = (reason: string) =>
    new Error(`IMPLEMENTATION_ASSET_IDENTITY: ${reason}`);
  if (
    card.cwd !== cwd ||
    card.cwdBase !== cwdBase ||
    card.requestFileBase !== requestFileBase ||
    card.environment !== environment ||
    card.formalAcceptance !== formalAcceptanceInstruction ||
    card.noEntryReason !== (card.firstEntry ? undefined : noBrunoEntryReason)
  )
    throw invalid('Bruno card metadata differs');

  let previousFlow = -1;
  for (const { flowId, tier, entry, steps } of card.flows) {
    const canonical = byFlow.get(flowId);
    if (
      !canonical ||
      tier !== canonical.flow.tier ||
      canonical.order <= previousFlow
    )
      throw invalid(`unexpected Bruno flow ${flowId}`);
    previousFlow = canonical.order;
    const expected = canonical.flow.entry;
    if (entry.status === 'available' && expected.status === 'available') {
      if (
        entry.folder !== expected.folder ||
        !equalJsonData(entry.configFiles, expected.configFiles) ||
        entry.requestFiles.some(
          (file, index) => file !== expected.requestFiles[index],
        )
      )
        throw invalid(`Bruno files differ for ${flowId}`);
    } else if (!equalJsonData(entry, expected)) {
      throw invalid(`Bruno entry differs for ${flowId}`);
    }
    let previousStep = -1;
    for (const step of steps) {
      const key = implementationOccurrenceKey({
        flowId,
        occurrenceId: step.occurrenceId,
      });
      const bound = canonical.steps.get(step.occurrenceId);
      if (
        !bound ||
        bound.index <= previousStep ||
        !equalJsonData(step, bound.step)
      )
        throw invalid(`Bruno occurrence differs for ${key}`);
      previousStep = bound.index;
      if (
        entry.status === 'available' &&
        card.prefixCommands[key] !==
          brunoPrefixCommand(metadata, entry, bound.step.requestCount!)
      )
        throw invalid(`Bruno command differs for ${key}`);
    }
  }

  const keyOfBinding = ({ flow, step }: Pick<CaseBinding, 'flow' | 'step'>) =>
    implementationOccurrenceKey({
      flowId: flow.flowId,
      occurrenceId: step.occurrenceId,
    });
  const keyOf = (ref: PackedBrunoRef) =>
    keyOfBinding(packedBrunoStep(card.flows, ref));
  if (
    !equalJsonData(
      card.negatives.map(keyOf),
      (negatives.get(data.sliceKey) ?? []).map(keyOfBinding),
    )
  )
    throw invalid('Bruno negative inventory differs');

  for (const [index, item] of data.cases.entries()) {
    const { detailReads } = card.cases[index]!;
    const expected = detailReadBindings(data, item, evidence).map(keyOfBinding);
    if (!equalJsonData(detailReads.map(keyOf), expected))
      throw invalid(
        `Bruno detail reads differ for ${implementationOccurrenceKey(item)}`,
      );
  }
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
      readVersionedContract(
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
      batches: context.batches,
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
    for (const entry of inventory.data.slices) {
      const expected = expectedSlices.get(entry.sliceKey);
      if (
        expected &&
        (!matchesSliceInventory(entry, expected) ||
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
    const { binding, files } = projectImplementationBruno(
      registry,
      plan,
      context.planDigest,
      input.delivery,
    ).data;
    const { flows, ...metadata } = binding.data;
    const expectedBrunoDigests = brunoByteDigests(files);
    const { layout, byteDigests, ...publishedMetadata } = manifest.data.bruno;
    if (!equalJsonData(publishedMetadata, metadata))
      finding(
        'manifest.json',
        new Error('IMPLEMENTATION_ASSET_INVENTORY: Bruno metadata differs'),
      );
    if (!equalJsonData(layout, brunoLayoutIndex(plan, flows, occurrenceIndex)))
      finding(
        'manifest.json',
        new Error('IMPLEMENTATION_ASSET_INVENTORY: Bruno layout differs'),
      );
    const evidence = indexBrunoEvidence(plan, context, flows);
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
          const { data, source, bindings } =
            validatePublishedImplementationSlice(value);
          for (const rule of data.rules)
            checkModelSource(file, rule.source, rule.id);
          if (
            !equalJsonData(data, expected.data) ||
            !equalJsonData(source, expected.source)
          )
            throw new Error(`IMPLEMENTATION_ASSET_IDENTITY: ${file}`);
          const card = bindings.bruno;
          checkBrunoCardEvidence(card, expected, metadata, evidence);
          if (digestOf(card) !== entry.bindingDigest)
            finding(
              file,
              new Error(
                `IMPLEMENTATION_ASSET_IDENTITY: ${file}: binding digest differs`,
              ),
            );
          if (
            implementationVerificationDigest({
              card,
              bytes: expectedBrunoDigests,
            }) !== entry.verificationDigest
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
          const expectedBytes =
            key === 'toolBinding'
              ? `${compactCanonicalJson(binding)}\n`
              : prettyCanonicalJson(expectedShared[key]);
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
    const expectedImplementationFiles = new Set([
      'manifest.json',
      ...[...expectedSlices.keys()].map((key) => `slices/${key}.json`),
      ...Object.values(shared).map(({ file }) => file),
    ]);
    for (const file of reader.listImplementation?.() ?? [])
      if (!expectedImplementationFiles.has(file))
        finding(file, new Error(`IMPLEMENTATION_ASSET_UNEXPECTED: ${file}`));
    const brunoFinding = (file: string, error: Error) =>
      finding(reader.diagnosticPath?.('bruno', file) ?? file, error);
    for (const [file, expectedDigest] of Object.entries(expectedBrunoDigests)) {
      if (byteDigests[file] !== expectedDigest)
        brunoFinding(
          file,
          new Error(
            `IMPLEMENTATION_ASSET_INVENTORY: Bruno digest differs for ${file}`,
          ),
        );
      const bytes = reader.readBruno(file);
      if (bytes === undefined) {
        brunoFinding(file, new Error(`IMPLEMENTATION_ASSET_MISSING: ${file}`));
        continue;
      }
      const actualDigest = implementationByteDigest(bytes);
      if (actualDigest !== byteDigests[file])
        brunoFinding(file, new Error(`IMPLEMENTATION_ASSET_BYTES: ${file}`));
      if (actualDigest !== expectedDigest)
        brunoFinding(file, new Error(`IMPLEMENTATION_ASSET_IDENTITY: ${file}`));
    }
    for (const file of new Set([
      ...Object.keys(byteDigests),
      ...(reader.listBruno?.() ?? []),
    ]))
      if (!Object.hasOwn(expectedBrunoDigests, file))
        brunoFinding(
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
      input: { kind: 'ImplementationPublication', version: '1', digest },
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
