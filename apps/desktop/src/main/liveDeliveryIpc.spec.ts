import { describe, expect, it, vi } from 'vitest';
import path from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import {
  initializeWorkspace,
  readModelRoot,
  writeWorkspaceConfig,
} from '@evidence/model-io';
import type {
  LiveDeliveryInput,
  LiveDeliveryResult,
} from '@evidence/desktop-contracts/delivery';
import { EVIDENCE_IPC_CHANNELS } from '@evidence/desktop-contracts/ipc';

const handlers = new Map<string, (...args: unknown[]) => unknown>();
vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, handler: (...args: unknown[]) => unknown) =>
      handlers.set(channel, handler),
  },
}));
const { registerDeliveryIpc } = await import('./deliveryIpc');
const input = async (): Promise<LiveDeliveryInput> => {
  const document = (
    await readModelRoot(
      path.resolve(
        import.meta.dirname,
        '../../../../libs/evidence-api/tests/fixtures/full-lifecycle/fm',
      ),
    )
  ).document;
  return {
    rootPath: path.resolve('/not-on-disk'),
    revision: 7,
    document,
    baseDocument: structuredClone(document),
  };
};
const invoke = (value: unknown): Promise<LiveDeliveryResult> =>
  handlers.get(EVIDENCE_IPC_CHANNELS.deliveryLivePreview)!(
    { sender: {} },
    value,
  ) as Promise<LiveDeliveryResult>;
const exampleInput = async (name: string): Promise<LiveDeliveryInput> => {
  const rootPath = path.resolve(
    import.meta.dirname,
    name === 'home-renovation'
      ? '../../../../libs/evidence-model-core/tests/fixtures/acceptance'
      : '../../../../examples',
    name,
  );
  const { document } = await readModelRoot(
    path.join(rootPath, '.evidence/model'),
  );
  return { rootPath, revision: 1, document, baseDocument: document };
};

describe('live delivery IPC', () => {
  it('registers the selection writer separately and previews unsaved edits', async () => {
    registerDeliveryIpc(() => true);
    expect([...handlers.keys()]).toEqual([
      EVIDENCE_IPC_CHANNELS.deliveryLivePreview,
      EVIDENCE_IPC_CHANNELS.updateDeliverySelection,
    ]);
    const value = await input();
    value.document.entities.find(
      (entity) => entity.id === '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
    )!.label = '新合同';
    const result = await invoke(value);
    expect(result).toMatchObject({
      success: true,
      analysis: {
        revision: 7,
        openapi: { openapi: '3.1.0', paths: expect.any(Object) },
        diff: expect.any(Object),
        contractFlows: [
          {
            contextId: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
            label: '商品采购协议上下文',
            contractRef: '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
            isEntry: true,
            dependsOnContextIds: ['c5bedf93-d5a9-597b-83b4-dd0597ac2c92'],
            preContractContextIds: ['35c9520e-e827-5d80-9f42-d2a4e1ad217f'],
          },
          {
            contextId: 'c5bedf93-d5a9-597b-83b4-dd0597ac2c92',
            label: '微信支付服务',
            contractRef: '42d11755-4444-59b1-b58b-9d3dc0e957f1',
            isEntry: false,
            dependsOnContextIds: [],
            preContractContextIds: [],
          },
        ],
        candidateRoutes: expect.arrayContaining([
          expect.objectContaining({
            purpose: 'sign',
            entityLabel: '新合同',
            entityRef: '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
          }),
        ]),
      },
    });
    if (result.success) expect(result.analysis).not.toHaveProperty('artifacts');
  });

  it('projects the same aggregate parents and independent roots as the domain routes', async () => {
    registerDeliveryIpc(() => true);
    const result = await invoke(await exampleInput('column-subscription'));
    expect(result).toMatchObject({
      success: true,
      analysis: {
        domainContexts: expect.arrayContaining([
          expect.objectContaining({
            contextId: '6e1f3e1e-7d22-5574-8628-0357373a9129',
            resources: expect.arrayContaining([
              expect.objectContaining({
                entityRef: 'd1dfec0f-1d89-57cd-9799-61bd6e13c9e0',
                entityKind: 'party',
                parentEntityRef: null,
                relatedEntityRefs: [],
              }),
              expect.objectContaining({
                entityRef: '1cf8db91-ce91-5b3e-9972-f491fb8b9e31',
                parentEntityRef: '0e43e05e-5301-50e7-b5d0-71023d7ae18a',
                relatedEntityRefs: [],
              }),
              expect.objectContaining({
                entityRef: '0e43e05e-5301-50e7-b5d0-71023d7ae18a',
                parentEntityRef: 'd1dfec0f-1d89-57cd-9799-61bd6e13c9e0',
                relatedEntityRefs: [],
              }),
              expect.objectContaining({
                entityRef: '58c06595-1b31-5eb1-bbfa-655ee648ec13',
                entityKind: 'thing',
                parentEntityRef: null,
                relatedEntityRefs: ['d1dfec0f-1d89-57cd-9799-61bd6e13c9e0'],
              }),
            ]),
          }),
        ]),
        candidateRoutes: expect.arrayContaining([
          expect.objectContaining({
            entityRef: '1cf8db91-ce91-5b3e-9972-f491fb8b9e31',
            purpose: 'read',
            method: 'GET',
            contextRef: '6e1f3e1e-7d22-5574-8628-0357373a9129',
            path: '/publishers/{publisherId}/columns/{columnId}/chapters',
          }),
          expect.objectContaining({
            entityRef: '58c06595-1b31-5eb1-bbfa-655ee648ec13',
            purpose: 'read',
            contextRef: '6e1f3e1e-7d22-5574-8628-0357373a9129',
            path: '/topics',
          }),
        ]),
      },
    });
  });

  it('uses implicit roots when undeclared and keeps an anchored RFP in its signing channel', async () => {
    registerDeliveryIpc(() => true);
    const value = await exampleInput('home-renovation');
    const domain = value.document.entities.find(
      ({ id }) => id === 'ae9b898f-3ce9-5244-824f-c7964bb23a20',
    );
    if (domain?.category !== 'context')
      throw new Error('Missing property context');
    delete domain.rootRefs;
    const result = await invoke(value);
    expect(result).toMatchObject({
      success: true,
      analysis: {
        domainContexts: expect.arrayContaining([
          expect.objectContaining({
            contextId: 'ae9b898f-3ce9-5244-824f-c7964bb23a20',
            resources: expect.arrayContaining([
              expect.objectContaining({
                entityRef: 'e0458137-66bc-5901-adc7-e5ac3b0d7013',
                parentEntityRef: null,
              }),
            ]),
          }),
        ]),
        contractFlows: expect.arrayContaining([
          expect.objectContaining({
            contextId: 'fc2f0a19-d344-5226-a893-fb0f0bf1bb36',
            preContractContextIds: expect.arrayContaining([
              '2a3e46fc-218f-5121-a7ee-1b61ccf06970',
            ]),
          }),
        ]),
        candidateRoutes: expect.arrayContaining([
          expect.objectContaining({
            entityRef: 'cac2a808-316a-5b13-a943-8b414b06b0f9',
            evidenceKind: 'rfp',
            purpose: 'open',
            anchorEntityRef: 'e0458137-66bc-5901-adc7-e5ac3b0d7013',
            anchorEntityLabel: '房屋',
            contextRef: '2a3e46fc-218f-5121-a7ee-1b61ccf06970',
          }),
        ]),
      },
    });
  });

  it('projects the domain anchor of a new standalone proposal', async () => {
    registerDeliveryIpc(() => true);
    const value = await exampleInput('home-renovation');
    const document = structuredClone(value.document);
    const channel = document.entities.find(
      ({ id }) => id === '40767036-68bf-5239-9f63-6e1e6300cd07',
    );
    if (channel?.category !== 'context')
      throw new Error('Missing offer channel');
    const proposalRef = 'e11bb97d-7a12-5354-ab8d-727e861be4dc';
    const anchorRef = 'e0458137-66bc-5901-adc7-e5ac3b0d7013';
    channel.rootRefs = [...(channel.rootRefs ?? []), proposalRef];
    document.entities.push({
      type: 'entity',
      category: 'evidence',
      kind: 'proposal',
      id: proposalRef,
      key: 'proposal.house-estimate',
      name: 'House Estimate',
      label: '房屋装修报价',
      contextRef: channel.id,
    });
    document.relationships.push({
      type: 'relationship',
      id: 'relation.estimate-house',
      kind: 'references',
      sourceRef: proposalRef,
      targetRef: anchorRef,
      label: '装修标的物',
      targetCardinality: { min: 1, max: 1 },
    });

    expect(await invoke({ ...value, document })).toMatchObject({
      success: true,
      analysis: {
        candidateRoutes: expect.arrayContaining([
          expect.objectContaining({
            id: `route.propose.${proposalRef}`,
            evidenceKind: 'proposal',
            path: '/houses/{houseId}/house-estimates',
            contextRef: channel.id,
            anchorEntityRef: anchorRef,
            anchorEntityLabel: '房屋',
          }),
        ]),
        preview: {
          network: {
            edges: expect.not.arrayContaining([
              expect.objectContaining({
                sourceId: `route.read.${anchorRef}`,
                targetId: `route.propose.${proposalRef}`,
                rel: 'ev:propose-house-estimate',
                method: 'POST',
              }),
            ]),
          },
        },
      },
    });
  });

  it.each(['proposal', 'rfp'] as const)(
    'includes a shared %s channel in every signing contract and leaves an unsigned channel independent',
    async (kind) => {
      registerDeliveryIpc(() => true);
      const value = await input();
      const channelId = '35c9520e-e827-5d80-9f42-d2a4e1ad217f';
      const channel = value.document.entities.find(
        ({ id }) => id === channelId,
      )!;
      if (channel.category !== 'context')
        throw new Error('Missing signing channel');
      value.document.entities.push({
        ...channel,
        id: '6da5c9a1-9297-5e9b-a02b-91db35638fc6',
        key: 'context.unsigned',
        rootRefs: [],
      });
      const basis = value.document.entities.find(
        (entity) => entity.kind === kind,
      )!;
      for (const contract of [
        '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
        '42d11755-4444-59b1-b58b-9d3dc0e957f1',
      ]) {
        value.document.relationships.push({
          type: 'relationship',
          kind: 'references',
          id: `${contract}-shared`,
          label: '签约依据',
          sourceRef: contract,
          targetRef: basis.id,
        });
      }
      expect(await invoke(value)).toMatchObject({
        success: true,
        analysis: {
          contractFlows: [
            {
              contextId: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
              preContractContextIds: [channelId],
            },
            {
              contextId: 'c5bedf93-d5a9-597b-83b4-dd0597ac2c92',
              preContractContextIds: [channelId],
            },
          ],
        },
      });
    },
  );

  it('projects a remedy, its named wire examples and its conditional HAL entrance', async () => {
    registerDeliveryIpc(() => true);
    const { document } = await readModelRoot(
      path.resolve(
        import.meta.dirname,
        '../../../../libs/evidence-model-core/tests/fixtures/models/multi-context-procurement/.evidence/model',
      ),
    );
    const id =
      'route.branch-rel-breach-claims-overdue.e0525193-1cd8-5e45-bb4b-2e1ccd5814c5';
    const branch = {
      relationshipRef: 'rel-breach-claims-overdue',
      breachedRequestRef: '71b1c7b5-ecf9-58b5-bad3-6e3593bb3f7d',
      kind: 'breach_compensation',
    };
    expect(
      await invoke({
        rootPath: path.resolve('/draft'),
        revision: 1,
        document,
        baseDocument: document,
      }),
    ).toMatchObject({
      success: true,
      analysis: {
        storyFlows: expect.arrayContaining([
          expect.objectContaining({
            storyId: 'late-delivery-ctx-main-procurement',
            kind: 'breach_branch',
            forkSequence: 3,
            steps: expect.arrayContaining([
              expect.objectContaining({
                ref: 'happy-path#step-7',
                sequence: 7,
                origin: 'fork_prefix',
                role: 'shared',
              }),
              expect.objectContaining({
                ref: 'late-delivery-ctx-main-procurement#step-9',
                role: 'breach',
                routeId: id,
              }),
              expect.objectContaining({
                ref: 'late-delivery-ctx-main-procurement#step-10',
                routeId: 'route.confirm.58e3b3d7-1505-556a-b5f1-fd1b86e5d899',
              }),
            ]),
          }),
        ]),
        candidateRoutes: expect.arrayContaining([
          expect.objectContaining({
            id,
            purpose: 'compensate',
            breachBranch: branch,
            fields: [expect.objectContaining({ name: 'overdue_days' })],
            derived: [
              expect.objectContaining({
                name: 'claimed_penalty_amount',
                ruleRef: 'rule-derive-penalty-amount',
              }),
            ],
            stamped: expect.arrayContaining([
              expect.objectContaining({ name: 'started_at' }),
            ]),
            responses: expect.arrayContaining([
              expect.objectContaining({ status: 409 }),
            ]),
            examples: expect.arrayContaining([
              expect.objectContaining({
                label: 'late-delivery-ctx-main-procurement#step-9',
                requestBody: { overdue_days: 2 },
                responseBody: expect.objectContaining({
                  claimed_penalty_amount: {
                    minorUnits: 100000,
                    currency: 'CNY',
                  },
                  _links: expect.objectContaining({ self: expect.any(Object) }),
                }),
              }),
            ]),
            rules: expect.arrayContaining([
              expect.objectContaining({
                id: 'rule-derive-penalty-amount',
                expression: expect.any(String),
              }),
            ]),
          }),
        ]),
        preview: {
          network: {
            edges: expect.arrayContaining([
              expect.objectContaining({
                sourceId: 'route.read.71b1c7b5-ecf9-58b5-bad3-6e3593bb3f7d',
                targetId: id,
                rel: 'ev:compensate-req-breach-penalty',
                layer: 'breach',
                affordance: expect.objectContaining({
                  target: expect.stringContaining('/compensations/'),
                  breachBranch: branch,
                }),
              }),
            ]),
          },
        },
      },
    });
  });

  it('keeps a malformed model envelope out and reports an attributed draft diagnostic without diffing', async () => {
    registerDeliveryIpc(() => true);
    expect(await invoke(null)).toMatchObject({ success: false });
    const value = await input();
    const edge = value.document.relationships.find(
      ({ kind }) => kind === 'references',
    )!;
    edge.targetRef = 'missing.entity';
    expect(await invoke(value)).toMatchObject({
      success: true,
      analysis: {
        diff: null,
        issues: expect.arrayContaining([
          expect.objectContaining({ code: 'FM_INVALID', severity: 'block' }),
        ]),
      },
    });
  });
});

it('persists optional IDs with the draft contracts and compares deselection with the published API', async () => {
  const { cp, mkdtemp, readFile, realpath, rm } = await import(
    'node:fs/promises'
  );
  const { tmpdir } = await import('node:os');
  const rootPath = await realpath(
    await mkdtemp(path.join(tmpdir(), 'delivery-selection-')),
  );
  try {
    const source = await exampleInput('commodity-rfp');
    await cp(
      path.join(source.rootPath, '.evidence'),
      path.join(rootPath, '.evidence'),
      { recursive: true },
    );
    const value = { ...source, rootPath };
    registerDeliveryIpc((_sender, project) => project === rootPath);
    const preview = await invoke(value);
    if (!preview.success) throw new Error(preview.error);
    expect(preview.analysis.candidateRoutes).toHaveLength(39);
    expect(preview.analysis.candidateRoutes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: '/purchasers/{purchaserId}',
          method: 'GET',
          locked: false,
        }),
        expect.objectContaining({
          path: '/vendors/{vendorId}',
          method: 'GET',
          locked: false,
        }),
      ]),
    );
    const lockedRoutes = preview.analysis.reviewRoutes.filter(({ id }) =>
      preview.analysis.candidateRoutes.some(
        (route) => route.id === id && route.locked,
      ),
    );
    expect(lockedRoutes).toHaveLength(29);
    expect(lockedRoutes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ method: 'GET', path: '/commodity-orders' }),
        expect.objectContaining({ method: 'GET', path: '/inquiries' }),
      ]),
    );
    const internal = preview.analysis.candidateRoutes.find(
      (route) => route.path === '/skus' && !route.locked,
    )!;
    const locked = preview.analysis.candidateRoutes.find(
      (route) =>
        route.path === '/commodity-orders/{contractId}' && route.locked,
    )!;
    const write = (selectedOptionalRouteIds: string[], project = rootPath) =>
      handlers.get(EVIDENCE_IPC_CHANNELS.updateDeliverySelection)!(
        { sender: {} },
        { rootPath: project, selectedOptionalRouteIds },
      ) as Promise<LiveDeliveryResult>;
    expect(await write([], source.rootPath)).toMatchObject({ success: false });
    const selected = await write([internal.id, locked.id]);
    if (!selected.success) throw new Error(selected.error);
    expect(selected.analysis.savedDelivery).toMatchObject({
      kind: 'synced',
    });
    expect(selected.analysis.selection.selectedOptionalRouteIds).toEqual([
      internal.id,
    ]);
    const draft = path.join(rootPath, '.evidence/delivery');
    const entry = JSON.parse(
      await readFile(path.join(draft, 'openapi.json'), 'utf8'),
    );
    const ref = entry.paths['/skus'].$ref;
    const contract = path.join(draft, ref);
    expect(JSON.parse(await readFile(contract, 'utf8')).get).toBeDefined();
    for (const file of ['openapi.json', 'paths', 'components'])
      await cp(path.join(draft, file), path.join(draft, 'release', file), {
        recursive: true,
      });
    const stale = await handlers.get(
      EVIDENCE_IPC_CHANNELS.updateDeliverySelection,
    )!(
      { sender: {} },
      {
        rootPath,
        selectedOptionalRouteIds: [],
        expectedSelection: preview.analysis.selection,
      },
    );
    expect(stale).toMatchObject({ success: false });
    expect(
      JSON.parse(await readFile(path.join(draft, 'selection.json'), 'utf8')),
    ).toEqual(selected.analysis.selection);
    const minimum = await write([]);
    if (!minimum.success) throw new Error(minimum.error);
    expect(minimum.analysis.reviewRoutes).toEqual(lockedRoutes);
    expect(minimum.analysis.diff?.changes).toContainEqual(
      expect.objectContaining({
        path: '/skus',
        level: expect.any(Number),
      }),
    );
    expect(minimum.analysis.diff?.hasBreakingChanges).toBe(true);
    expect(
      JSON.parse(await readFile(path.join(draft, 'selection.json'), 'utf8')),
    ).toEqual({ selectedOptionalRouteIds: [] });
    expect(
      JSON.parse(await readFile(path.join(draft, 'openapi.json'), 'utf8'))
        .paths['/skus'],
    ).toBeUndefined();
    await expect(readFile(contract)).rejects.toMatchObject({ code: 'ENOENT' });
    expect(await invoke(value)).toMatchObject({
      success: true,
      analysis: {
        selection: minimum.analysis.selection,
        reviewRoutes: minimum.analysis.reviewRoutes,
      },
    });
  } finally {
    await rm(rootPath, { recursive: true, force: true });
  }
});

it('uses the configured auth policy for preview and selection saves before a release exists', async () => {
  const preview = await input();
  const directory = await mkdtemp(
    path.join(tmpdir(), 'evidence-live-delivery-settings-'),
  );
  try {
    const workspace = await initializeWorkspace(directory, preview.document);
    await writeWorkspaceConfig(workspace.root, {
      delivery: { auth: { scheme: 'bearer' } },
    });
    registerDeliveryIpc((_sender, root) => root === workspace.root);
    const rootPath = workspace.root;
    await expect(invoke({ ...preview, rootPath })).resolves.toMatchObject({
      success: true,
      analysis: {
        openapi: {
          components: {
            securitySchemes: { BearerAuth: { type: 'http', scheme: 'bearer' } },
          },
        },
      },
    });
    await expect(
      handlers.get(EVIDENCE_IPC_CHANNELS.updateDeliverySelection)!(
        { sender: {} },
        { rootPath, selectedOptionalRouteIds: [] },
      ),
    ).resolves.toMatchObject({
      success: true,
      analysis: {
        openapi: {
          components: {
            securitySchemes: { BearerAuth: { type: 'http', scheme: 'bearer' } },
          },
        },
      },
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
