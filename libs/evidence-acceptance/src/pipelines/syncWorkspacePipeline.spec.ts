import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { createEmptyDomainModel } from '@evidence-poc/evidence-schema';
import {
  initializeWorkspace,
  readStableModelRoot,
  writeWorkspaceConfig,
} from '@evidence-poc/evidence-model-io';
import { readWorkspaceDeliverableInputs } from './syncDeliverables.js';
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
            version: 1,
            delivery: { hypermediaFormat: 'hal-forms' },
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
