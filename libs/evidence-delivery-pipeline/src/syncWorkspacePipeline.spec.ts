import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';

import { readAcceptanceSuite } from '@evidence/acceptance';
import {
  createCatalogModel,
  createProcurementModel,
  createPaymentStory,
} from '@evidence/model-core/testing';
import { createEmptyDomainModel } from '@evidence/schema';
import {
  initializeWorkspace,
  readStableModelRoot,
  writeWorkspaceConfig,
} from '@evidence/model-io';
import { renderDeliverables } from './renderDeliverables.js';
import { readWorkspaceDeliverableInputs } from './workspaceConfig.js';
import {
  createWorkspaceRevisionGuard,
  syncWorkspacePipeline,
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

it('keeps the acceptance suite when only domain stories remain', async () => {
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
    const { flows } = await readAcceptanceSuite(workspace.acceptance);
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
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
