import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { buildDeliveryRoutes } from '@evidence/api/delivery';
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

it('publishes an executable acceptance prefix while keeping the last valid OpenAPI when a branch has a structural error', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'evidence-branch-autosync-'));
  try {
    const document = createProcurementModel();
    const story = createPaymentStory();
    document.stories = [story];
    const workspace = await initializeWorkspace(root, document);
    const inputs = {
      ...readWorkspaceDeliverableInputs(workspace),
      selection: {
        selectedOptionalRouteIds: buildDeliveryRoutes(document).map(
          ({ id }) => id,
        ),
      },
    };
    const onAcceptance = vi.fn();
    const sync = (model: typeof document) =>
      syncWorkspacePipeline({
        workspace,
        document: model,
        inputs,
        guard: async () => true,
        onAcceptance,
      });
    await sync(document);
    const openapi = path.join(root, '.evidence/delivery/release/openapi.json');
    const published = await readFile(openapi, 'utf8');
    expect(onAcceptance).toHaveBeenLastCalledWith({
      kind: 'synced',
      flows: expect.any(Number),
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
    expect(result?.plan.status).toBe('blocked');
    expect(onAcceptance).toHaveBeenLastCalledWith({
      kind: 'synced',
      flows: expect.any(Number),
    });
    const { flows } = await readAcceptanceSuite(workspace.acceptance);
    expect(flows.find(({ id }) => id === story.id)?.steps).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ref: `${story.id}#${story.steps[0]!.id}`,
        }),
      ]),
    );
    expect(await readFile(openapi, 'utf8')).toBe(published);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
