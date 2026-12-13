import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { readAcceptanceSuite } from '@evidence/acceptance';
import { createCatalogModel } from '@evidence/model-core/testing';
import { createEmptyDomainModel } from '@evidence/schema';
import {
  initializeWorkspace,
  readStableModelRoot,
  writeWorkspaceConfig,
} from '@evidence/model-io';
import { readWorkspaceDeliverableInputs } from './workspaceConfig.js';
import {
  createWorkspaceRevisionGuard,
  syncWorkspacePipeline,
} from './syncWorkspacePipeline.js';

it('drops an in-flight draft when workspace settings change before publication', async () => {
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
    const writeDelivery = vi.fn();
    const result = await syncWorkspacePipeline({
      workspace,
      document,
      inputs,
      guard,
      tools: {
        writeDelivery,
        async plan() {
          await writeWorkspaceConfig(workspace.root, {
            delivery: { githubWorkflows: false },
          });
          return {
            status: 'blocked',
            modelId: document.manifest.id,
            modelDigest: sourceDigest,
            issues: [],
          };
        },
      },
    });
    expect(result).toBeUndefined();
    expect(await guard()).toBe(false);
    expect(writeDelivery).not.toHaveBeenCalled();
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
    const onAcceptance = vi.fn();
    await syncWorkspacePipeline({
      workspace,
      document,
      inputs,
      guard: createWorkspaceRevisionGuard(workspace, { sourceDigest, inputs }),
      onAcceptance,
    });
    expect(onAcceptance).toHaveBeenCalledWith({
      kind: 'synced',
      flows: expect.any(Number),
    });
    const { flows } = await readAcceptanceSuite(workspace.acceptance);
    expect(
      flows.filter(({ origin }) => origin === 'authored').map(({ id }) => id),
    ).toEqual(document.domainStories!.map(({ id }) => id));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
