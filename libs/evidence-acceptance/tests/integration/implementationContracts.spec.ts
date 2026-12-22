import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { beforeAll, expect, it, onTestFinished, vi } from 'vitest';
import {
  acceptanceObligationId,
  acceptancePlanDigest,
  buildAcceptancePlan,
  buildImplementationContext,
  implementationBatches,
  implementationDetailOccurrences,
  implementationOccurrenceKey,
  implementationPrefixObligations,
  implementationSemanticDigest,
  implementationSliceKey,
  implementationSliceSchema,
  implementationSourceLocationSchema,
  indexImplementationDetails,
  projectAcceptanceTests,
  projectCompiledExample,
  readImplementationContext,
  readValidationReport,
  verificationPlanDigest,
  validateAcceptancePlan,
  validateImplementationSlice,
  type AcceptancePlan,
  type ImplementationContext,
  type ImplementationContextInput,
  type ValidationReport,
} from '@evidence/acceptance-compiler';
import { buildDeliveryWithExamples, createHttpDispatcher } from '@evidence/api';
import {
  buildDeliveryContract,
  buildDeliveryRoutes,
  excerptOpenApiOperation,
  openApiOperationPointer,
} from '@evidence/api/delivery';
import { createFulfillmentRuntime } from '@evidence/fulfillment';
import {
  createDomainGraph,
  digestOf,
  semanticQueryOf,
} from '@evidence/model-core';
import {
  readModelDirectory,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
} from '@evidence/model-io';
import {
  compactCanonicalJson,
  generateContractSchema,
  prettyCanonicalJson,
} from '@evidence/schema';
import {
  compareImplementationImpact,
  implementationByteDigest,
  lookupImplementationSlices,
  projectBrunoImplementation,
  projectImplementationArtifacts,
  readBrunoSlice,
  readPublishedImplementation,
  registeredExtensions,
  renderInteractionDelivery,
  validateBrunoToolBinding,
  validateImplementationManifest,
  verifyImplementationArtifacts,
  type ImplementationArtifactReader,
  type ImplementationArtifacts,
} from '../../src/index.js';
import {
  implementationManifestSchema,
  implementationVerificationDigest,
} from '../../src/implementationManifest.js';
import {
  domainResourcesSchema,
  protocolSchema,
  triageSchema,
} from '../../src/implementationSharedSchemas.js';
import { brunoSliceDigest } from '../../src/renderers/bruno/brunoSlices.js';
import {
  brunoToolBindingSchema,
  packedBrunoStep,
  type BrunoToolBinding,
} from '../../src/renderers/bruno/packedBrunoBindings.js';
import { prepareAcceptancePlan } from '../../src/runner/index.js';
import { startChainSession } from '../../src/runner/chainSession.js';
import {
  loadCommodityAuthProfiles,
  observeCommodityReferenceServer,
} from '../support/commodityReferenceServer.js';
import { exampleRoot, loadExample } from '../support/fulfillmentExamples.js';

const direct = { flowId: 'direct-order', occurrenceId: 'direct-order#sign' };
const repeatedDirect = {
  flowId: 'read.context-commodity-order-6c9ecf5e9388',
  occurrenceId: direct.occurrenceId,
};
const quote = {
  flowId: 'order-from-quotation',
  occurrenceId: 'order-from-quotation#sign',
};
const brunoProduct = 'bruno.collection';
const brunoBindingFile = 'bruno-tool-binding.json';
const totalField = 'total_amount_minor';
const totalRule = 'rule.order-total';
const signingExamples = [
  {
    target: direct,
    total: 4500,
    calculation: '3 × 1500 = 4500',
    operationPath: '/commodity-orders',
    pointer: '#/paths/~1commodity-orders/post',
    folder: '00-smoke/flow-002',
    requests: ['001-sign.bru'],
    detailRequest: '002-discover.bru',
  },
  {
    target: quote,
    total: 15000,
    calculation: '12 × 1250 = 15000',
    operationPath: '/inquiries/{inquiryId}/quotation/commodity-orders',
    pointer:
      '#/paths/~1inquiries~1%7BinquiryId%7D~1quotation~1commodity-orders/post',
    folder: '10-happy-path/flow-002',
    requests: [
      '001-inquire.bru',
      '002-discover.bru',
      '003-quote.bru',
      '004-discover.bru',
      '005-sign.bru',
    ],
    detailRequest: '006-discover.bru',
  },
] as const;
const directForbidden =
  'direct-order__neg__sign__input-forbidden-field-total_amount_minor';
const quoteForbidden =
  'order-from-quotation__neg__sign__input-forbidden-field-total_amount_minor';

// These integration cases publish and verify complete sets of generated cards.
if (process.env.CI) vi.setConfig({ testTimeout: 15_000 });

const commodity = loadExample('commodity-rfp');
let plan: AcceptancePlan;
let input: ImplementationContextInput;
let context: ImplementationContext;
let artifacts: ImplementationArtifacts;

beforeAll(async () => {
  const fixture = await commodity;
  plan = buildAcceptancePlan(
    fixture.document,
    fixture.projection,
    { kind: 'workspace' },
    fixture.deliveryPolicy,
  );
  plan = validateAcceptancePlan(JSON.parse(JSON.stringify(plan)), plan.source);
  input = {
    model: fixture.document,
    delivery: fixture.snapshot,
    plan,
  };
  context = buildImplementationContext(input);
  artifacts = projectImplementationArtifacts(input);
});

function signingObligation(target: typeof direct) {
  const occurrence = readImplementationContext(context, target).occurrence;
  const obligation = occurrence?.obligations.find(
    ({ assertion }) => assertion.target === '$["total_amount_minor"]',
  );
  if (!obligation)
    throw Error(`Missing amount obligation for ${target.occurrenceId}`);
  return obligation;
}

function memoryReader(
  source: ImplementationArtifacts,
): ImplementationArtifactReader {
  return {
    readImplementation: (file) => source.files[file],
    listImplementation: () => Object.keys(source.files),
    readAcceptance: (file) => source.acceptanceFiles[file],
    listAcceptance: () => Object.keys(source.acceptanceFiles),
    readOpenApi: (file) =>
      file === 'openapi.json' ? source.openApi : undefined,
  };
}

function brunoForSlice(source: ImplementationArtifacts, sliceKey: string) {
  const mapping = brunoToolBindingSchema.parse(
    JSON.parse(source.acceptanceFiles[brunoBindingFile]!),
  );
  const resolved = readBrunoSlice(mapping, sliceKey);
  if (!resolved) throw new Error(`Missing Bruno slice: ${sliceKey}`);
  return resolved;
}

function withBrunoMapping(
  source: ImplementationArtifacts,
  binding: BrunoToolBinding,
): ImplementationArtifacts {
  const manifest = structuredClone(source.manifest);
  const files = manifest.data.products[brunoProduct]!.files;
  const bytes = prettyCanonicalJson(binding);
  files[brunoBindingFile] = implementationByteDigest(bytes);
  for (const entry of manifest.data.slices)
    entry.toolDigests[brunoProduct] = brunoSliceDigest(
      binding,
      entry.sliceKey,
      files,
    );
  return {
    ...source,
    manifest,
    files: { ...source.files, 'manifest.json': prettyCanonicalJson(manifest) },
    acceptanceFiles: { ...source.acceptanceFiles, [brunoBindingFile]: bytes },
  };
}

function compileEditedModel(
  model: ImplementationContextInput['model'],
  execution: NonNullable<
    Parameters<typeof projectAcceptanceTests>[4]
  >['execution'],
  policy: Parameters<typeof buildAcceptancePlan>[3],
) {
  const { delivery, value } = buildDeliveryWithExamples(
    model,
    { policy },
    (candidate) => {
      const value = projectAcceptanceTests(
        model,
        candidate.routes,
        undefined,
        candidate.openapi,
        { delivery: candidate, execution },
      );
      return { value, includeExample: projectCompiledExample(value) };
    },
  );
  return {
    delivery,
    plan: buildAcceptancePlan(model, value, { kind: 'workspace' }, policy),
  };
}

it('rebuilds the implementation handoff from published JSON in any card read order', () => {
  const { files, manifest } = artifacts;
  const publication = renderInteractionDelivery({
    source: manifest.source,
    slices: manifest.data.slices
      .map(({ file }) => JSON.parse(files[file]!))
      .reverse(),
    implementationPlan: JSON.parse(files['plan.json']!),
  });
  expect(publication.tasks).toBe(files['tasks.md']);
  expect(publication.interactions).toBe(files['interactions.md']);
  expect(Object.keys(manifest.data.products).sort()).toEqual([
    brunoProduct,
    'implementation.plan',
  ]);
});

it('registers the production projector and validator boundary', () => {
  expect(registeredExtensions.map(({ id, kind }) => `${kind}:${id}`)).toEqual([
    'projector:implementation-slices',
    'projector:bruno',
    'validator:implementation-assets',
    'validator:acceptance.playwright',
  ]);
  expect(
    registeredExtensions.every(
      ({ capabilityEvidence }) => capabilityEvidence.length,
    ),
  ).toBe(true);
});

it.each([
  ['{}', 'IMPLEMENTATION_MANIFEST_SHAPE'],
  ['{"data":{"slices":[null]}}', 'IMPLEMENTATION_MANIFEST_SHAPE'],
  ['{', 'IMPLEMENTATION_ASSET_JSON'],
])(
  'reports a malformed implementation manifest (%s) without consuming its paths',
  (bytes, code) => {
    const report = verifyImplementationArtifacts(input, {
      readImplementation(file) {
        expect(file).toBe('manifest.json');
        return bytes;
      },
      readAcceptance() {
        throw Error('Invalid manifests must not direct asset reads');
      },
      readOpenApi() {
        throw Error('Invalid manifests must not direct asset reads');
      },
    });
    expect(report.data).toMatchObject({
      validatorId: 'implementation-assets',
      conclusion: 'failed',
      disposition: { allowContinue: false },
      findings: [{ code, file: 'manifest.json' }],
    });
  },
);

it('binds required shared evidence to the selected source and the actual published bytes', () => {
  const { files: published, manifest: original } = artifacts;
  const shared = Object.values(original.data.shared);
  const read = (files: Record<string, string>) =>
    verifyImplementationArtifacts(input, {
      ...memoryReader(artifacts),
      readImplementation: (file) =>
        files[file] === undefined
          ? undefined
          : new TextEncoder().encode(files[file]),
      listImplementation: () => Object.keys(files),
    }).data;
  expect(read({ ...published })).toMatchObject({
    conclusion: 'passed',
    findings: [],
  });

  const { file: protocol } = original.data.shared.protocol;
  const wrongModel = JSON.parse(published[protocol]!);
  wrongModel.source.modelId = 'different-model';
  const files = { ...published, [protocol]: prettyCanonicalJson(wrongModel) };
  const expectFinding = (
    result: ValidationReport['data'],
    file: string,
    code: string,
  ) => {
    expect(result.conclusion).toBe('failed');
    expect(result.findings).toContainEqual(
      expect.objectContaining({ file, code }),
    );
  };
  const stale = read(files);
  expectFinding(stale, protocol, 'IMPLEMENTATION_ASSET_BYTES');
  expectFinding(stale, protocol, 'IMPLEMENTATION_ASSET_IDENTITY');

  const manifest = structuredClone(original);
  const { domainResources, triage } = manifest.data.shared;
  const resources = JSON.parse(published[domainResources.file]!);
  resources.data.reset = 'Skip resetting the ledger.';
  files[domainResources.file] = prettyCanonicalJson(resources);
  const triageContents = JSON.parse(published[triage.file]!);
  triageContents.source.planDigest = digestOf('different plan');
  files[triage.file] = prettyCanonicalJson(triageContents);
  for (const entry of Object.values(manifest.data.shared))
    entry.byteDigest = implementationByteDigest(files[entry.file]!);
  files['manifest.json'] = prettyCanonicalJson(manifest);
  const refreshed = read(files);
  for (const { file } of shared)
    expectFinding(refreshed, file, 'IMPLEMENTATION_ASSET_IDENTITY');
  expect(refreshed.findings.map(({ code }) => code)).not.toContain(
    'IMPLEMENTATION_ASSET_BYTES',
  );

  for (const { file } of shared) delete files[file];
  const missing = read(files);
  for (const { file } of shared)
    expectFinding(missing, file, 'IMPLEMENTATION_ASSET_MISSING');
}, 30_000);

it('rejects a missing story lookup even when the complete set of cards is present', () => {
  const manifest = structuredClone(artifacts.manifest);
  expect(
    lookupImplementationSlices(manifest, { storyId: direct.flowId }).length,
  ).toBeGreaterThan(0);
  manifest.data.stories = [];
  expect(validateImplementationManifest(manifest)).toEqual(manifest);
  expect(
    lookupImplementationSlices(manifest, { storyId: direct.flowId }),
  ).toEqual([]);
  const files = {
    ...artifacts.files,
    'manifest.json': `${compactCanonicalJson(manifest)}\n`,
  };
  expect(
    verifyImplementationArtifacts(input, memoryReader({ ...artifacts, files }))
      .data,
  ).toMatchObject({
    conclusion: 'failed',
    findings: [
      {
        file: 'manifest.json',
        reason: 'IMPLEMENTATION_ASSET_INVENTORY: stories differs',
      },
    ],
  });
}, 15_000);

it('rejects well-shaped lookup, address, dependency, coverage and digest mutations', () => {
  const manifest = structuredClone(artifacts.manifest);
  const { data } = manifest;
  const order = readImplementationContext(context, direct).slice.data.sliceKey;
  const entry = data.slices.find(({ sliceKey }) => sliceKey === order)!;
  const other = data.slices.find(({ sliceKey }) => sliceKey !== order)!;
  const coverageEntry = data.slices.find(
    (item) => item !== entry && item !== other && item.coverage === 'exercised',
  )!;
  expect(entry.dependsOn.length).toBeGreaterThan(0);
  entry.dependsOn = [];
  coverageEntry.coverage = 'unexercised';
  const address = other.operations[0]!;
  address.path = '/wrong-operation-address';
  address.pointer = openApiOperationPointer(address.path, address.method);
  address.status = address.status === 'exercised' ? 'unexercised' : 'exercised';
  entry.toolDigests[brunoProduct] = digestOf('forged tool projection');
  entry.verificationDigest = digestOf('forged verification');
  const story = data.stories.find(({ id }) => id === direct.flowId)!;
  const otherStory = data.stories.find(
    ({ id, sliceKeys }) =>
      id !== story.id && sliceKeys.length && !sliceKeys.includes(order),
  )!;
  [story.sliceKeys, otherStory.sliceKeys] = [
    otherStory.sliceKeys,
    story.sliceKeys,
  ];
  data.contexts[0]!.sliceKeys = [other.sliceKey];
  const entity = data.entities.find(({ fields }) =>
    fields.some(({ sliceKeys }) => sliceKeys.includes(order)),
  )!;
  const field = entity.fields.find(({ sliceKeys }) =>
    sliceKeys.includes(order),
  )!;
  field.sliceKeys = [other.sliceKey];
  entity.source.file = 'other/model.json';
  data.rules[0]!.source.pointer = '#/otherRule';
  expect(data.excludedOperations.length).toBeGreaterThan(0);
  data.excludedOperations[0]!.reason = 'Unrelated reason';
  const occurrenceRow = data.occurrenceIndex.flows
    .find(({ id }) => id === direct.flowId)!
    .steps.find(
      ([id]) => data.occurrenceIndex.occurrenceIds[id] === direct.occurrenceId,
    )!;
  occurrenceRow[1] = data.slices.indexOf(other);
  occurrenceRow[3] = 0;
  const modifiedOpenApi = {
    ...input.delivery.openapi,
    info: { ...input.delivery.openapi.info, title: 'Different contract' },
  };
  const openApi = prettyCanonicalJson(modifiedOpenApi);
  data.openApi.byteDigest = implementationByteDigest(openApi);
  expect(validateImplementationManifest(manifest)).toEqual(manifest);
  expect(
    lookupImplementationSlices(manifest, { storyId: direct.flowId }),
  ).not.toContainEqual(expect.objectContaining({ sliceKey: order }));
  const files = {
    ...artifacts.files,
    'manifest.json': `${compactCanonicalJson(manifest)}\n`,
  };
  const report = verifyImplementationArtifacts(
    input,
    memoryReader({ ...artifacts, files, openApi }),
  ).data;
  expect(report.conclusion).toBe('failed');
  for (const field of [
    'contexts',
    'entities',
    'stories',
    'rules',
    'excludedOperations',
    'occurrenceIndex',
    entry.sliceKey,
    other.sliceKey,
    coverageEntry.sliceKey,
  ]) {
    expect(report.findings).toContainEqual(
      expect.objectContaining({
        file: 'manifest.json',
        reason: `IMPLEMENTATION_ASSET_INVENTORY: ${field} differs`,
      }),
    );
  }
  expect(report.findings).toContainEqual(
    expect.objectContaining({
      file: 'openapi.json',
      code: 'IMPLEMENTATION_ASSET_IDENTITY',
    }),
  );
  expect(report.findings).toContainEqual(
    expect.objectContaining({
      file: entry.file,
      reason: expect.stringContaining('verification digest differs'),
    }),
  );
  expect(report.findings).toContainEqual(
    expect.objectContaining({
      file: entry.file,
      reason: expect.stringContaining('tool digest'),
    }),
  );
  expect(report.findings.map(({ code }) => code)).not.toContain(
    'IMPLEMENTATION_ASSET_BYTES',
  );
}, 15_000);

it('verifies canonical Bruno assets independently after the publication digests are refreshed', () => {
  const tool = projectBrunoImplementation(
    input.plan,
    input.delivery,
    undefined,
    context,
  );
  const { files, binding } = tool.data;
  const requestAndFolder = (target: typeof direct) => {
    const flow = binding.data.flows.find(
      ({ flowId }) => flowId === target.flowId,
    )!;
    const step = flow.steps.find(
      ({ occurrenceId }) => occurrenceId === target.occurrenceId,
    )!;
    if (flow.entry.status !== 'available' || !step.requestCount)
      throw new Error('Expected a Bruno request');
    const { folder, requestFiles, configFiles } = flow.entry;
    return {
      request: `${folder}/${requestFiles[step.requestCount - 1]}`,
      folder: `${folder}/folder.bru`,
      stage: configFiles.at(-2)!,
    };
  };
  const buy = requestAndFolder(direct);
  const quoted = requestAndFolder(quote);
  expect(files[buy.request]).not.toBe(files[quoted.request]);
  expect(files[buy.folder]).not.toBe(files[quoted.folder]);
  [files[buy.request], files[quoted.request]] = [
    files[quoted.request]!,
    files[buy.request]!,
  ];
  [files[buy.folder], files[quoted.folder]] = [
    files[quoted.folder]!,
    files[buy.folder]!,
  ];
  files[buy.stage] += '\n';
  files['bruno.json'] =
    '{"version":"1","name":"Different workspace","type":"collection"}\n';
  files['collection.bru'] =
    'script:pre-request {\n  bru.setVar("checks", "skipped");\n}\n';
  files[binding.data.environmentFile] =
    'vars {\n  host: http://localhost:9999\n}\n';
  const auxiliary = Object.keys(files).find(
    (file) =>
      files[file]?.includes('evidenceChecks.summary(') &&
      file !== 'collection.bru',
  )!;
  expect(auxiliary).toBeDefined();
  delete files[auxiliary];
  const extra = 'smoke/999-extra.bru';
  files[extra] = files[buy.request]!;
  const changed = projectImplementationArtifacts(input, tool);
  const product = changed.manifest.data.products[brunoProduct]!;
  expect(product.base).toBe('acceptance-root');
  expect(product.files[auxiliary]).toBeUndefined();
  const report = verifyImplementationArtifacts(
    input,
    memoryReader(changed),
  ).data;
  expect(report.conclusion).toBe('failed');
  for (const file of [
    buy.request,
    quoted.request,
    buy.folder,
    quoted.folder,
    buy.stage,
    'bruno.json',
    'collection.bru',
    binding.data.environmentFile,
  ]) {
    expect(product.files[file]).toBe(implementationByteDigest(files[file]!));
    expect(report.findings).toContainEqual(
      expect.objectContaining({ file, code: 'IMPLEMENTATION_ASSET_IDENTITY' }),
    );
  }
  expect(report.findings).toContainEqual(
    expect.objectContaining({
      file: auxiliary,
      code: 'IMPLEMENTATION_ASSET_MISSING',
    }),
  );
  expect(report.findings).toContainEqual(
    expect.objectContaining({
      file: extra,
      code: 'IMPLEMENTATION_ASSET_UNEXPECTED',
    }),
  );
  expect(report.findings.map(({ code }) => code)).not.toContain(
    'IMPLEMENTATION_ASSET_BYTES',
  );

  const unlisted = 'smoke/998-unlisted.bru';
  const reader = memoryReader({
    ...artifacts,
    acceptanceFiles: {
      ...artifacts.acceptanceFiles,
      [unlisted]: files[buy.request]!,
    },
  });
  expect(
    verifyImplementationArtifacts(input, reader).data.findings,
  ).toContainEqual(
    expect.objectContaining({
      file: unlisted,
      code: 'IMPLEMENTATION_ASSET_UNEXPECTED',
    }),
  );
}, 30_000);

it.each([
  'coverage',
  'negative inventory',
  'detail reads',
  'quotation detail reads',
  'folder configuration',
  'gate configuration',
  'swapped signing bindings',
  'swapped sign commands',
  'cross-card detail source occurrence',
  'cross-card detail source flow with the same occurrence',
  'same-card forbidden-field source flow with the same occurrence',
  'native-only idempotency conflict source flow with the same occurrence',
] as const)(
  'rejects well-shaped Bruno mappings with incorrect %s and refreshed digests',
  (corruption) => {
    const { slice } = readImplementationContext(context, direct);
    const { sliceKey } = slice.data;
    const binding = brunoToolBindingSchema.parse(
      JSON.parse(artifacts.acceptanceFiles[brunoBindingFile]!),
    );
    const { flows, bySlice } = binding.data;
    const bruno = bySlice[sliceKey]!;
    const findCase = (target: typeof direct) =>
      bruno.cases.find(({ binding: ref }) => {
        const { flow, step } = packedBrunoStep(flows, ref);
        return (
          flow.flowId === target.flowId &&
          step.occurrenceId === target.occurrenceId
        );
      })!;
    const directCase = findCase(direct);
    const quoteCase = findCase(quote);
    const { flow, step } = packedBrunoStep(flows, directCase.binding);
    switch (corruption) {
      case 'coverage':
        expect(step.unsupported.length).toBeGreaterThan(0);
        step.unsupported = [];
        break;
      case 'negative inventory':
        expect(bruno.negatives.length).toBeGreaterThan(0);
        bruno.negatives.pop();
        break;
      case 'detail reads':
      case 'quotation detail reads': {
        const cases = corruption === 'detail reads' ? directCase : quoteCase;
        expect(cases.detailReads.pop()).toBeDefined();
        break;
      }
      case 'folder configuration': {
        const other = packedBrunoStep(flows, quoteCase.binding).flow;
        if (
          flow.entry.status !== 'available' ||
          other.entry.status !== 'available'
        )
          throw new Error('Expected two executable signing flows');
        flow.entry.configFiles[flow.entry.configFiles.length - 1] =
          other.entry.configFiles.at(-1)!;
        break;
      }
      case 'gate configuration':
        binding.data.gates.full.requestCount++;
        break;
      case 'swapped signing bindings':
        [directCase.binding, quoteCase.binding] = [
          quoteCase.binding,
          directCase.binding,
        ];
        break;
      case 'swapped sign commands': {
        const left = implementationOccurrenceKey(direct);
        const right = implementationOccurrenceKey(quote);
        const { prefixCommands } = bruno;
        expect(prefixCommands[left]).not.toBe(prefixCommands[right]);
        [prefixCommands[left], prefixCommands[right]] = [
          prefixCommands[right]!,
          prefixCommands[left]!,
        ];
        break;
      }
      default: {
        const crossCard = corruption.startsWith('cross-card');
        const nativeOnly = corruption.startsWith('native-only');
        const sameOccurrence = corruption.endsWith('with the same occurrence');
        const nativeFlowId = nativeOnly
          ? plan.data.flows.find(
              ({ derivation }) =>
                derivation?.rule === 'idempotency.conflict' &&
                derivation.sourceFlowId === direct.flowId &&
                derivation.sourceStepRef === direct.occurrenceId,
            )!.id
          : undefined;
        const resolved = readBrunoSlice(binding, sliceKey)!;
        const original = resolved.cases.find(
          ({ binding }) =>
            implementationOccurrenceKey(binding) ===
            implementationOccurrenceKey(direct),
        )!;
        const repeated = resolved.cases.find(
          ({ binding }) =>
            implementationOccurrenceKey(binding) ===
            implementationOccurrenceKey(repeatedDirect),
        )!;
        const probe = original.inPlaceNegatives.find(
          ({ flowId, occurrenceId }) =>
            crossCard
              ? occurrenceId.includes('cache-conditional-get')
              : flowId === (nativeFlowId ?? directForbidden),
        )!;
        expect(probe.entry.status).toBe(
          nativeOnly ? 'native-only' : 'available',
        );
        expect(probe.negativeOf).toEqual(direct);
        expect(repeated.inPlaceNegatives).not.toContainEqual(probe);
        expect(
          slice.data.cases.some(
            ({ flowId, occurrenceId }) =>
              flowId === probe.flowId && occurrenceId === probe.occurrenceId,
          ),
        ).toBe(!crossCard);
        const selected = bruno.negatives
          .map((ref) => packedBrunoStep(flows, ref))
          .find(
            ({ flow, step }) =>
              flow.flowId === probe.flowId &&
              step.occurrenceId === probe.occurrenceId,
          )!;
        selected.step.negativeOf = sameOccurrence ? repeatedDirect : quote;
      }
    }
    expect(brunoToolBindingSchema.safeParse(binding).success).toBe(true);
    const changed = withBrunoMapping(artifacts, binding);
    if (corruption === 'swapped sign commands') {
      expect(
        compareImplementationImpact(artifacts.manifest, changed.manifest),
      ).toMatchObject({
        status: 'comparable',
        direct: [],
        verificationChanged: [sliceKey],
        byteChanged: [],
        assetBytesChanged: [`acceptance-root/${brunoBindingFile}`],
      });
    }
    const reader = memoryReader(changed);
    const reads: string[] = [];
    expect(
      readPublishedImplementation(
        {
          readImplementation(file) {
            reads.push(file);
            return reader.readImplementation(file);
          },
        },
        direct,
      ),
    ).toEqual(slice);
    expect(reads).toEqual(['manifest.json', `slices/${sliceKey}.json`]);
    const result = verifyImplementationArtifacts(input, reader).data;
    expect(result.conclusion).toBe('failed');
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        file: brunoBindingFile,
        code: 'IMPLEMENTATION_ASSET_IDENTITY',
      }),
    );
    expect(result.findings.map(({ code }) => code)).not.toContain(
      'IMPLEMENTATION_ASSET_BYTES',
    );
  },
  15_000,
);

it.each([
  'negative source occurrence',
  'negative source and parent flow',
  'negative source, parent flow and author',
  'same-card forbidden-field source flow with the same occurrence',
  'native-only idempotency conflict source flow with the same occurrence',
] as const)(
  'rejects offline card with a rebound %s after refreshing domain digests',
  (corruption) => {
    const manifest = structuredClone(artifacts.manifest);
    const { sliceKey } = readImplementationContext(context, direct).slice.data;
    const entry = manifest.data.slices.find(
      (item) => item.sliceKey === sliceKey,
    )!;
    const card = validateImplementationSlice(
      JSON.parse(artifacts.files[entry.file]!),
    );
    const sameOccurrence = corruption.endsWith('with the same occurrence');
    const probeFlowId = corruption.startsWith('native-only')
      ? plan.data.flows.find(
          ({ derivation }) =>
            derivation?.rule === 'idempotency.conflict' &&
            derivation.sourceFlowId === direct.flowId &&
            derivation.sourceStepRef === direct.occurrenceId,
        )!.id
      : sameOccurrence
        ? directForbidden
        : quoteForbidden;
    const negative = card.data.cases.find(
      ({ flowId }) => flowId === probeFlowId,
    )!;
    expect(negative.negativeOf).toEqual(sameOccurrence ? direct : quote);
    const target = sameOccurrence ? repeatedDirect : direct;
    negative.negativeOf = target;
    negative.derivation!.sourceFlowId = target.flowId;
    negative.derivation!.sourceStepRef = target.occurrenceId;
    if (corruption !== 'negative source occurrence')
      negative.parentFlowId = target.flowId;
    if (
      sameOccurrence ||
      corruption === 'negative source, parent flow and author'
    ) {
      const { step: source } = card.data.cases.find(
        (item) =>
          implementationOccurrenceKey(item) ===
          implementationOccurrenceKey(target),
      )!;
      expect(negative.step.route.operationId === source.route.operationId).toBe(
        sameOccurrence,
      );
      negative.step.provenance = { ...source.provenance, purpose: 'negative' };
    }
    entry.semanticDigest = card.source.contentDigest =
      implementationSemanticDigest(card.data, card.source.policyDigest);
    entry.verificationDigest = implementationVerificationDigest(card);
    const bytes = prettyCanonicalJson(card);
    entry.byteDigest = implementationByteDigest(bytes);
    const files = {
      ...artifacts.files,
      [entry.file]: bytes,
      'manifest.json': prettyCanonicalJson(manifest),
    };
    const reader = memoryReader({ ...artifacts, files });
    const reads: string[] = [];
    const code = sameOccurrence
      ? 'IMPLEMENTATION_ASSET_IDENTITY'
      : 'SLICE_NEGATIVE_SOURCE';
    expect(() =>
      readPublishedImplementation(
        {
          readImplementation(file) {
            reads.push(file);
            return reader.readImplementation(file);
          },
        },
        target,
      ),
    ).toThrow(code);
    expect(reads).toEqual(['manifest.json', entry.file]);
    expect(verifyImplementationArtifacts(input, reader).data).toMatchObject({
      conclusion: 'failed',
      findings: expect.arrayContaining([
        expect.objectContaining({ file: entry.file, code }),
      ]),
    });
  },
  15_000,
);

it('validates compact negative source references against the plan and offline card', () => {
  const manifest = structuredClone(artifacts.manifest);
  const { flows, occurrenceIds, negativeSources } =
    manifest.data.occurrenceIndex;
  const execution = flows.findIndex(({ id }) => id === directForbidden);
  const [failureStep, sourceFlow, sourceStep] = negativeSources[execution]!;
  expect(flows[sourceFlow]!.id).toBe(direct.flowId);
  expect(occurrenceIds[flows[sourceFlow]!.steps[sourceStep]![0]]).toBe(
    direct.occurrenceId,
  );
  for (const invalid of [
    [flows[execution]!.steps.length, sourceFlow, sourceStep],
    [failureStep, flows.length, sourceStep],
    [failureStep, sourceFlow, flows[sourceFlow]!.steps.length],
    [failureStep, execution, failureStep],
  ] as const) {
    negativeSources[execution] = [...invalid];
    expect(() => validateImplementationManifest(manifest)).toThrow(
      'IMPLEMENTATION_MANIFEST_NEGATIVE_SOURCE',
    );
  }
  const repeatedFlow = flows.findIndex(
    ({ id }) => id === repeatedDirect.flowId,
  );
  const repeatedStep = flows[repeatedFlow]!.steps.findIndex(
    ([ref]) => occurrenceIds[ref] === repeatedDirect.occurrenceId,
  );
  for (const source of [
    null,
    [failureStep, repeatedFlow, repeatedStep],
  ] as const) {
    negativeSources[execution] = source && [...source];
    expect(validateImplementationManifest(manifest)).toEqual(manifest);
    const reader = memoryReader({
      ...artifacts,
      files: {
        ...artifacts.files,
        'manifest.json': `${compactCanonicalJson(manifest)}\n`,
      },
    });
    expect(() => readPublishedImplementation(reader, direct)).toThrow(
      'IMPLEMENTATION_ASSET_IDENTITY',
    );
    expect(
      verifyImplementationArtifacts(input, reader).data.findings,
    ).toContainEqual(
      expect.objectContaining({
        file: 'manifest.json',
        reason: 'IMPLEMENTATION_ASSET_INVENTORY: occurrenceIndex differs',
      }),
    );
  }
});

it('preserves the protocol validation order when multiple request inputs are invalid', () => {
  const sign = readImplementationContext(context, direct).occurrence!.step;
  const routes = input.delivery.routes;
  const runtime = createFulfillmentRuntime(input.model, {
    clock: () => sign.asOf,
    idGenerator: () => 'must-not-write',
  });
  const { handle } = createHttpDispatcher({
    document: input.model,
    runtime,
    routes,
    hypermedia: {
      links: input.delivery.hypermedia,
      affordances: input.delivery.affordances,
    },
  });
  const body = { quantity: 'invalid', total_amount_minor: -1 };
  const invalid = { method: 'POST', body };
  const headers = { 'x-evidence-role': sign.actingRoleRef };
  expect(handle({ ...invalid, path: '/missing', headers: {} }).status).toBe(
    404,
  );
  expect(
    handle({
      ...invalid,
      path: sign.route.path,
      headers: { ...headers, 'x-evidence-role': 'wrong-role' },
    }).body.code,
  ).toBe('role.forbidden');
  expect(handle({ ...invalid, path: sign.route.path, headers }).body.code).toBe(
    'input.forbiddenField',
  );
  expect(
    handle({
      ...invalid,
      body: { quantity: 'invalid' },
      path: sign.route.path,
      headers,
    }).body.code,
  ).toBe('input.invalid');
  expect(runtime.instances()).toEqual([]);
});

it('matches the canonical detail address by entity and required parameter owners across contexts', () => {
  const routes = input.delivery.routes;
  const sign = routes.find(
    ({ path, method }) =>
      path === signingExamples[1].operationPath && method === 'POST',
  )!;
  const read = routes.find(
    ({ operationId }) => operationId === 'readContractCommodityOrder',
  )!;
  expect(sign.contextRef).not.toBe(read.contextRef);
  expect(sign.parameterEntityRefs).toHaveProperty('inquiryId');
  expect(read.itemPath).toBe('/commodity-orders/{contractId}');
  expect(indexImplementationDetails(routes)(sign)).toBe(read);
  expect(
    indexImplementationDetails([{ ...read, entityRef: sign.contextRef }])(sign),
  ).toBeUndefined();
  expect(
    indexImplementationDetails([{ ...read, path: sign.path }])(sign),
  ).toBeUndefined();
  expect(
    indexImplementationDetails([
      {
        ...read,
        parameterEntityRefs: {
          contractId: sign.parameterEntityRefs.inquiryId!,
        },
      },
    ])(sign),
  ).toBeUndefined();
});

it('traces the purchase field and both signing obligations through live and published cards to exact Bruno requests', () => {
  const first = readImplementationContext(context, direct);
  const second = readImplementationContext(context, quote);
  expect(first.slice.data.sliceKey).toBe(second.slice.data.sliceKey);
  const sliceKey = first.slice.data.sliceKey;
  const field = {
    kind: 'field' as const,
    entityId: first.occurrence!.step.route.entityRef!,
    attribute: totalField,
  };
  const query = semanticQueryOf(createDomainGraph(input.model), plan.source);
  const fromField = query(field);
  const fromRule = query({ kind: 'rule', ruleId: totalRule });
  expect(fromField.source.modelDigest).toBe(plan.source.modelDigest);
  expect(fromRule.source.modelDigest).toBe(plan.source.modelDigest);
  expect(plan.source.modelDigest).toBe(input.delivery.digests.model);
  expect(context.source).toEqual(plan.source);
  expect(context.planDigest).toBe(acceptancePlanDigest(plan));
  expect(artifacts.manifest.source).toEqual(plan.source);
  expect(artifacts.manifest.data.planDigest).toBe(context.planDigest);
  const tool = validateBrunoToolBinding(
    JSON.parse(artifacts.acceptanceFiles[brunoBindingFile]!),
    plan,
    input.delivery,
    context,
  );
  expect(tool.source).toMatchObject({ modelDigest: plan.source.modelDigest });
  expect(tool.data.planDigest).toBe(context.planDigest);
  expect(fromField.data).toMatchObject({
    status: 'found',
    target: field,
    fieldSource: { kind: 'derived', direction: 'write', ruleId: totalRule },
    location: {
      file: 'entities/evidence-contract--commodity-order.json',
      pointer: '#/attributes/5',
    },
  });
  expect(fromRule.data).toMatchObject({
    status: 'found',
    coverage: 'complete',
    location: { file: 'rules/rule--order-total.json', pointer: '#' },
    reads: ['quantity', 'unit_price_minor'].map((attribute) => ({
      entityRef: field.entityId,
      attribute,
      binding: 'order',
      evidence: {
        file: 'rules/rule--order-total.json',
        pointer: '#/expression',
      },
    })),
    writes: [
      {
        ...field,
        evidence: { file: 'rules/rule--order-total.json', pointer: '#/target' },
      },
    ],
    unknownReads: [],
  });
  for (const target of [field, { ruleId: totalRule }])
    expect(
      lookupImplementationSlices(artifacts.manifest, target).map(
        (item) => item.sliceKey,
      ),
    ).toContain(sliceKey);
  expect(
    artifacts.manifest.data.entities
      .find(({ id }) => id === field.entityId)
      ?.fields.find(({ id }) => id === totalField),
  ).toMatchObject({
    source:
      fromField.data.status === 'found' ? fromField.data.location : undefined,
    sliceKeys: expect.arrayContaining([sliceKey]),
  });
  const obligation = signingObligation(quote);
  expect(
    lookupImplementationSlices(artifacts.manifest, {
      obligationId: obligation.obligationId,
    }).map(({ sliceKey }) => sliceKey),
  ).toEqual([first.slice.data.sliceKey]);
  expect(
    lookupImplementationSlices(artifacts.manifest, {
      storyId: quote.flowId,
    }).map(({ sliceKey }) => sliceKey),
  ).toContain(first.slice.data.sliceKey);
  expect(first.slice.data.operations).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        method: 'POST',
        path: '/commodity-orders',
        pointer: '#/paths/~1commodity-orders/post',
      }),
      expect.objectContaining({
        method: 'POST',
        path: '/inquiries/{inquiryId}/quotation/commodity-orders',
      }),
    ]),
  );
  const calls: string[] = [];
  const reader = memoryReader(artifacts);
  const published = readPublishedImplementation(
    {
      readImplementation(file) {
        calls.push(file);
        return reader.readImplementation(file);
      },
    },
    quote,
  );
  expect(published).toEqual(first.slice);
  const forbiddenPrefixes = context.slices.flatMap(({ data }) =>
    data.derivedPrefixes.filter(({ flowId }) =>
      flowId.includes('input-forbidden-field-total_amount_minor'),
    ),
  );
  expect(forbiddenPrefixes.length).toBeGreaterThanOrEqual(4);
  expect(
    readImplementationContext(context, {
      flowId: forbiddenPrefixes[0]!.flowId,
      occurrenceId: forbiddenPrefixes[0]!.occurrenceId,
    }).prefixOccurrence,
  ).toBeDefined();
  expect(calls).toEqual([
    'manifest.json',
    `slices/${first.slice.data.sliceKey}.json`,
  ]);
  const canonicalDetail = first.slice.data.supportingReads.find(
    ({ operationId }) => operationId === 'readContractCommodityOrder',
  )!;
  expect(canonicalDetail).toMatchObject({
    method: 'GET',
    path: '/commodity-orders/{contractId}',
  });
  expect(first.slice.data.rules).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: 'rule.order-total',
        definition: expect.objectContaining({
          expression: expect.stringContaining('*'),
        }),
        reads: expect.arrayContaining([
          expect.objectContaining({ attribute: 'quantity' }),
        ]),
      }),
    ]),
  );
  const { occurrence: directCase } = first;
  const { occurrence: quoteCase } = second;
  expect(directCase?.step.inputs).toMatchObject({
    quantity: 3,
    unit_price_minor: 1500,
  });
  expect(directCase?.calculations).toContainEqual(
    expect.objectContaining({
      display: expect.stringContaining('3 × 1500 = 4500'),
    }),
  );
  expect(directCase?.dependsOn).toEqual([]);
  expect(quoteCase?.dependsOn.length).toBeGreaterThan(0);
  const bruno = readBrunoSlice(tool, sliceKey)!;
  const directBinding = bruno.cases.find(
    ({ binding }) =>
      binding.flowId === direct.flowId &&
      binding.occurrenceId === direct.occurrenceId,
  )!;
  const quoteBinding = bruno.cases.find(
    ({ binding }) =>
      binding.flowId === quote.flowId &&
      binding.occurrenceId === quote.occurrenceId,
  )!;
  for (const [index, example] of signingExamples.entries()) {
    const {
      target,
      total,
      calculation,
      operationPath,
      folder,
      requests,
      detailRequest,
    } = example;
    const { occurrence } = readImplementationContext(context, target);
    const obligation = signingObligation(target);
    const { binding, detailReads } = [directBinding, quoteBinding][index]!;
    expect(occurrence).toMatchObject({
      ...target,
      step: {
        route: { path: operationPath, method: 'POST' },
        provenance: { storyId: target.flowId, stepRef: 'sign' },
        status: 201,
        actingRoleRef: expect.any(String),
        fields: { [totalField]: { reason: 'derived', ruleRef: totalRule } },
      },
      calculations: expect.arrayContaining([
        {
          ruleRef: totalRule,
          field: totalField,
          display: expect.stringContaining(calculation),
        },
      ]),
    });
    expect(obligation).toMatchObject({
      ...target,
      operationId: occurrence!.step.route.operationId,
      requires: ['response.json.equal'],
      assertion: { kind: 'json-equal', expected: total },
      origin: {
        storyId: target.flowId,
        stepRef: 'sign',
        ruleRef: totalRule,
        field: { entityRef: field.entityId, name: totalField },
      },
    });
    expect(
      readPublishedImplementation(reader, {
        obligationId: obligation.obligationId,
      }).data.sliceKey,
    ).toBe(sliceKey);
    const paths = requests.map((file) => `${folder}/${file}`);
    expect(binding).toMatchObject({
      ...target,
      operationId: obligation.operationId,
      obligationIds: expect.arrayContaining([obligation.obligationId]),
      entry: {
        status: 'available',
        file: paths.at(-1),
        prefixFiles: paths,
        command: `(cd .evidence/acceptance && p=${folder} && npx @usebruno/cli run ${requests.map((file) => `"$p/${file}"`).join(' ')} --env test --bail)`,
      },
    });
    expect(binding.unsupportedObligationIds).not.toContain(
      obligation.obligationId,
    );
    const detailOccurrenceId = `${target.flowId}#bill#discover`;
    const detailFile = `${folder}/${detailRequest}`;
    expect(detailReads).toMatchObject([
      {
        flowId: target.flowId,
        occurrenceId: detailOccurrenceId,
        routeId: canonicalDetail.routeId,
        method: 'GET',
        path: canonicalDetail.path,
        entry: {
          status: 'available',
          file: detailFile,
          prefixFiles: [...paths, detailFile],
        },
      },
    ]);
    const detailStep = plan.data.flows
      .find(({ id }) => id === target.flowId)!
      .steps.find(({ occurrenceId }) => occurrenceId === detailOccurrenceId)!;
    expect(detailStep.navigation).toEqual({
      kind: 'follow-location',
      fromStepRef: target.occurrenceId,
    });
    expect(
      Object.hasOwn(
        occurrence!.step.captures,
        detailStep.parameters.contractId!,
      ),
    ).toBe(true);
    expect(artifacts.acceptanceFiles[detailFile]).toContain(
      `name: ${detailOccurrenceId}\n`,
    );
    expect(artifacts.acceptanceFiles[paths.at(-1)!]).toContain(
      `name: ${target.occurrenceId}\n`,
    );
    expect(artifacts.acceptanceFiles[paths.at(-1)!]).toContain(
      `res.body?.total_amount_minor: eq ${total}\n`,
    );
    expect(
      first.slice.data.operations.find(
        ({ operationId }) => operationId === obligation.operationId,
      ),
    ).toMatchObject({
      path: operationPath,
      pointer: example.pointer,
      canonicalReadRouteId: canonicalDetail.routeId,
      contract: {
        forbiddenFields: expect.arrayContaining([
          { name: totalField, reason: 'derived' },
        ]),
      },
    });
  }
  const forbidden = published.data.cases.find(
    ({ negativeOf, step }) =>
      negativeOf?.flowId === direct.flowId &&
      step.status === 422 &&
      step.inputs.total_amount_minor !== undefined,
  )!;
  expect(forbidden.obligations).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        assertion: expect.objectContaining({ expected: 422 }),
      }),
    ]),
  );
  expect(directBinding.inPlaceNegatives).toContainEqual(
    expect.objectContaining({
      flowId: forbidden.flowId,
      occurrenceId: forbidden.occurrenceId,
    }),
  );
  const rejectionFile = `30-derived-neg/${quoteForbidden}/005-reject.bru`;
  const quoteRejection = expect.objectContaining({
    flowId: quoteForbidden,
    occurrenceId: `${quoteForbidden}#reject`,
    negativeOf: quote,
    entry: expect.objectContaining({ file: rejectionFile }),
  });
  expect(directBinding.otherNegatives).toContainEqual(quoteRejection);
  expect(quoteBinding.inPlaceNegatives).toContainEqual(quoteRejection);
  expect(artifacts.acceptanceFiles[rejectionFile]).toContain(
    'res.status: eq 422',
  );
  expect(artifacts.acceptanceFiles[rejectionFile]).toContain(
    'res.body?.type: eq ',
  );
  expect(() =>
    readPublishedImplementation(reader, {
      ...quote,
      occurrenceId: direct.occurrenceId,
    }),
  ).toThrow('IMPLEMENTATION_MANIFEST_TARGET');
});

it('binds native reports to both contract inputs while preserving the acceptance plan digest', async () => {
  const server = await observeCommodityReferenceServer();
  onTestFinished(server.close);
  const side = { plan, expectedSource: plan.source };
  const openApi = input.delivery.openapi;
  const publishedSide = { ...side, openApi };
  const options = {
    gate: 'regression' as const,
    exactFlowId: direct.flowId,
    suitePath: 'commodity-rfp',
    targetUrl: server.url,
    authProfiles: await loadCommodityAuthProfiles(),
  };
  const manifest = await prepareAcceptancePlan({
    ...options,
    current: side,
    baseline: side,
  });
  const published = await prepareAcceptancePlan({
    ...options,
    current: publishedSide,
    baseline: publishedSide,
  });
  const revisedOpenApi = {
    ...openApi,
    info: { ...openApi.info, title: 'Revised published contract' },
  };
  const revised = await prepareAcceptancePlan({
    ...options,
    current: { ...side, openApi: revisedOpenApi },
    baseline: { ...side, openApi: revisedOpenApi },
  });
  for (const key of ['candidate', 'baseline'] as const) {
    const revisions = [manifest, published, revised].map(
      ({ verificationPlan }) => verificationPlan.data[key]!,
    );
    expect(revisions.map(({ source }) => source)).toEqual([
      plan.source,
      plan.source,
      plan.source,
    ]);
    const digests = revisions.map(({ inputDigest }) => inputDigest);
    expect(new Set(digests).size).toBe(3);
  }

  const manifestReport = await manifest.execute();
  const publishedReport = await published.execute();
  for (const [report, prepared] of [
    [manifestReport, manifest],
    [publishedReport, published],
  ] as const) {
    expect(report.planDigest).toBe(acceptancePlanDigest(plan));
    expect(report.planDigest).toBe(artifacts.manifest.data.planDigest);
    expect(
      readValidationReport(report.validation, prepared.verificationPlan).data,
    ).toMatchObject({ executedSide: 'baseline', conclusion: 'passed' });
  }
  expect(() =>
    readValidationReport(manifestReport.validation, published.verificationPlan),
  ).toThrow('VALIDATION_REPORT_PLAN');
  expect(() =>
    readValidationReport(publishedReport.validation, revised.verificationPlan),
  ).toThrow('VALIDATION_REPORT_PLAN');
}, 15_000);

it.each([4500, 4499])(
  'attributes the live %i direct-order result to its own amount obligation',
  async (directTotal) => {
    const server = await observeCommodityReferenceServer(
      ({ method, path }, status, body) => {
        if (
          directTotal === 4500 ||
          method !== 'POST' ||
          path !== '/commodity-orders' ||
          status !== 201
        )
          return;
        const result = JSON.parse(body.toString());
        expect(result.total_amount_minor).toBe(4500);
        return {
          status,
          body: Buffer.from(
            JSON.stringify({ ...result, total_amount_minor: directTotal }),
          ),
        };
      },
    );
    onTestFinished(server.close);
    const authProfiles = await loadCommodityAuthProfiles();
    for (const { target, total } of signingExamples) {
      const failed = target === direct && directTotal !== total;
      const obligation = signingObligation(target);
      const prepared = await prepareAcceptancePlan({
        current: {
          plan,
          expectedSource: plan.source,
          openApi: input.delivery.openapi,
        },
        exactFlowId: target.flowId,
        suitePath: 'commodity-rfp',
        targetUrl: server.url,
        authProfiles,
      });
      const report = await prepared.execute();
      const validation = readValidationReport(
        JSON.parse(JSON.stringify(report.validation)),
        prepared.verificationPlan,
      );
      const verificationDigest = verificationPlanDigest(
        prepared.verificationPlan,
      );
      expect(prepared.verificationPlan.data.candidate.source).toEqual(
        plan.source,
      );
      expect(prepared.verificationPlan.data.candidate.inputDigest).not.toBe(
        context.planDigest,
      );
      expect(report.planDigest).toBe(context.planDigest);
      expect(validation.source).toEqual(prepared.verificationPlan.source);
      expect(validation.source).toMatchObject({
        modelDigest: plan.source.modelDigest,
      });
      expect(validation.data.conclusion).toBe(failed ? 'failed' : 'passed');
      expect(
        validation.data.items
          .filter(({ observation }) => observation === 'failed')
          .map(({ obligationId }) => obligationId),
      ).toEqual(failed ? [obligation.obligationId] : []);
      expect(
        report.steps
          .filter(({ passed, skipped }) => !passed && !skipped)
          .map(({ occurrenceId }) => occurrenceId),
      ).toEqual(failed ? [target.occurrenceId] : []);
      const observation = failed ? 'failed' : 'passed';
      expect(
        validation.data.items.find(
          ({ obligationId }) => obligationId === obligation.obligationId,
        ),
      ).toMatchObject({
        occurrence: target,
        observation,
        evidenceId: obligation.obligationId,
      });
      expect(
        validation.data.evidence.find(
          ({ obligationId }) => obligationId === obligation.obligationId,
        ),
      ).toMatchObject({
        planDigest: verificationDigest,
        executedSide: 'candidate',
        runId: validation.data.runId,
        evidenceId: obligation.obligationId,
        occurrence: target,
        observation,
      });
      const signed = report.steps.find(
        ({ occurrenceId }) => occurrenceId === target.occurrenceId,
      );
      expect(signed).toMatchObject({
        flow: target.flowId,
        status: 201,
        assertions: expect.arrayContaining([
          expect.objectContaining({
            obligationId: obligation.obligationId,
            expected: total,
            actual: target === direct ? directTotal : total,
            passed: !failed,
          }),
        ]),
      });
      if (failed) {
        expect(
          validation.data.items.filter(
            ({ observation }) => observation === 'skipped',
          ).length,
        ).toBeGreaterThan(0);
        for (const item of validation.data.items.filter(
          ({ observation }) => observation === 'skipped',
        )) {
          expect(item.reason).toContain(target.occurrenceId);
          expect(item.evidenceId).toBeUndefined();
        }
        expect(server.calls).toEqual([
          { method: 'POST', path: '/commodity-orders' },
        ]);
      }
      const count = server.calls.length;
      await expect(prepared.execute()).rejects.toThrow(
        'Acceptance execution already started',
      );
      expect(server.calls).toHaveLength(count);
    }
    expect(
      server.calls.filter(
        ({ method, path }) => method === 'POST' && path === '/commodity-orders',
      ),
    ).toHaveLength(1);
    expect(
      server.calls.filter(
        ({ method, path }) =>
          method === 'POST' &&
          /^\/inquiries\/[^/]+\/quotation\/commodity-orders$/.test(path),
      ),
    ).toHaveLength(1);
    expect(server.injected).toEqual(
      directTotal === 4499
        ? [{ method: 'POST', path: '/commodity-orders' }]
        : [],
    );
  },
  15_000,
);

it.each([
  'correct rejection',
  'failed prerequisite',
  'wrong problem type',
] as const)(
  'attributes negative evidence for a %s without inventing a target execution',
  async (scenario) => {
    const server = await observeCommodityReferenceServer(
      ({ method, path }, status, body) => {
        if (
          scenario === 'failed prerequisite' &&
          method === 'POST' &&
          path === '/inquiries' &&
          status === 201
        ) {
          const result = JSON.parse(body.toString());
          expect(result.quantity).toBe(12);
          return {
            status,
            body: Buffer.from(JSON.stringify({ ...result, quantity: 11 })),
          };
        }
        if (
          scenario === 'wrong problem type' &&
          status === 422 &&
          /^\/inquiries\/[^/]+\/quotation\/commodity-orders$/.test(path)
        ) {
          return {
            status,
            body: Buffer.from(
              JSON.stringify({
                ...JSON.parse(body.toString()),
                type: 'urn:evidence:k3:wrong-problem-type',
              }),
            ),
          };
        }
        return undefined;
      },
    );
    onTestFinished(server.close);
    const prepared = await prepareAcceptancePlan({
      current: {
        plan,
        expectedSource: plan.source,
        openApi: input.delivery.openapi,
      },
      exactFlowId: quoteForbidden,
      suitePath: 'commodity-rfp',
      targetUrl: server.url,
      authProfiles: await loadCommodityAuthProfiles(),
    });
    const { steps, validation } = await prepared.execute();
    const negative = plan.data.flows.find(({ id }) => id === quoteForbidden)!;
    const target = {
      flowId: negative.id,
      occurrenceId: negative.steps.at(-1)!.occurrenceId,
    };
    const execution = readImplementationContext(context, target).occurrence!;
    expect(execution.negativeOf).toEqual(quote);
    expect(target.occurrenceId).toBe(`${quoteForbidden}#reject`);
    const targetObligations = execution.obligations;
    const problem = targetObligations.find(
      ({ assertion }) => assertion.target === '$.type',
    )!;
    const targetItems = validation.data.items.filter(
      ({ occurrence }) => occurrence?.occurrenceId === target.occurrenceId,
    );
    expect(targetItems.map(({ obligationId }) => obligationId).sort()).toEqual(
      targetObligations.map(({ obligationId }) => obligationId).sort(),
    );
    expect(validation.data.conclusion).toBe(
      scenario === 'correct rejection' ? 'passed' : 'failed',
    );
    expect(server.injected).toHaveLength(
      scenario === 'correct rejection' ? 0 : 1,
    );
    if (scenario === 'failed prerequisite') {
      const failed = steps.find((step) => !step.passed && !step.skipped)!;
      expect(failed).toMatchObject({
        occurrenceId: 'order-from-quotation-procurement-negotiation#inquire',
        status: 201,
        assertions: expect.arrayContaining([
          expect.objectContaining({ expected: 12, actual: 11, passed: false }),
        ]),
      });
      expect(steps.at(-1)).toMatchObject({
        occurrenceId: target.occurrenceId,
        skipped: true,
        assertions: [],
      });
      expect(
        targetItems.every(
          ({ observation, reason, evidenceId }) =>
            observation === 'skipped' &&
            reason?.includes(failed.occurrenceId!) &&
            !evidenceId,
        ),
      ).toBe(true);
      expect(server.calls).toEqual([{ method: 'POST', path: '/inquiries' }]);
    } else {
      const failed = validation.data.items.filter(
        ({ observation }) => observation === 'failed',
      );
      expect(
        failed.map(({ obligationId, occurrence }) => ({
          obligationId,
          occurrence,
        })),
      ).toEqual(
        scenario === 'wrong problem type'
          ? [{ obligationId: problem.obligationId, occurrence: target }]
          : [],
      );
      expect(steps.at(-1)).toMatchObject({
        occurrenceId: target.occurrenceId,
        status: 422,
      });
      expect(
        server.calls.filter(
          ({ method, path }) =>
            method === 'POST' &&
            /^\/inquiries\/[^/]+\/quotation\/commodity-orders$/.test(path),
        ),
      ).toHaveLength(1);
    }
  },
  15_000,
);

it('keeps read-only navigation at zero HTTP and preserves a real Desktop chain receipt without replay', async () => {
  const server = await observeCommodityReferenceServer();
  onTestFinished(server.close);
  const { document: model, projection, snapshot } = await commodity;
  const profiles = JSON.stringify(await loadCommodityAuthProfiles());
  const source = {
    ...snapshot,
    model,
    document: snapshot.openapi,
    contextIds: snapshot.contexts.map(({ id }) => id),
  };
  const target = { mode: 'backend', baseUrl: server.url } as const;
  const signal = new AbortController().signal;
  const [directSession, quoteSession] = await Promise.all(
    [direct, quote].map(({ flowId }) =>
      startChainSession(
        projection,
        source,
        flowId,
        target,
        signal,
        async () => profiles,
      ),
    ),
  );
  onTestFinished(async () => {
    await Promise.all([directSession!.close(), quoteSession!.close()]);
  });
  const reader = memoryReader(artifacts);
  const card = readPublishedImplementation(reader, direct);
  expect(readPublishedImplementation(reader, quote).data.sliceKey).toBe(
    card.data.sliceKey,
  );
  expect(verifyImplementationArtifacts(input, reader).data.conclusion).toBe(
    'passed',
  );
  expect(directSession!.snapshot()).toMatchObject({
    flowId: direct.flowId,
    caseReceipts: {},
  });
  expect(quoteSession!.snapshot()).toMatchObject({
    flowId: quote.flowId,
    caseReceipts: {},
  });
  expect(server.calls).toEqual([]);
  await expect(
    directSession!.invoke({
      stepRef: direct.occurrenceId,
      caseId: quoteForbidden,
    }),
  ).rejects.toThrow('Negative case does not belong to this step');
  expect(server.calls).toEqual([]);
  const executed = await directSession!.invoke({
    stepRef: direct.occurrenceId,
  });
  expect(executed.receipt).toMatchObject({
    passed: true,
    status: 201,
    body: { [totalField]: 4500 },
  });
  expect(
    brunoForSlice(artifacts, card.data.sliceKey).cases.map(
      ({ binding }) => binding.flowId,
    ),
  ).toContain(quote.flowId);
  expect(
    quoteSession!.snapshot().steps.find(({ ref }) => ref === quote.occurrenceId)
      ?.receipt,
  ).toBeUndefined();
  expect(readPublishedImplementation(reader, direct).data.sliceKey).toBe(
    card.data.sliceKey,
  );
  expect(
    directSession!
      .snapshot()
      .steps.find(({ ref }) => ref === direct.occurrenceId)?.receipt,
  ).toEqual(executed.receipt);
  expect(server.calls).toEqual([{ method: 'POST', path: '/commodity-orders' }]);
});

it.each([
  ['failed', 503],
  ['unknown', undefined],
  ['successful', 201],
] as const)(
  'records a %s signing attempt through a fresh discovery GET and never repeats it as a prerequisite',
  async (outcome, expectedStatus) => {
    const signing = (method: string, path: string) =>
      method === 'POST' &&
      /^\/inquiries\/[^/]+\/quotation\/commodity-orders$/.test(path);
    let discoveryBody: Buffer | undefined;
    const server = await observeCommodityReferenceServer(
      ({ method, path }, status, body) => {
        if (
          method === 'GET' &&
          /^\/quotations\/[^/]+$/.test(path) &&
          status === 200
        ) {
          discoveryBody ??= body;
          // A refreshed affordance can still advertise the write after it ran.
          if (body !== discoveryBody) return { status, body: discoveryBody };
        }
        if (signing(method, path) && status === 201) {
          if (outcome === 'failed') return { status: 503, body };
          if (outcome === 'unknown') return null;
        }
        return undefined;
      },
    );
    onTestFinished(server.close);
    const { document: model, projection, snapshot } = await commodity;
    const profiles = JSON.stringify(await loadCommodityAuthProfiles());
    const session = await startChainSession(
      projection,
      {
        ...snapshot,
        model,
        document: snapshot.openapi,
        contextIds: snapshot.contexts.map(({ id }) => id),
      },
      quote.flowId,
      { mode: 'backend', baseUrl: server.url },
      new AbortController().signal,
      async () => profiles,
    );
    onTestFinished(session.close);
    const stepRef = quote.occurrenceId;
    const discover = `${stepRef}#discover`;
    const bill = `${quote.flowId}#bill`;
    const prefix = session.snapshot().steps;
    for (const { ref } of prefix.slice(
      0,
      prefix.findIndex(({ ref }) => ref === stepRef),
    ))
      expect(
        (await session.invoke({ stepRef: ref, prerequisite: true })).receipt
          .passed,
        ref,
      ).toBe(true);
    const first = await session.invoke({ stepRef, prerequisite: true });
    expect(first.receipt.status).toBe(expectedStatus);
    expect(first.receipt.passed).toBe(outcome === 'successful');
    expect(
      first.snapshot.steps.find(({ ref }) => ref === stepRef)?.writeAttempted,
    ).toBe(true);
    if (first.receipt.passed) {
      for (const { ref } of prefix.slice(
        prefix.findIndex(({ ref }) => ref === stepRef) + 1,
        prefix.findIndex(({ ref }) => ref === bill) + 1,
      ))
        expect(
          (await session.invoke({ stepRef: ref })).receipt.passed,
          ref,
        ).toBe(true);
      expect(
        session.snapshot().steps.find(({ ref }) => ref === bill)?.receipt
          ?.passed,
      ).toBe(true);
    }

    const beforeRead = server.calls.length;
    const refreshed = await session.invoke({ stepRef: discover });
    expect(refreshed.receipt.passed).toBe(true);
    expect(server.calls.slice(beforeRead)).toEqual([
      { method: 'GET', path: expect.stringMatching(/^\/quotations\/[^/]+$/) },
    ]);
    const sign = refreshed.snapshot.steps.find(({ ref }) => ref === stepRef)!;
    expect(sign.url).toBeDefined();
    expect(sign.receipt).toBeUndefined();
    expect(sign.writeAttempted).toBe(true);
    const payment = refreshed.snapshot.steps.find(({ ref }) => ref === bill)!;
    expect(payment.receipt).toBeUndefined();
    expect(payment.writeAttempted).toBe(
      first.receipt.passed ? true : undefined,
    );
    const beforeReplay = server.calls.length;
    await expect(
      session.invoke({ stepRef, prerequisite: true }),
    ).rejects.toThrow('前置写入已发送');
    expect(server.calls).toHaveLength(beforeReplay);

    await session.invoke({ stepRef });
    expect(
      server.calls.filter(({ method, path }) => signing(method, path)),
    ).toHaveLength(2);
    const reset = await session.reset();
    expect(
      reset.steps.some(
        ({ receipt, writeAttempted }) => receipt || writeAttempted,
      ),
    ).toBe(false);
    expect(
      server.calls.filter(({ method, path }) => signing(method, path)),
    ).toHaveLength(2);
  },
  15_000,
);

it('resolves every occurrence of the five-step forbidden-field flow by occurrence and obligation', () => {
  const plan = validateAcceptancePlan(input.plan);
  const flowId = quoteForbidden;
  const flow = plan.data.flows.find(({ id }) => id === flowId)!;
  expect(flow.steps).toHaveLength(5);
  expect(
    flow.steps
      .filter(({ occurrenceId }) => occurrenceId.endsWith('#discover'))
      .map(({ occurrenceId }) => occurrenceId),
  ).toEqual([
    'order-from-quotation-procurement-negotiation#quote#discover',
    'order-from-quotation#sign#discover',
  ]);
  const reader = memoryReader(artifacts);
  const tool = brunoToolBindingSchema.parse(
    JSON.parse(artifacts.acceptanceFiles[brunoBindingFile]!),
  );
  for (const [index, step] of flow.steps.entries()) {
    const { occurrenceId } = step;
    const target = { flowId, occurrenceId };
    const expected = plan.data.obligations.filter(
      (item) =>
        implementationOccurrenceKey(item) ===
        implementationOccurrenceKey(target),
    );
    const live = readImplementationContext(context, target);
    const published = readPublishedImplementation(reader, target);
    const match = live.occurrence ?? live.prefixOccurrence;
    expect(match).toMatchObject(target);
    expect(published.data).toEqual(live.slice.data);
    const bruno = readBrunoSlice(tool, published.data.sliceKey)!;
    const bindings = [
      ...bruno.cases.map(({ binding }) => binding),
      ...bruno.prefixes,
    ];
    const key = implementationOccurrenceKey(target);
    const binding = bindings.find(
      (item) => implementationOccurrenceKey(item) === key,
    )!;
    expect(binding.obligationIds).toEqual(
      expected.map(({ obligationId }) => obligationId).sort(),
    );
    const command =
      tool.data.bySlice[published.data.sliceKey]!.prefixCommands[key];
    if (binding.entry.status !== 'available')
      throw new Error(`expected executable ${occurrenceId}`);
    const { folder, prefixFiles } = binding.entry;
    expect(prefixFiles).toHaveLength(index + 1);
    const targets = prefixFiles.map(
      (file) => `"$p/${file.slice(folder.length + 1)}"`,
    );
    expect(command).toBe(
      `(cd .evidence/acceptance && p=${folder} && npx @usebruno/cli run ${targets.join(' ')} --env test --bail)`,
    );
    expect(binding.entry.command).toBe(command);
    expect(
      match?.obligations.map(({ obligationId }) => obligationId).sort(),
    ).toEqual(expected.map(({ obligationId }) => obligationId).sort());
    expect(expected.length).toBeGreaterThan(0);
    for (const { obligationId } of expected) {
      const byObligation = { obligationId };
      expect(
        lookupImplementationSlices(artifacts.manifest, byObligation).map(
          ({ sliceKey }) => sliceKey,
        ),
      ).toEqual([published.data.sliceKey]);
      const selected = readImplementationContext(context, byObligation);
      expect(selected.occurrence ?? selected.prefixOccurrence).toMatchObject(
        target,
      );
    }
    for (const { obligationId } of [expected[0]!, expected.at(-1)!])
      expect(
        readPublishedImplementation(reader, { obligationId }).data,
      ).toEqual(published.data);
    const nonexistent = {
      obligationId: acceptanceObligationId(flowId, occurrenceId, {
        kind: 'json-equal',
        target: '$["missing/key"]',
      }),
    };
    expect(lookupImplementationSlices(artifacts.manifest, nonexistent)).toEqual(
      [],
    );
    expect(() => readPublishedImplementation(reader, nonexistent)).toThrow(
      'IMPLEMENTATION_MANIFEST_TARGET',
    );
    expect(() => readImplementationContext(context, nonexistent)).toThrow(
      'SLICE_TARGET',
    );
  }
});

it('keeps the lab-testing manifest compact and rejects a step indexed under the wrong card', async () => {
  const {
    document: model,
    projection,
    snapshot: delivery,
    deliveryPolicy,
  } = await loadExample('lab-testing-commission');
  const plan = buildAcceptancePlan(
    model,
    projection,
    { kind: 'workspace' },
    deliveryPolicy,
  );
  const labInput = { model, delivery, plan };
  const output = projectImplementationArtifacts(labInput);
  expect(Buffer.byteLength(output.files['manifest.json']!)).toBeLessThan(
    500_000,
  );
  const reader = memoryReader(output);
  const reads: string[] = [];
  expect(
    verifyImplementationArtifacts(labInput, {
      ...reader,
      readImplementation(file) {
        reads.push(file);
        return reader.readImplementation(file);
      },
    }).data,
  ).toMatchObject({ conclusion: 'passed', findings: [] });
  expect(reads.sort()).toEqual(Object.keys(output.files).sort());
  const manifest = structuredClone(output.manifest);
  const { flows, occurrenceIds } = manifest.data.occurrenceIndex;
  const multiSlice = flows.find(
    ({ steps }) => new Set(steps.map(([, slice]) => slice)).size > 1,
  )!;
  const [first, second] = multiSlice.steps;
  const other = multiSlice.steps.find(([, slice]) => slice !== first![1])!;
  expect(second).toBeDefined();
  first![1] = other[1];
  first![3] = other[3];
  expect(() =>
    readPublishedImplementation(
      memoryReader({
        ...output,
        files: {
          ...output.files,
          'manifest.json': prettyCanonicalJson(manifest),
        },
      }),
      {
        flowId: multiSlice.id,
        occurrenceId: occurrenceIds[first![0]]!,
      },
    ),
  ).toThrow('IMPLEMENTATION_ASSET_IDENTITY');
}, 15_000);

it('honors API-root exposure in live and publication projections', async () => {
  const fixture = await loadExample('commodity-rfp');
  const policy = {
    ...fixture.deliveryPolicy,
    hypermedia: { ...fixture.deliveryPolicy.hypermedia, exposeApiRoot: false },
  };
  const { delivery, value } = buildDeliveryWithExamples(
    fixture.document,
    { policy },
    (candidate) => {
      const value = projectAcceptanceTests(
        fixture.document,
        candidate.routes,
        undefined,
        candidate.openapi,
        {
          delivery: candidate,
          execution: {
            auth: policy.auth,
            acceptance: fixture.projection.execution.acceptance,
          },
        },
      );
      return { value, includeExample: projectCompiledExample(value) };
    },
  );
  const plan = buildAcceptancePlan(
    fixture.document,
    value,
    { kind: 'workspace' },
    policy,
  );
  const live = buildImplementationContext({
    model: fixture.document,
    delivery,
    plan,
  });
  const publication = projectImplementationArtifacts({
    model: fixture.document,
    delivery,
    plan,
  });
  expect(live.excludedOperations).toEqual([]);
  expect(publication.manifest.data.excludedOperations).toEqual([]);
  expect(
    live.slices
      .flatMap(({ data }) => data.operations)
      .some(({ path }) => path === '/'),
  ).toBe(false);
}, 15_000);

it('carries a concrete house fixture through the preflight read into the brief', async () => {
  const root = fileURLToPath(
    new URL('../../../../examples/home-renovation', import.meta.url),
  );
  const { document: model, issues } = await readModelDirectory(
    `${root}/.evidence/model`,
  );
  expect(issues).toEqual([]);
  const { delivery: policy, acceptance } = resolveWorkspaceConfig(
    readWorkspaceConfig(root),
  );
  const { delivery, plan } = compileEditedModel(
    model,
    { auth: policy.auth, acceptance },
    policy,
  );
  const local = buildImplementationContext({ model, delivery, plan });
  const flowId = 'design-bidding';
  const house = readImplementationContext(local, {
    flowId,
    occurrenceId: 'design-bidding#read-house',
  }).occurrence!;
  const brief = readImplementationContext(local, {
    flowId,
    occurrenceId: 'design-bidding#open-brief',
  }).occurrence!;
  expect(house.step.dependencies).toEqual([]);
  expect(house.seeds).toMatchObject([
    {
      ref: house.occurrenceId,
      instanceId: 'house-wutong-18',
    },
  ]);
  expect(house.seeds[0]!.captures).toEqual({});
  expect(Object.values(house.step.captures)).toContain('$.id');
  expect(brief.seeds).toEqual(house.seeds);
  expect(brief.dependsOn).toEqual([]);
});

it('publishes the source-defined chapter POST without an authored operation or fabricated obligation', async () => {
  const root = exampleRoot('column-subscription');
  const { document, issues } = await readModelDirectory(
    `${root}/.evidence/model`,
  );
  expect(issues).toEqual([]);
  const { delivery: policy, acceptance } = resolveWorkspaceConfig(
    readWorkspaceConfig(root),
  );
  const chapterRef = '1cf8db91-ce91-5b3e-9972-f491fb8b9e31';
  const model = {
    ...document,
    domainStories: [],
    journeys: document.journeys.filter(
      ({ id }) => id !== 'journey-subscribe-third-party',
    ),
    readStories: document.readStories.filter(
      ({ prerequisites }) =>
        !prerequisites?.some(
          ({ storyId }) => storyId === 'journey-subscribe-third-party',
        ),
    ),
  };
  const { delivery, plan } = compileEditedModel(
    model,
    { auth: policy.auth, acceptance },
    policy,
  );
  const routeId = `route.create.${chapterRef}`;
  const chapter = buildDeliveryRoutes(model).find(({ id }) => id === routeId)!;
  expect(chapter).toMatchObject({
    method: 'POST',
    purpose: 'create',
    domainWrite: { requiresIfMatch: true },
  });
  expect(delivery.routes.some(({ id }) => id === routeId)).toBe(false);
  expect(
    plan.data.flows
      .flatMap(({ steps }) => steps)
      .some(({ route }) => route.id === routeId),
  ).toBe(false);
  const chapterApi = buildDeliveryContract(model, [chapter]);
  const snapshot = {
    ...delivery,
    routes: [...delivery.routes, chapter],
    openapi: {
      ...delivery.openapi,
      paths: {
        ...delivery.openapi.paths,
        [chapter.path]: {
          ...delivery.openapi.paths[chapter.path],
          post: chapterApi.paths[chapter.path]!.post,
        },
      },
      components: {
        ...delivery.openapi.components,
        schemas: {
          ...chapterApi.components.schemas,
          ...delivery.openapi.components.schemas,
        },
      },
    },
  };
  const request = { model, delivery: snapshot, plan };
  const output = projectImplementationArtifacts(request);
  const target = { operationId: chapter.operationId };
  const { slice } = readImplementationContext(output.context, target);
  expect(slice.data).toMatchObject({
    cases: [],
    derivedPrefixes: [],
    operations: [
      {
        method: 'POST',
        routeId,
        status: 'unexercised',
        pointer: expect.stringMatching(/\/post$/),
        activatedByStories: [],
      },
    ],
    coverage: {
      status: 'unexercised',
      unexercisedRouteIds: [routeId],
      reason: expect.any(String),
    },
  });
  expect(slice.data).not.toHaveProperty('firstCase');
  const { tasks, gaps } = output.context.implementationPlan.data;
  const gap = expect.objectContaining({
    kind: 'uncompiled',
    refs: [slice.data.sliceKey, routeId],
  });
  expect(gaps).toContainEqual(gap);
  expect(
    tasks.find(
      (task) =>
        task.sliceKey === slice.data.sliceKey &&
        task.responsibility === 'verification',
    ),
  ).toMatchObject({
    obligationRefs: [],
    gaps: expect.arrayContaining([gap]),
  });
  const reader = memoryReader(output);
  const card = readPublishedImplementation(reader, target);
  expect(card.data).toEqual(slice.data);
  const bruno = brunoForSlice(output, card.data.sliceKey);
  expect(bruno).toMatchObject({ cases: [], noEntryReason: expect.any(String) });
  expect(bruno).not.toHaveProperty('firstEntry');
  expect(verifyImplementationArtifacts(request, reader).data.findings).toEqual(
    [],
  );
}, 90_000);

it('enumerates independent reads, seed-based domain stories and optional non-POST writes', async () => {
  const fixture = await loadExample('column-subscription');
  const model = fixture.document;
  const plan = buildAcceptancePlan(
    model,
    fixture.projection,
    { kind: 'workspace' },
    fixture.deliveryPolicy,
  );
  const projected = new Set(fixture.snapshot.routes.map(({ id }) => id));
  // Expose one real optional aggregate operation without adding a new journey.
  const optional = buildDeliveryRoutes(model).find(
    ({ id, method, domainWrite }) =>
      domainWrite && method === 'PUT' && !projected.has(id),
  )!;
  const optionalApi = buildDeliveryContract(model, [optional]);
  const { openapi } = fixture.snapshot;
  const delivery = {
    ...fixture.snapshot,
    routes: [...fixture.snapshot.routes, optional],
    openapi: {
      ...openapi,
      paths: {
        ...openapi.paths,
        [optional.path]: {
          ...openapi.paths[optional.path],
          put: optionalApi.paths[optional.path]!.put,
        },
      },
      components: {
        ...openapi.components,
        schemas: {
          ...optionalApi.components.schemas,
          ...openapi.components.schemas,
        },
      },
    },
  };
  const local = buildImplementationContext({ model, delivery, plan });
  const subscribe = readImplementationContext(local, {
    flowId: 'journey-subscribe-third-party',
    occurrenceId: 'subscribe-core#subscribe-1',
  }).occurrence!;
  const publish = readImplementationContext(local, {
    flowId: 'column-lifecycle',
    occurrenceId: 'column-lifecycle#publish',
  }).slice.data.sliceKey;
  expect(subscribe.dependsOn).toContain(publish);
  expect(subscribe.seeds).not.toContainEqual(
    expect.objectContaining({ ref: 'subscribe-core#register-column' }),
  );
  expect(local.domainResources.seeds.length).toBeGreaterThan(0);
  expect(local.domainResources.reads.length).toBeGreaterThan(0);
  for (const read of local.domainResources.reads) {
    const { slice } = readImplementationContext(local, {
      operationId: read.operationId,
    });
    expect(slice.data.identity.kind).toBe('read');
    expect(slice.data.sliceKey).toBe(read.sliceKey);
  }
  const all = local.slices.flatMap(({ data }) => data.operations);
  expect(all.map(({ routeId }) => routeId).sort()).toEqual(
    delivery.routes.map(({ id }) => id).sort(),
  );
  expect(
    all.some(
      ({ method }) =>
        method === 'PATCH' || method === 'PUT' || method === 'DELETE',
    ),
  ).toBe(true);
  expect(
    all.some(
      ({ method, status }) =>
        method !== 'GET' && method !== 'POST' && status === 'unexercised',
    ),
  ).toBe(true);
  expect(
    local.slices
      .flatMap(({ data }) => data.cases)
      .some(({ seeds }) => seeds.length > 0),
  ).toBe(true);
  const output = projectImplementationArtifacts({ model, delivery, plan });
  const chapterSlice = readImplementationContext(local, {
    flowId: 'column-lifecycle',
    occurrenceId: 'column-lifecycle#chapter',
  }).slice;
  const chapterCard = readPublishedImplementation(memoryReader(output), {
    sliceKey: chapterSlice.data.sliceKey,
  });
  const bruno = brunoForSlice(output, chapterCard.data.sliceKey);
  const chapterDetails = bruno.cases.find(
    ({ binding }) =>
      binding.flowId === 'column-lifecycle' &&
      binding.occurrenceId === 'column-lifecycle#chapter',
  )!;
  const temporaryDetails = bruno.cases.find(
    ({ binding }) =>
      binding.flowId === 'column-lifecycle' &&
      binding.occurrenceId === 'column-lifecycle#chapter-temp',
  )!;
  expect(chapterDetails.detailReads).toContainEqual(
    expect.objectContaining({
      occurrenceId: 'column-lifecycle#verify-chapter',
    }),
  );
  expect(temporaryDetails.detailReads).not.toContainEqual(
    expect.objectContaining({
      occurrenceId: 'column-lifecycle#verify-chapter',
    }),
  );
  const chapterRouteId = chapterDetails.binding.routeId;
  const chapterFlow = plan.data.flows.find(
    ({ id }) => id === 'column-lifecycle',
  )!;
  const chapterIndex = chapterFlow.steps.findIndex(
    ({ occurrenceId }) => occurrenceId === 'column-lifecycle#chapter',
  );
  const chapterWrite = chapterFlow.steps[chapterIndex]!;
  const detail = chapterFlow.steps.find(
    ({ occurrenceId }) => occurrenceId === 'column-lifecycle#verify-chapter',
  )!;
  const detailRoute = chapterSlice.data.operations.find(
    ({ routeId }) => routeId === chapterRouteId,
  )!;
  const overwrite = {
    ...detail,
    occurrenceId: 'overwritten-capture',
    captures: chapterWrite.captures,
  };
  expect([
    ...implementationDetailOccurrences(
      [chapterWrite, overwrite, detail],
      0,
      detailRoute,
    ),
  ]).toEqual(['overwritten-capture']);
  const [parentParameter] = Object.entries(
    detail.route.parameterEntityRefs,
  ).find(([, owner]) => owner !== chapterWrite.route.entityRef)!;
  const otherParent = {
    ...detail,
    occurrenceId: 'different-parent',
    parameters: {
      ...detail.parameters,
      [parentParameter]: 'other-parent-capture',
    },
  };
  expect([
    ...implementationDetailOccurrences(
      [chapterWrite, otherParent, detail],
      0,
      detailRoute,
    ),
  ]).toEqual([detail.occurrenceId]);
  expect(Buffer.byteLength(output.files['manifest.json']!)).toBeLessThan(
    2_250_000,
  );
  const prefixSlice = local.slices.find(
    ({ data }) => data.derivedPrefixes.length > 0,
  )!;
  const prefixCard = readPublishedImplementation(memoryReader(output), {
    sliceKey: prefixSlice.data.sliceKey,
  });
  expect(prefixCard.data.derivedPrefixes.length).toBeGreaterThan(0);
  expect(
    new Set(
      prefixCard.data.derivedPrefixes.flatMap(({ checkRefs }) => checkRefs),
    ),
  ).toEqual(new Set(prefixCard.data.prefixChecks.map((_, index) => index)));
  const prefixes = Map.groupBy(
    local.slices.flatMap(({ data }) => data.derivedPrefixes),
    ({ flowId }) => flowId,
  );
  for (const origin of ['derived', 'rule_counterexample'] as const) {
    const flow = plan.data.flows.find(
      ({ id, origin: candidate }) => candidate === origin && prefixes.has(id),
    );
    expect(flow).toBeDefined();
    const prefix = prefixes.get(flow!.id)![0]!;
    const { flowId, occurrenceId, failureOccurrenceId } = prefix;
    const byOccurrence = readPublishedImplementation(memoryReader(output), {
      flowId,
      occurrenceId,
    });
    const { obligationId } = implementationPrefixObligations(
      byOccurrence.data,
      prefix,
    )[0]!;
    expect(
      readImplementationContext(local, { obligationId }).prefixOccurrence,
    ).toMatchObject({ flowId, occurrenceId, failureOccurrenceId });
    expect(
      lookupImplementationSlices(output.manifest, { obligationId }).map(
        ({ sliceKey }) => sliceKey,
      ),
    ).toEqual([byOccurrence.data.sliceKey]);
    expect(
      readPublishedImplementation(memoryReader(output), { obligationId }).data,
    ).toEqual(byOccurrence.data);
  }
  const unexecuted = output.manifest.data.slices.find(({ operations }) =>
    operations.some(
      ({ method, status }) =>
        method !== 'GET' && method !== 'POST' && status === 'unexercised',
    ),
  )!;
  const available = readPublishedImplementation(memoryReader(output), {
    sliceKey: unexecuted.sliceKey,
  });
  expect(brunoForSlice(output, available.data.sliceKey)).toMatchObject({
    noEntryReason: expect.any(String),
    cases: [],
  });
}, 90_000);

it('rejects rebinding a negative to a repeated occurrence of the same operation and author offline', () => {
  const manifest = structuredClone(artifacts.manifest);
  for (const entry of manifest.data.slices) {
    const card = validateImplementationSlice(
      JSON.parse(artifacts.files[entry.file]!),
    );
    const { cases } = card.data;
    const authored = cases.filter(({ origin }) => origin === 'authored');
    for (const probe of cases) {
      if (!probe.derivation || !probe.negativeOf) continue;
      const original = authored.find(
        (item) =>
          implementationOccurrenceKey(item) ===
          implementationOccurrenceKey(probe.negativeOf!),
      );
      if (!original || original.step.route.id !== probe.step.route.id) continue;
      const other = authored.find(
        (item) =>
          item !== original &&
          item.flowId === original.flowId &&
          item.step.route.id === original.step.route.id,
      );
      if (!other) continue;

      // Make the authored provenance identical across the two executions while
      // keeping the indexed derivation source tied to the original occurrence.
      other.step.provenance = original.step.provenance;
      const target = { flowId: other.flowId, occurrenceId: other.occurrenceId };
      const read = () => {
        card.source.contentDigest = implementationSemanticDigest(
          card.data,
          card.source.policyDigest,
        );
        entry.semanticDigest = card.source.contentDigest;
        const bytes = `${compactCanonicalJson(card)}\n`;
        entry.byteDigest = implementationByteDigest(bytes);
        entry.verificationDigest = implementationVerificationDigest(card);
        return readPublishedImplementation(
          {
            readImplementation: (file) => {
              if (file === 'manifest.json')
                return compactCanonicalJson(manifest);
              expect(file).toBe(entry.file);
              return bytes;
            },
          },
          target,
        );
      };
      expect(read().data.sliceKey).toBe(entry.sliceKey);
      probe.negativeOf = target;
      probe.derivation.sourceStepRef = target.occurrenceId;
      expect(read).toThrow('SLICE_NEGATIVE_SOURCE');
      return;
    }
  }
  throw new Error(
    'Expected a negative for a repeated authored operation in the purchase fixture',
  );
});

it('supports repeated operation instances, stable case-safe keys, and real dependency cycles only', () => {
  const cases = context.slices.flatMap(({ data }) =>
    data.cases.filter(({ origin }) => origin === 'authored'),
  );
  const repeated = [
    ...Map.groupBy(cases, ({ flowId, step }) =>
      JSON.stringify([flowId, step.route.id]),
    ).values(),
  ].find((group) => group.length > 1)!;
  expect(repeated.map(({ occurrenceId }) => occurrenceId)).toEqual([
    ...new Set(repeated.map(({ occurrenceId }) => occurrenceId)),
  ]);
  const binding = projectBrunoImplementation(input.plan, input.delivery).data
    .binding;
  const repeatedFiles = repeated.map(({ flowId, occurrenceId }) => {
    const flow = binding.data.flows.find((item) => item.flowId === flowId)!;
    const step = flow.steps.find((item) => item.occurrenceId === occurrenceId)!;
    if (flow.entry.status !== 'available' || step.requestCount === undefined)
      throw new Error(`expected executable ${occurrenceId}`);
    return flow.entry.requestFiles[step.requestCount - 1];
  });
  expect(new Set(repeatedFiles).size).toBe(repeated.length);
  const key = (capabilityRef: string) =>
    implementationSliceKey({ contextRef: 'CON', capabilityRef, kind: 'write' });
  expect(key('../CON')).toMatch(/^cap-[a-z0-9-]+-[0-9a-f]{64}$/);
  expect(key('../CON')).not.toBe(key('../con'));
  expect(key('../CON')).not.toBe(key('..\\CON'));
  const batches = implementationBatches(
    new Map([
      ['c', ['b']],
      ['b', ['a']],
      ['a', ['b', 'seed']],
      ['seed', []],
    ]),
  );
  expect(batches.map(({ sliceKeys }) => sliceKeys)).toEqual([
    ['seed'],
    ['a', 'b'],
    ['c'],
  ]);
  expect(batches.slice(1).map(({ dependsOn }) => dependsOn)).toEqual([
    [batches[0]!.id],
    [batches[1]!.id],
  ]);
  expect(() =>
    implementationBatches(new Map([['card', ['unresolved']]])),
  ).toThrow('SLICE_DEPENDENCY');
});

it('requires portable model-relative source paths in both runtime and wire schemas', () => {
  const wire = new Ajv2020({ strict: false, validateFormats: false }).compile(
    generateContractSchema(
      'implementation-manifest',
      implementationManifestSchema,
    ),
  );
  const check = (file: string, valid: boolean) => {
    const source = { file, pointer: '#' };
    const manifest = structuredClone(artifacts.manifest);
    manifest.data.rules[0]!.source = source;
    expect(
      implementationSourceLocationSchema.safeParse(source).success,
      file,
    ).toBe(valid);
    expect(wire(manifest), file).toBe(valid);
  };
  for (const file of [
    'rules/定价/order-total.json',
    'rules/pricing/order total.json',
    'rules/定价/order total.json',
  ])
    check(file, true);
  for (const file of [
    '/rules/order-total.json',
    'C:/rules/order-total.json',
    'rules/../order-total.json',
    'rules/./order-total.json',
    'rules//order-total.json',
    'rules\\order-total.json',
    'rules/file.json:stream.json',
    'rules/file\u0000.json',
    'rules/order-total.json\n',
    'rules/order-total.json.bak',
  ])
    check(file, false);
});

it('cross-validates the current wire schemas and rejects structurally bad samples', () => {
  const manifest = artifacts.manifest;
  const { slice: live } = readImplementationContext(context, direct);
  const slice = validateImplementationSlice(
    JSON.parse(artifacts.files[`slices/${live.data.sliceKey}.json`]!),
  );
  expect(slice).toEqual(live);
  const samples = [
    [
      generateContractSchema('implementation-slice', implementationSliceSchema),
      slice,
      '../../../evidence-acceptance-compiler/schemas/implementation-slice.schema.json',
    ],
    [
      generateContractSchema(
        'implementation-manifest',
        implementationManifestSchema,
      ),
      manifest,
      '../../schemas/implementation-manifest.schema.json',
    ],
    [
      generateContractSchema('bruno-tool-binding', brunoToolBindingSchema),
      JSON.parse(artifacts.acceptanceFiles[brunoBindingFile]!),
      '../../schemas/bruno-tool-binding.schema.json',
    ],
    [
      generateContractSchema('implementation-protocol', protocolSchema),
      JSON.parse(artifacts.files['protocol.json']!),
      '../../schemas/implementation-protocol.schema.json',
    ],
    [
      generateContractSchema(
        'implementation-domain-resources',
        domainResourcesSchema,
      ),
      JSON.parse(artifacts.files['domain-resources.json']!),
      '../../schemas/implementation-domain-resources.schema.json',
    ],
    [
      generateContractSchema('implementation-triage', triageSchema),
      JSON.parse(artifacts.files['triage.json']!),
      '../../schemas/implementation-triage.schema.json',
    ],
  ] as const;
  for (const [schema, sample, path] of samples) {
    expect(
      JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')),
    ).toEqual(schema);
    expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
    const validate = new Ajv2020({
      strict: false,
      validateFormats: false,
    }).compile(schema);
    const persisted = JSON.parse(prettyCanonicalJson(sample));
    expect(validate(persisted), JSON.stringify(validate.errors)).toBe(true);
    expect(validate({ ...persisted, schemaVersion: 99 })).toBe(false);
    if (persisted.kind === 'ImplementationManifest') {
      const projected = {
        ...persisted,
        data: {
          ...persisted.data,
          openApiBase: 'model-projection',
          openApi: { byteDigest: persisted.data.openApi.byteDigest },
        },
      };
      expect(validate(projected)).toBe(true);
      expect(validateImplementationManifest(projected)).toEqual(projected);
      expect(
        validate({
          ...projected,
          data: { ...projected.data, openApi: persisted.data.openApi },
        }),
      ).toBe(false);
      expect(
        validate({
          ...persisted,
          data: { ...persisted.data, openApi: projected.data.openApi },
        }),
      ).toBe(false);
      const { negativeSources: _negativeSources, ...occurrenceIndex } =
        persisted.data.occurrenceIndex;
      expect(
        validate({
          ...persisted,
          data: { ...persisted.data, occurrenceIndex },
        }),
      ).toBe(false);
    }
    expect(
      validate({
        ...persisted,
        source: { ...persisted.source, token: 'unsafe' },
      }),
    ).toBe(false);
  }
  expect(() =>
    validateImplementationSlice({ ...slice, schemaVersion: 1 }),
  ).toThrow('SLICE_SHAPE');
  expect(() =>
    validateImplementationSlice({
      ...slice,
      data: { ...slice.data, rules: new Map() },
    }),
  ).toThrow('SLICE_SHAPE');
  expect(() =>
    validateImplementationManifest({ ...manifest, unexpected: 1 }),
  ).toThrow('IMPLEMENTATION_MANIFEST_SHAPE');
  expect(() =>
    validateImplementationManifest({ ...manifest, schemaVersion: 1 }),
  ).toThrow('IMPLEMENTATION_MANIFEST_SHAPE');
  expect(() =>
    validateImplementationManifest({
      ...manifest,
      data: { ...manifest.data, sliceVersion: 1 },
    }),
  ).toThrow('IMPLEMENTATION_MANIFEST_SHAPE');
  const { negativeSources: _negativeSources, ...occurrenceIndex } =
    manifest.data.occurrenceIndex;
  expect(() =>
    validateImplementationManifest({
      ...manifest,
      data: { ...manifest.data, occurrenceIndex },
    }),
  ).toThrow('IMPLEMENTATION_MANIFEST_SHAPE');
  expect(() =>
    validateImplementationSlice({ ...slice, bindings: { bruno: {} } }),
  ).toThrow('SLICE_SHAPE');
  const protocol = JSON.parse(artifacts.files['protocol.json']!);
  expect(
    protocol.data.pipelineOrder.map(({ check }: { check: string }) => check),
  ).toEqual([
    'route_match',
    'role_auth',
    'forbidden_fields',
    'schema_validation',
    'parent_and_state',
    'rules_and_capabilities',
  ]);
  expect(
    JSON.parse(artifacts.files['triage.json']!).data.cases.map(
      ({ id }: { id: string }) => id,
    ),
  ).toContain('zero-requests-executed');
});

it.each([false, true])(
  'rejects the absent Bruno mapping even with a refreshed product inventory (%s)',
  (removeFromInventory) => {
    const { slice } = readImplementationContext(context, direct);
    const manifest = structuredClone(artifacts.manifest);
    const product = manifest.data.products[brunoProduct]!;
    expect(product.files[brunoBindingFile]).toBe(
      implementationByteDigest(artifacts.acceptanceFiles[brunoBindingFile]!),
    );
    expect(artifacts.files[brunoBindingFile]).toBeUndefined();
    if (removeFromInventory) delete product.files[brunoBindingFile];
    const files = {
      ...artifacts.files,
      'manifest.json': prettyCanonicalJson(manifest),
    };
    const acceptanceFiles = { ...artifacts.acceptanceFiles };
    delete acceptanceFiles[brunoBindingFile];
    const reader = memoryReader({
      ...artifacts,
      manifest,
      files,
      acceptanceFiles,
    });
    expect(readPublishedImplementation(reader, direct)).toEqual(slice);
    expect(verifyImplementationArtifacts(input, reader).data).toMatchObject({
      conclusion: 'failed',
      findings: expect.arrayContaining([
        expect.objectContaining({
          file: brunoBindingFile,
          code: 'IMPLEMENTATION_ASSET_MISSING',
        }),
      ]),
    });
  },
  15_000,
);

it('rejects wrong precise reference, wrong tool instance, reordered prefix and a missing card even with refreshed digests', () => {
  const reader = memoryReader(artifacts);
  expect(verifyImplementationArtifacts(input, reader).data).toMatchObject({
    conclusion: 'passed',
    findings: [],
  });
  const card = readPublishedImplementation(reader, direct);
  const slice = structuredClone(card);
  slice.data.operations[0]!.pointer = slice.data.operations[1]!.pointer;
  slice.source.contentDigest = implementationSemanticDigest(
    slice.data,
    slice.source.policyDigest,
  );
  expect(() => validateImplementationSlice(slice)).toThrow('SLICE_OPENAPI_REF');
  const plan = validateAcceptancePlan(input.plan);
  const rawBinding = JSON.parse(artifacts.acceptanceFiles[brunoBindingFile]!);
  const binding = validateBrunoToolBinding(
    rawBinding,
    plan,
    input.delivery,
    context,
  );
  expect(binding).toEqual(
    projectBrunoImplementation(plan, input.delivery, undefined, context).data
      .binding,
  );
  const bad = structuredClone(binding);
  const source = bad.data.flows.find(({ flowId }) => flowId === direct.flowId)!;
  const target = bad.data.flows.find(({ flowId }) => flowId === quote.flowId)!;
  const original = target.entry;
  target.entry = source.entry;
  expect(() => validateBrunoToolBinding(bad, plan, input.delivery)).toThrow(
    'BRUNO_BINDING_OCCURRENCE',
  );
  target.entry = original;
  if (target.entry.status !== 'available')
    throw new Error('expected executable quote');
  expect(target.entry.requestFiles.length).toBeGreaterThan(1);
  const prefix = `${target.entry.folder}/${target.entry.requestFiles[0]}`;
  const missingPrefix = verifyImplementationArtifacts(input, {
    ...reader,
    readAcceptance: (file) =>
      file === prefix ? undefined : reader.readAcceptance(file),
  });
  expect(missingPrefix.data.findings).toContainEqual(
    expect.objectContaining({
      file: prefix,
      code: 'IMPLEMENTATION_ASSET_MISSING',
    }),
  );
  target.entry.requestFiles.reverse();
  expect(() => validateBrunoToolBinding(bad, plan, input.delivery)).toThrow(
    'BRUNO_BINDING_OCCURRENCE',
  );

  const manifest = structuredClone(artifacts.manifest);
  const entry = manifest.data.slices.find(
    ({ sliceKey }) => sliceKey === card.data.sliceKey,
  )!;
  for (const corruption of ['reordered', 'wrong folder', 'repeated target']) {
    const wrongBinding = structuredClone(binding);
    const wrong = wrongBinding.data.flows.find(
      ({ flowId }) => flowId === target.flowId,
    )!;
    if (wrong.entry.status !== 'available')
      throw new Error('expected executable flow');
    const { requestFiles } = wrong.entry;
    expect(requestFiles.length).toBeGreaterThan(1);
    if (corruption === 'reordered') {
      [requestFiles[0], requestFiles[1]] = [requestFiles[1]!, requestFiles[0]!];
    } else if (corruption === 'wrong folder') {
      const other = binding.data.flows.find(
        (flow) =>
          flow.flowId !== target.flowId &&
          flow.entry.status === 'available' &&
          flow.entry.requestFiles.length >= requestFiles.length,
      )!.entry;
      if (other.status !== 'available')
        throw new Error('expected a second executable flow');
      wrong.entry = {
        ...other,
        requestFiles: other.requestFiles.slice(0, requestFiles.length),
      };
    } else {
      requestFiles[requestFiles.length - 1] = requestFiles[0]!;
    }
    const changed = withBrunoMapping(artifacts, wrongBinding);
    const reader = memoryReader(changed);
    expect(readPublishedImplementation(reader, direct), corruption).toEqual(
      card,
    );
    const result = verifyImplementationArtifacts(input, reader).data;
    expect(result.conclusion, corruption).toBe('failed');
    expect(result.findings, corruption).toContainEqual(
      expect.objectContaining({
        file: brunoBindingFile,
        code: 'IMPLEMENTATION_ASSET_IDENTITY',
      }),
    );
    expect(result.findings, corruption).not.toContainEqual(
      expect.objectContaining({ code: 'IMPLEMENTATION_ASSET_BYTES' }),
    );
  }
  const files = { ...artifacts.files };
  delete files[entry.file];
  manifest.data.slices = manifest.data.slices.filter(
    ({ sliceKey }) => sliceKey !== entry.sliceKey,
  );
  files['manifest.json'] = prettyCanonicalJson(manifest);
  expect(
    verifyImplementationArtifacts(input, memoryReader({ ...artifacts, files }))
      .data.findings,
  ).toContainEqual(
    expect.objectContaining({
      file: entry.file,
      code: 'IMPLEMENTATION_ASSET_MISSING',
    }),
  );
}, 60_000);

it('keeps recursive OpenAPI excerpts finite and rejects a reference to the wrong document or fragment', () => {
  const schema = {
    type: 'object',
    properties: { self: { $ref: '#/components/schemas/tree' } },
    examples: [{ $ref: 'literal data' }],
  };
  const operation = {
    operationId: 'tree',
    responses: {
      '200': {
        content: {
          'application/json': { schema: { $ref: '#/components/schemas/tree' } },
        },
      },
    },
  };
  const document = {
    paths: { '/trees/{id}': { get: operation } },
    components: { schemas: { tree: schema } },
  };
  const target = { path: '/trees/{id}', method: 'GET', operationId: 'tree' };
  expect(excerptOpenApiOperation(document, target)).toMatchObject({
    pointer: '#/paths/~1trees~1%7Bid%7D/get',
    references: { '#/components/schemas/tree': schema },
  });
  schema.properties.self.$ref = '#/components/schemas/tree/properties/missing';
  expect(() => excerptOpenApiOperation(document, target)).toThrow(
    'SLICE_OPENAPI_REF',
  );
  schema.properties.self.$ref = './schema.json#/tree';
  expect(() => excerptOpenApiOperation(document, target)).toThrow(
    'SLICE_OPENAPI_REF',
  );
});

it('keeps a rule edit local and computes the same impact through live and published readers', async () => {
  const fixture = await loadExample('commodity-rfp');
  const model = structuredClone(fixture.document);
  model.rules.find(({ id }) => id === 'rule.order-total')!.description +=
    ' Use the agreed unit price for the receipt calculation.';
  const { delivery, plan } = compileEditedModel(
    model,
    fixture.projection.execution,
    fixture.deliveryPolicy,
  );
  const current = buildImplementationContext({ model, delivery, plan });
  const currentArtifacts = projectImplementationArtifacts({
    model,
    delivery,
    plan,
  });
  const sign = readImplementationContext(context, direct).slice.data.sliceKey;
  const live = compareImplementationImpact(context, current);
  const published = compareImplementationImpact(
    artifacts.manifest,
    currentArtifacts.manifest,
  );
  if (live.status !== 'comparable' || published.status !== 'comparable')
    throw new Error('expected comparable snapshots');
  expect(live.direct).toContainEqual({
    sliceKey: sign,
    reason: 'semantic-change',
  });
  expect(published.direct).toEqual(live.direct);
  expect(published.dependents).toEqual(live.dependents);
  expect(published.affectedTaskIds).toEqual(live.affectedTaskIds);
  expect(live.affectedTaskIds).toEqual(
    expect.arrayContaining(
      context.implementationPlan.data.tasks
        .filter(({ sliceKey }) => sliceKey === sign)
        .map(({ taskId }) => taskId),
    ),
  );
  const unrelated = context.slices.find(
    ({ data }) =>
      data.identity.kind === 'read' &&
      !data.rules.some(({ id }) => id === 'rule.order-total') &&
      !data.dependsOn.includes(sign),
  )!;
  expect(
    current.slices.find(({ data }) => data.sliceKey === unrelated.data.sliceKey)
      ?.source.contentDigest,
  ).toBe(unrelated.source.contentDigest);
});

it('rejects incompatible impact inputs on either side of live and published comparisons', () => {
  const { manifest } = artifacts;
  const oldManifest = structuredClone(manifest);
  Reflect.set(oldManifest, 'schemaVersion', 1);
  oldManifest.data.slices[0]!.semanticDigest =
    oldManifest.data.slices[1]!.semanticDigest;
  const wrongSliceContract = structuredClone(manifest);
  Reflect.set(wrongSliceContract.data, 'sliceVersion', 1);
  const oldContext = { ...context, slices: [] };
  Reflect.set(oldContext, 'sliceVersion', 1);
  const mixedContext = {
    ...context,
    slices: [structuredClone(context.slices[0]!)],
  };
  Reflect.set(mixedContext.slices[0]!, 'schemaVersion', 1);
  const alienManifest = {
    ...manifest,
    source: { ...manifest.source, modelId: 'unrelated-model' },
  };
  for (const current of [context, manifest]) {
    for (const incompatible of [
      oldManifest,
      wrongSliceContract,
      oldContext,
      mixedContext,
      alienManifest,
    ]) {
      expect(compareImplementationImpact(incompatible, current).status).toBe(
        'unknown',
      );
      expect(compareImplementationImpact(current, incompatible).status).toBe(
        'unknown',
      );
    }
  }
  expect(compareImplementationImpact(context, manifest)).toMatchObject({
    status: 'comparable',
    direct: [],
  });
  expect(compareImplementationImpact(manifest, context)).toMatchObject({
    status: 'comparable',
    direct: [],
  });
});

it('tracks a request-only OpenAPI change without changing unrelated operational identity', () => {
  const openapi = structuredClone(input.delivery.openapi);
  const sign = openapi.paths['/commodity-orders']!.post!;
  sign.requestBody = {
    ...sign.requestBody!,
    description: 'Supply the agreed quantity and unit price.',
  };
  const edited = buildImplementationContext({
    ...input,
    delivery: { ...input.delivery, openapi },
  });
  const ordinary = readImplementationContext(context, direct).slice;
  const updated = readImplementationContext(edited, direct).slice;
  expect(updated.data.sliceKey).toBe(ordinary.data.sliceKey);
  expect(updated.source.contentDigest).not.toBe(ordinary.source.contentDigest);
  const impact = compareImplementationImpact(context, edited);
  expect(impact).toMatchObject({
    status: 'comparable',
    direct: [{ sliceKey: ordinary.data.sliceKey, reason: 'semantic-change' }],
  });
});

it('walks both published dependency graphs without chaining edges across revisions', () => {
  const before = structuredClone(artifacts.manifest);
  const upstream = before.data.slices[0]!;
  const oldDirect = before.data.slices[1]!;
  const oldTransitive = before.data.slices[2]!;
  const newDirect = before.data.slices[3]!;
  const unrelated = before.data.slices[4]!;
  before.data.slices = [
    upstream,
    oldDirect,
    oldTransitive,
    newDirect,
    unrelated,
  ];
  upstream.dependsOn = [];
  oldDirect.dependsOn = [upstream.sliceKey];
  oldTransitive.dependsOn = [oldDirect.sliceKey];
  newDirect.dependsOn = [];
  unrelated.dependsOn = [];

  const after = structuredClone(before);
  after.data.slices[0]!.semanticDigest = unrelated.semanticDigest;
  after.data.slices[1]!.dependsOn = [];
  after.data.slices[3]!.dependsOn = [upstream.sliceKey];
  after.data.slices[4]!.dependsOn = [oldDirect.sliceKey];
  const expected = [
    oldDirect.sliceKey,
    oldTransitive.sliceKey,
    newDirect.sliceKey,
  ].sort();
  expect(compareImplementationImpact(before, after)).toMatchObject({
    status: 'comparable',
    direct: [{ sliceKey: upstream.sliceKey, reason: 'semantic-change' }],
    dependents: expected,
    regressionCandidates: [upstream.sliceKey, ...expected].sort(),
  });
});

it('limits flow folder changes to its cards and applies shared collection changes across flows', () => {
  const directKey = readImplementationContext(context, direct).slice.data
    .sliceKey;
  const quoteRequest = {
    flowId: quote.flowId,
    occurrenceId: 'order-from-quotation-procurement-negotiation#quote',
  };
  const quoteKey = readImplementationContext(context, quoteRequest).slice.data
    .sliceKey;
  expect(quoteKey).not.toBe(directKey);
  for (const [file, affectsQuotation] of [
    [`${signingExamples[0].folder}/folder.bru`, false],
    ['collection.bru', true],
  ] as const) {
    const tool = projectBrunoImplementation(
      input.plan,
      input.delivery,
      undefined,
      context,
    );
    expect(tool.data.files[file]).toBeDefined();
    tool.data.files[file] += '\n';
    const updated = projectImplementationArtifacts(input, tool);
    expect(
      compareImplementationImpact(artifacts.manifest, updated.manifest),
    ).toMatchObject({
      status: 'comparable',
      direct: [],
      assetBytesChanged: [`acceptance-root/${file}`],
    });
    for (const [key, affected] of [
      [directKey, true],
      [quoteKey, affectsQuotation],
    ] as const) {
      const before = artifacts.manifest.data.slices.find(
        ({ sliceKey }) => sliceKey === key,
      )!;
      const after = updated.manifest.data.slices.find(
        ({ sliceKey }) => sliceKey === key,
      )!;
      expect(after.byteDigest).toBe(before.byteDigest);
      expect(after.semanticDigest).toBe(before.semanticDigest);
      expect(after.verificationDigest).toBe(before.verificationDigest);
      expect(
        after.toolDigests[brunoProduct] !== before.toolDigests[brunoProduct],
      ).toBe(affected);
    }
  }
}, 15_000);

it('reports verification changes for every user of a shared prefix and keeps formatting drift separate', () => {
  const tool = projectBrunoImplementation(
    input.plan,
    input.delivery,
    undefined,
    context,
  );
  const flow = tool.data.binding.data.flows.find(
    ({ flowId }) => flowId === direct.flowId,
  )!;
  const step = flow.steps.find(
    ({ occurrenceId }) => occurrenceId === direct.occurrenceId,
  )!;
  if (flow.entry.status !== 'available' || step.requestCount === undefined)
    throw new Error('expected executable direct order');
  const file = `${flow.entry.folder}/${flow.entry.requestFiles[step.requestCount - 1]}`;
  tool.data.files[file] += '\n';
  const changed = projectImplementationArtifacts(input, tool);
  const impact = compareImplementationImpact(
    artifacts.manifest,
    changed.manifest,
  );
  const key = readImplementationContext(context, direct).slice.data.sliceKey;
  expect(impact).toMatchObject({
    status: 'comparable',
    direct: [],
    verificationChanged: expect.arrayContaining([key]),
    byteChanged: [],
    assetBytesChanged: [`acceptance-root/${file}`],
  });
  if (impact.status === 'comparable')
    expect(impact.verificationChanged.length).toBeGreaterThan(1);
  const files = {
    ...artifacts.files,
    [`slices/${key}.json`]: `${artifacts.files[`slices/${key}.json`]}\n`,
  };
  expect(
    verifyImplementationArtifacts(input, memoryReader({ ...artifacts, files }))
      .data.findings,
  ).toContainEqual(
    expect.objectContaining({ code: 'IMPLEMENTATION_ASSET_BYTES' }),
  );
  const baseline = structuredClone(context);
  const removal = structuredClone(context);
  const dependent = removal.slices.find(({ data }) => data.dependsOn.length)!;
  const upstream = dependent.data.dependsOn[0]!;
  removal.slices = removal.slices.filter(
    ({ data }) => data.sliceKey !== upstream,
  );
  for (const { data } of removal.slices)
    data.dependsOn = data.dependsOn.filter((key) => key !== upstream);
  const report = compareImplementationImpact(baseline, removal);
  expect(report).toMatchObject({
    status: 'comparable',
    direct: [{ sliceKey: upstream, reason: 'removed' }],
    dependents: expect.arrayContaining([dependent.data.sliceKey]),
  });
  expect(compareImplementationImpact(undefined, removal).status).toBe(
    'unknown',
  );
}, 15_000);
