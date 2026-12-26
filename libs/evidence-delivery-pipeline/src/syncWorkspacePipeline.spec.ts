import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it, vi } from 'vitest';

import { readAcceptanceSuite } from '@evidence/acceptance';
import { requireDefaultProduct } from '@evidence/acceptance-compiler/products';
import {
  createCatalogModel,
  createProcurementModel,
  createPaymentStory,
} from '@evidence/model-core/testing';
import { createEmptyDomainModel } from '@evidence/schema';
import {
  initializeWorkspace,
  readStableModelRoot,
  writeDirectoryAtomically,
  readModelRoot,
  writeWorkspaceConfig,
} from '@evidence/model-io';
import { renderDeliverables } from './renderDeliverables.js';
import { githubActionsProjector } from './githubActionsProjector.js';
import {
  planWorkspaceDeliverables,
  verifyWorkspaceDeliverables,
} from './syncDeliverables.js';
import { readWorkspaceDeliverableInputs } from './workspaceConfig.js';
import {
  createWorkspaceRevisionGuard,
  syncWorkspacePipeline,
  type WorkspacePipelineTools,
} from './syncWorkspacePipeline.js';

it('drops an in-flight delivery plan when workspace settings change before publication', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'evidence-delivery-guard-'));
  try {
    const document = createEmptyDomainModel();
    const workspace = await initializeWorkspace(root, document);
    const inputs = readWorkspaceDeliverableInputs(workspace);
    const { digest: sourceDigest } = await readStableModelRoot(workspace.model);
    const guard = createWorkspaceRevisionGuard(workspace, {
      sourceDigest,
      inputs,
    });
    expect(await guard()).toBe(true);
    const onDelivery = vi.fn();
    const result = await syncWorkspacePipeline({
      workspace,
      document,
      inputs,
      guard,
      onDelivery,
      tools: {
        async render(...args) {
          await writeWorkspaceConfig(workspace.root, {
            delivery: { githubWorkflows: false },
          });
          return renderDeliverables(...args);
        },
      },
    });
    expect(result).toBeUndefined();
    expect(await guard()).toBe(false);
    expect(onDelivery).not.toHaveBeenCalled();
    await expect(
      readFile(path.join(workspace.release, 'openapi.json')),
    ).rejects.toMatchObject({ code: 'ENOENT' });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it('refuses to clear a complete foreign implementation tree during no-story auto sync', async () => {
  const root = await mkdtemp(
    path.join(tmpdir(), 'evidence-foreign-implementation-'),
  );
  try {
    const document = createEmptyDomainModel();
    document.manifest.id = 'local-model';
    const workspace = await initializeWorkspace(root, document);
    const foreign = createProcurementModel();
    foreign.stories.push(createPaymentStory());
    const output = await planWorkspaceDeliverables(workspace, foreign, {
      tests: true,
    });
    const directory = path.join(workspace.delivery, 'implementation');
    writeDirectoryAtomically(directory, output.implementationFiles!);
    const inputs = readWorkspaceDeliverableInputs(workspace);
    const { digest: sourceDigest } = await readStableModelRoot(workspace.model);
    const result = await syncWorkspacePipeline({
      workspace,
      document,
      inputs,
      guard: createWorkspaceRevisionGuard(workspace, { inputs, sourceDigest }),
    });
    expect(result).toEqual({
      kind: 'failed',
      error: expect.stringContaining('IMPLEMENTATION_OUTPUT_UNOWNED'),
    });
    for (const [file, bytes] of Object.entries(output.implementationFiles!))
      expect(await readFile(path.join(directory, file), 'utf8')).toBe(bytes);
    await expect(
      readFile(path.join(workspace.release, 'openapi.json')),
    ).rejects.toMatchObject({ code: 'ENOENT' });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it('keeps the acceptance plan when only domain stories remain', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'evidence-domain-autosync-'));
  try {
    const document = createCatalogModel();
    const workspace = await initializeWorkspace(root, document);
    const inputs = readWorkspaceDeliverableInputs(workspace);
    const { digest: sourceDigest } = await readStableModelRoot(workspace.model);
    const onDelivery = vi.fn();
    await syncWorkspacePipeline({
      workspace,
      document,
      inputs,
      guard: createWorkspaceRevisionGuard(workspace, { sourceDigest, inputs }),
      onDelivery,
    });
    expect(onDelivery).toHaveBeenCalledWith({
      kind: 'synced',
      plan: expect.objectContaining({
        stats: expect.objectContaining({ flowCount: expect.any(Number) }),
      }),
    });
    const {
      data: { flows },
    } = await readAcceptanceSuite(workspace.acceptance);
    expect(
      flows.filter(({ origin }) => origin === 'authored').map(({ id }) => id),
    ).toEqual(document.domainStories!.map(({ id }) => id));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it('preserves the prior OpenAPI and acceptance together when a branch has a structural error', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'evidence-branch-autosync-'));
  try {
    const document = createProcurementModel();
    const story = createPaymentStory();
    document.stories = [story];
    const workspace = await initializeWorkspace(root, document);
    const inputs = readWorkspaceDeliverableInputs(workspace);
    const onDelivery = vi.fn();
    const sync = (model: typeof document) =>
      syncWorkspacePipeline({
        workspace,
        document: model,
        inputs,
        guard: async () => true,
        onDelivery,
      });
    await sync(document);
    const openapi = path.join(root, '.evidence/delivery/release/openapi.json');
    const published = await readFile(openapi, 'utf8');
    const suite = path.join(workspace.acceptance, 'evidence-acceptance.json');
    const priorSuite = await readFile(suite, 'utf8');
    expect(onDelivery).toHaveBeenLastCalledWith({
      kind: 'synced',
      plan: expect.objectContaining({
        stats: expect.objectContaining({ flowCount: expect.any(Number) }),
      }),
    });

    // A failed render must not bootstrap workflows, even with an explicit opt-in.
    await writeWorkspaceConfig(root, { delivery: { githubWorkflows: true } });
    await rm(workspace.workflows, { recursive: true });
    const draft = structuredClone(document);
    const request = draft.entities.find(
      ({ id }) => id === story.steps[1]!.workObjectRef,
    )!;
    const broken = 'eae2308c-2701-4eba-9123-45cdc2f80fbe';
    draft.entities.push({
      ...request,
      id: broken,
      key: 'request.compensation',
    });
    draft.relationships.push({
      type: 'relationship',
      id: 'relation.compensation',
      kind: 'references',
      flowKind: 'breach_compensation',
      sourceRef: broken,
      targetRef: request.id,
      label: '补偿',
    });
    const result = await sync(draft);
    expect(result?.kind).toBe('blocked');
    expect(onDelivery).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'blocked' }),
    );
    expect(await readFile(suite, 'utf8')).toBe(priorSuite);
    expect(await readFile(openapi, 'utf8')).toBe(published);
    await expect(
      readFile(path.join(workspace.workflows, 'evidence-contract-gate.yml')),
    ).rejects.toMatchObject({ code: 'ENOENT' });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

const fixturePath = new URL(
  '../../evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
  import.meta.url,
);

it('refuses every missing staged resource before touching the previous delivery', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'evidence-default-assets-'));
  try {
    const { document } = await readModelRoot(fileURLToPath(fixturePath));
    const workspace = await initializeWorkspace(root, document);
    const inputs = readWorkspaceDeliverableInputs(workspace);
    const sync = (model: typeof document, tools?: WorkspacePipelineTools) =>
      syncWorkspacePipeline({
        workspace,
        document: model,
        inputs,
        guard: async () => true,
        tools,
      });
    const initial = await sync(document);
    if (initial?.kind !== 'synced')
      throw Error(`Default delivery failed: ${initial?.error}`);
    expect(initial.plan.products.map(({ id }) => id)).toEqual([
      'openapi.single',
      'api.relationships',
      'delivery.status',
      'story.reports',
      'acceptance.plan',
      'bruno.collection',
      'bruno.handoff',
      'implementation.slices',
      'implementation.shared',
      'implementation.plan',
      'acceptance.plan-digests',
      'documentation.offline',
      'github.native-workflows',
      'workspace.index',
      'workspace.agents',
    ]);
    const assets = [
      ['releaseFiles', 'openapi.json'],
      ['releaseFiles', 'topology.json'],
      ['releaseFiles', 'interaction-map.json'],
      ['releaseFiles', 'delivery-status.json'],
      ['storyFiles', 'stories.json'],
      ['storyFiles', 'story.md'],
      ['storyFiles', 'journeys.md'],
      ['documentationFiles', 'index.html'],
      ['documentationFiles', 'reference.js'],
      ['documentationFiles', 'scalar.js'],
      ['documentationFiles', 'scalar.LICENSE.txt'],
      ['files', 'evidence-acceptance.json'],
      ['files', 'bruno.json'],
      ['files', 'collection.bru'],
      ['files', 'environments/test.bru'],
      ['files', 'README.md'],
      ['files', 'bruno-tool-binding.json'],
      ['implementationFiles', 'plan.json'],
      ['implementationFiles', 'tasks.md'],
      ['implementationFiles', 'interactions.md'],
      ['files', '00-smoke/flow-001/folder.bru'],
      ['implementationFiles', 'manifest.json'],
      ['implementationFiles', 'protocol.json'],
      ['implementationFiles', 'domain-resources.json'],
      ['implementationFiles', 'triage.json'],
      [
        'implementationFiles',
        Object.keys(initial.plan.implementationFiles!).find((key) =>
          key.startsWith('slices/'),
        )!,
      ],
    ] as const;
    const previous = await readFile(
      path.join(workspace.release, 'openapi.json'),
    );
    expect(
      Object.keys(initial.plan.acceptanceFiles!).some((file) =>
        file.startsWith('index/'),
      ),
    ).toBe(false);
    const draft = structuredClone(document);
    draft.manifest.name = 'Unpublished successor';
    const missingInput = await sync(draft, {
      async render(...args) {
        const rendered = await renderDeliverables(...args);
        return { ...rendered, acceptanceInput: undefined };
      },
    });
    expect(missingInput).toEqual({
      kind: 'blocked',
      error: expect.stringContaining(
        'DEFAULT_PRODUCT_INPUT: required acceptance verification input',
      ),
    });
    expect(verifyWorkspaceDeliverables(workspace, initial.plan)).toEqual([]);
    const unregistered = await sync(draft, {
      documentationProjector() {
        requireDefaultProduct(
          'export',
          'documentation.offline',
          'pipeline.documentationProjector',
          [],
        );
        throw Error('Missing registration was not rejected');
      },
    });
    expect(unregistered).toEqual({
      kind: 'blocked',
      error: expect.stringContaining(
        'DEFAULT_PRODUCT_REGISTRATION: documentation.offline',
      ),
    });
    expect(verifyWorkspaceDeliverables(workspace, initial.plan)).toEqual([]);
    for (const [group, file] of assets) {
      const result = await sync(draft, {
        async render(...args) {
          const rendered = await renderDeliverables(...args);
          const files: Record<string, string> = rendered[group]!;
          expect(files[file]).toBeDefined();
          delete files[file];
          return rendered;
        },
      });
      expect(result, file).toEqual({
        kind: 'blocked',
        error: expect.stringContaining(file),
      });
      expect(
        await readFile(path.join(workspace.release, 'openapi.json')),
      ).toEqual(previous);
    }
    for (const name of [
      'evidence-contract-gate.yml',
      'evidence-acceptance.yml',
      'evidence-contract-fuzz.yml',
    ]) {
      const workflow = path.join(workspace.workflows, name);
      const bytes = await readFile(workflow);
      const result = await sync(draft, {
        renderWorkflows(options) {
          const files = githubActionsProjector(options);
          delete files[name];
          return files;
        },
      });
      expect(result, name).toEqual({
        kind: 'blocked',
        error: expect.stringContaining(name),
      });
      expect(await readFile(workflow)).toEqual(bytes);
      expect(
        await readFile(path.join(workspace.release, 'openapi.json')),
      ).toEqual(previous);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}, 60_000);
