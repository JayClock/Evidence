import {
  acceptanceObligationPrefix,
  buildImplementationContext,
  buildValidationReport,
  buildVerificationPlan,
  verificationPlanDigest,
  type ValidationReport,
  implementationOccurrenceKey,
  readVersionedContract,
  validateAcceptancePlan,
  type AcceptancePlan,
  type ImplementationContextInput,
  type ImplementationOccurrence,
  type ImplementationSlice,
  type ImplementationTarget,
} from '@evidence/acceptance-compiler';
import {
  compactCanonicalJson,
  digestBytes,
  equalJsonData,
  prettyCanonicalJson,
} from '@evidence/schema';
import { digestOf } from '@evidence/model-core';
import {
  indexImplementationOccurrences,
  matchesIndexedImplementationOccurrences,
} from './implementationOccurrenceIndex.js';
import {
  implementationManifestTarget,
  implementationVerificationDigest,
  validateImplementationManifest,
  validatePublishedImplementationSlice,
  type ImplementationBrunoCard,
  type ImplementationManifest,
  type PublishedImplementationSlice,
} from './implementationManifest.js';
import {
  projectBrunoImplementation,
  validateBrunoToolBinding,
} from './renderers/bruno/brunoToolBinding.js';
import {
  readProjectionResult,
  type ProjectionResult,
} from './renderers/bruno/projectionResult.js';
import type { BrunoOccurrenceBinding } from './renderers/bruno/brunoToolBindingSchema.js';
import {
  packedBrunoStep,
  type PackedBrunoFlow,
  type PackedBrunoRef,
} from './renderers/bruno/packedBrunoBindings.js';
import { brunoInitialRequestRef } from './renderers/bruno/brunoProjection.js';
import { brunoRequestPath } from './renderers/bruno/brunoRenderer.js';
import {
  protocolContract,
  triageCatalog,
} from './renderers/bruno/contractIndexProtocol.js';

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

export interface ImplementationArtifactReader {
  readImplementation(file: string): string | Uint8Array | undefined;
  readBruno(file: string): string | Uint8Array | undefined;
  readOpenApi(file: string): string | Uint8Array | undefined;
  listImplementation?(): readonly string[];
}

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

/** Assemble in-memory artifacts for an explicit consumer. The default publisher keeps its existing layout. */
export function projectImplementationArtifacts(
  input: ImplementationContextInput,
  tool?: ProjectionResult,
): ImplementationArtifacts {
  const plan = validateAcceptancePlan(input.plan, input.expectedSource);
  const context = buildImplementationContext({ ...input, plan });
  const { data: bruno } = tool
    ? readProjectionResult(tool, plan)
    : projectBrunoImplementation(plan, input.delivery);
  const binding = tool
    ? validateBrunoToolBinding(bruno.binding, plan, input.delivery)
    : bruno.binding;
  const { flows: toolFlows, ...brunoMetadata } = binding.data;
  type CaseBinding = {
    flow: PackedBrunoFlow;
    step: PackedBrunoFlow['steps'][number];
    stepIndex: number;
    order: number;
  };
  const caseBindings = new Map<string, CaseBinding>();
  const negativeBindings: CaseBinding[] = [];
  for (const flow of toolFlows)
    for (const [stepIndex, step] of flow.steps.entries()) {
      const key = implementationOccurrenceKey({
        flowId: flow.flowId,
        occurrenceId: step.occurrenceId,
      });
      const item = { flow, step, stepIndex, order: caseBindings.size };
      caseBindings.set(key, item);
      if (step.negativeOf) negativeBindings.push(item);
    }
  const byteDigests = Object.fromEntries(
    Object.entries(bruno.files).map(([file, bytes]) => [
      file,
      implementationByteDigest(bytes),
    ]),
  );
  const { cwd, cwdBase, requestFileBase, environment } = brunoMetadata;
  const files: Record<string, string> = {};
  const openApi = prettyCanonicalJson(input.delivery.openapi);
  const asset = (file: string, value: unknown, compact = false) => {
    const bytes = compact
      ? `${compactCanonicalJson(value)}\n`
      : prettyCanonicalJson(value);
    files[file] = bytes;
    return { file, byteDigest: implementationByteDigest(bytes) };
  };
  const caseByOccurrence = new Map<
    string,
    ImplementationSlice['data']['cases'][number]
  >();
  const cards = new Map(
    context.slices.map((slice) => [slice.data.sliceKey, slice]),
  );
  for (const { data } of context.slices)
    for (const item of data.cases) {
      const key = implementationOccurrenceKey(item);
      caseByOccurrence.set(key, item);
    }
  const bindingFor = (instance: ImplementationOccurrence) => {
    const key = implementationOccurrenceKey(instance);
    const binding = caseBindings.get(key);
    if (!binding) throw new Error(`PUBLISHED_SLICE_BINDING: ${key}`);
    return binding;
  };
  const slices = context.slices.map((slice) => {
    const { data, source } = slice;
    const targets = new Set(data.operations.map(({ routeId }) => routeId));
    const relatedNegatives = negativeBindings.filter(
      ({ step: { negativeOf } }) =>
        targets.has(
          caseByOccurrence.get(implementationOccurrenceKey(negativeOf!))?.step
            .route.id ?? '',
        ),
    );
    const entries = data.cases.map((item) => {
      const binding = bindingFor(item);
      const { flow, stepIndex } = binding;
      const detail = data.operations.find(
        ({ routeId }) => routeId === item.step.route.id,
      )?.canonicalReadRouteId;
      const itemParameters = item.step.parameters;
      const itemCaptures = new Set(Object.keys(item.step.captures));
      const detailParameterNames = Object.entries(
        data.operations.find(({ routeId }) => routeId === item.step.route.id)
          ?.contract.parameterEntityRefs ?? {},
      )
        .filter(([, entityRef]) => entityRef === item.step.route.entityRef)
        .map(([parameter]) => parameter);
      return {
        binding,
        detailReads: detail
          ? flow.steps
              .slice(stepIndex + 1)
              .flatMap(({ routeId, occurrenceId }) => {
                if (routeId !== detail) return [];
                const occurrence = { flowId: flow.flowId, occurrenceId };
                const detailCase = caseByOccurrence.get(
                  implementationOccurrenceKey(occurrence),
                );
                return detailCase &&
                  detailParameterNames.every((parameter) => {
                    const value = detailCase.step.parameters[parameter];
                    return (
                      itemCaptures.has(value ?? '') ||
                      value === itemParameters[parameter]
                    );
                  })
                  ? [bindingFor(occurrence)]
                  : [];
              })
          : [],
      };
    });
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
      [...selected].sort((a, b) => a.order - b.order),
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
            brunoMetadata,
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
    const card: ImplementationBrunoCard = {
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
      formalAcceptance:
        'Run evidence test for formal plan obligations, including capabilities that Bruno cannot exercise.',
      ...(first
        ? {
            firstEntry: {
              flowId: first.flow.flowId,
              occurrenceId: first.step.occurrenceId,
            },
          }
        : {
            noEntryReason:
              'No authored Bruno entry is available for this capability.',
          }),
    };
    const published = validatePublishedImplementationSlice({
      ...slice,
      bindings: { bruno: card },
    });
    return {
      sliceKey: data.sliceKey,
      contextRef: data.identity.contextRef,
      semanticDigest: source.contentDigest,
      bindingDigest: digestOf(card),
      verificationDigest: implementationVerificationDigest({
        card,
        bytes: byteDigests,
      }),
      dependsOn: data.dependsOn,
      coverage: data.coverage.status,
      ...asset(`slices/${data.sliceKey}.json`, published, true),
      operations: data.operations.map(
        ({ routeId, operationId, method, path, pointer, status }) => ({
          routeId,
          operationId,
          method,
          path,
          pointer,
          status,
        }),
      ),
    };
  });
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
  const { backend } = protocol;
  const protocolFile = asset(
    'protocol.json',
    readVersionedContract(
      protocolSchema,
      {
        kind: 'ImplementationProtocol',
        schemaVersion: 1,
        source,
        data: {
          ...protocol,
          backend: {
            ...backend,
            contextBoundaries:
              'Business flows only read domain resources. Domain stories use selected aggregate writes with the latest strong ETag in If-Match after root creation. Signing does not write back to the channel. See the manifest for Context ownership.',
          },
        },
      },
      'IMPLEMENTATION_PROTOCOL_SHAPE',
    ),
  );
  const domainResources = asset(
    'domain-resources.json',
    readVersionedContract(
      domainResourcesSchema,
      {
        kind: 'ImplementationDomainResources',
        schemaVersion: 1,
        source,
        data: {
          seeds: context.domainResources.seeds,
          reset: brunoMetadata.isolation,
          bindingIndex: 'bruno-tool-binding.json',
          reads: context.domainResources.reads.map((read) => {
            const { data } = cards.get(read.sliceKey)!;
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
  );
  const triage = asset(
    'triage.json',
    readVersionedContract(
      triageSchema,
      {
        kind: 'ImplementationTriage',
        schemaVersion: 1,
        source,
        data: {
          cases: triageCatalog.cases.map((item) => ({
            ...item,
            fix:
              {
                'pre-request-missing-target':
                  'Check the source operation’s navigation and response identity, then run the full ordered prefix from the card.',
                'auth-after-validation':
                  'Follow the protocol’s pipeline order. Authorize the caller role before schema validation.',
                'forbidden-field-accepted':
                  'Reject the operation’s forbiddenFields with HTTP 422, code input.forbiddenField and a JSON Pointer in errors[0].pointer.',
                'zero-requests-executed':
                  'Run the gate command from the manifest or an available prefix from the affected slice, from the project root.',
              }[item.id as string] ?? item.fix,
            retest:
              'Resolve the obligation ID in the manifest and use its occurrence on the card. Select the matching Bruno prefix or formal acceptance.',
          })),
          lookup: 'manifest.json',
        },
      },
      'IMPLEMENTATION_TRIAGE_SHAPE',
    ),
  );
  const occurrenceIndex = indexImplementationOccurrences(context.slices);
  const manifest = validateImplementationManifest({
    kind: 'ImplementationManifest',
    schemaVersion: 1,
    source: plan.source,
    data: {
      planDigest: context.planDigest,
      fileBase: 'implementation-root',
      modelSourceBase: 'model-root',
      openApiBase: 'release-root',
      openApi: {
        file: 'openapi.json',
        byteDigest: implementationByteDigest(openApi),
      },
      ...(!slices.length && {
        emptyReason: 'No domain implementation routes in this snapshot.',
      }),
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
          sliceKeys: [
            ...(fieldSlices.get(JSON.stringify([value.id, id])) ?? []),
          ],
        })),
      })),
      rules: context.rules.map((value) => ({
        ...value,
        sliceKeys: [...(ruleSlices.get(value.id) ?? [])],
      })),
      excludedOperations: context.excludedOperations,
      slices,
      occurrenceIndex,
      batches: context.batches,
      shared: {
        protocol: protocolFile,
        domainResources,
        triage,
        toolBinding: asset('bruno-tool-binding.json', binding, true),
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

function validateBrunoCardLayout(
  card: ImplementationBrunoCard,
  { bruno: { layout }, occurrenceIndex }: ImplementationManifest['data'],
) {
  const layouts = new Map(
    occurrenceIndex.flows.map(({ id }, index) => [id, layout.flows[index]]),
  );
  for (const { flowId, entry, steps } of card.flows) {
    const expected = layouts.get(flowId);
    if (entry.status !== 'available') {
      if (expected) throw new Error(`PUBLISHED_SLICE_LAYOUT: ${flowId}`);
      continue;
    }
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
    for (const { occurrenceId, requestCount } of steps) {
      const key = implementationOccurrenceKey({ flowId, occurrenceId });
      if (
        layout.occurrenceIds[expected.requests[requestCount! - 1]!] !==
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
  const entry = manifest.data.slices[index]!;
  const bytes = reader.readImplementation(entry.file);
  const card = validatePublishedImplementationSlice(
    jsonFrom(bytes, entry.file),
  );
  if (implementationByteDigest(bytes!) !== entry.byteDigest)
    throw new Error(`IMPLEMENTATION_ASSET_BYTES: ${entry.file}`);
  const { data, source, bindings } = card;
  if (digestOf(bindings.bruno) !== entry.bindingDigest)
    throw new Error(`IMPLEMENTATION_ASSET_INVENTORY: ${entry.file}`);
  validateBrunoCardLayout(bindings.bruno, manifest.data);
  const operations = data.operations.map(
    ({ operationId, routeId, method, path, pointer, status }) => ({
      operationId,
      routeId,
      method,
      path,
      pointer,
      status,
    }),
  );
  if (
    data.sliceKey !== entry.sliceKey ||
    source.modelId !== manifest.source.modelId ||
    source.contentDigest !== entry.semanticDigest ||
    data.identity.contextRef !== entry.contextRef ||
    data.coverage.status !== entry.coverage ||
    !equalJsonData(entry.dependsOn, data.dependsOn) ||
    !equalJsonData(entry.operations, operations) ||
    !matchesIndexedImplementationOccurrences(
      manifest.data.occurrenceIndex,
      index,
      data,
    ) ||
    implementationVerificationDigest({
      card: bindings.bruno,
      bytes: manifest.data.bruno.byteDigests,
    }) !== entry.verificationDigest
  )
    throw new Error(`IMPLEMENTATION_ASSET_IDENTITY: ${entry.file}`);
  return { ...card, bindings: { bruno: resolveBrunoCard(bindings.bruno) } };
}

/** Rebuild the expected inventory from the selected source. Never trust the published inventory to enumerate required assets. */
export function verifyImplementationArtifacts(
  input: ImplementationContextInput,
  reader: ImplementationArtifactReader,
): ValidationReport {
  const startedAt = new Date().toISOString();
  const expected = projectImplementationArtifacts(input);
  const taskId = 'implementation-assets';
  const findings: ValidationReport['data']['findings'] = [];
  const candidate = {
    source: expected.manifest.source,
    inputDigest: expected.manifest.data.planDigest,
  };
  const verification = buildVerificationPlan(
    {
      stage: 'implementation-assets',
      candidate,
      baselineRequired: false,
      scope: { selectionDigest: digestOf(expected.manifest) },
      policy: { allowPending: false, strictDrift: true, concurrency: 1 },
    },
    { candidate, authorizedTargets: new Set() },
  );
  function check(
    file: string,
    expectedBytes: string,
    read: () => string | Uint8Array | undefined,
    validate?: (value: unknown) => unknown,
  ) {
    try {
      const bytes = read();
      if (bytes === undefined)
        throw new Error(`IMPLEMENTATION_ASSET_MISSING: ${file}`);
      if (
        implementationByteDigest(bytes) ===
        implementationByteDigest(expectedBytes)
      )
        return;
      if (validate) {
        const value = validate(jsonFrom(bytes, file));
        if (
          compactCanonicalJson(value) !==
          compactCanonicalJson(JSON.parse(expectedBytes))
        )
          throw new Error(`IMPLEMENTATION_ASSET_IDENTITY: ${file}`);
      }
      throw new Error(`IMPLEMENTATION_ASSET_BYTES: ${file}`);
    } catch (error) {
      const message = String(error instanceof Error ? error.message : error);
      findings.push({
        code: message.split(':')[0]!,
        file,
        taskId,
        reason: message,
      });
    }
  }
  for (const [file, bytes] of Object.entries(expected.files)) {
    const validator =
      file === 'manifest.json'
        ? validateImplementationManifest
        : file === 'bruno-tool-binding.json'
          ? (value: unknown) =>
              validateBrunoToolBinding(
                value,
                validateAcceptancePlan(input.plan, input.expectedSource),
                input.delivery,
              )
          : file === 'protocol.json'
            ? (value: unknown) =>
                readVersionedContract(
                  protocolSchema,
                  value,
                  'IMPLEMENTATION_PROTOCOL_SHAPE',
                )
            : file === 'domain-resources.json'
              ? (value: unknown) =>
                  readVersionedContract(
                    domainResourcesSchema,
                    value,
                    'IMPLEMENTATION_DOMAIN_RESOURCES_SHAPE',
                  )
              : file === 'triage.json'
                ? (value: unknown) =>
                    readVersionedContract(
                      triageSchema,
                      value,
                      'IMPLEMENTATION_TRIAGE_SHAPE',
                    )
                : validatePublishedImplementationSlice;
    check(file, bytes, () => reader.readImplementation(file), validator);
  }
  for (const file of reader.listImplementation?.() ?? []) {
    if (Object.hasOwn(expected.files, file)) continue;
    findings.push({
      code: 'IMPLEMENTATION_ASSET_UNEXPECTED',
      file,
      taskId,
      reason: `Unexpected implementation asset ${file}`,
    });
  }
  for (const [file, bytes] of Object.entries(expected.brunoFiles))
    check(file, bytes, () => reader.readBruno(file));
  check('openapi.json', expected.openApi, () =>
    reader.readOpenApi('openapi.json'),
  );
  const obligationId = 'implementation-assets-current';
  const runId = crypto.randomUUID();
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
