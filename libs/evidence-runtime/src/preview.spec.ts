import { buildDelivery, deliveryStatusFile, openApiFile } from '@evidence/api';
import { synthesizeReadStories } from '@evidence/api/delivery';
import { applyStoryAnalysis } from '@evidence/model-core';
import { createRehearsablePaymentModel } from '@evidence/model-core/testing';
import { digestBytes } from '@evidence/schema';
import { describe, expect, it } from 'vitest';
import path from 'node:path';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import {
  initializeWorkspace,
  readModelRoot,
  writeWorkspaceConfig,
} from '@evidence/model-io';
import { previewDelivery } from './preview.js';
import { StoryReader } from './storyService.js';
import { parseLiveDeliveryInput } from './liveInput.js';
const input = async () => {
  const document = (
    await readModelRoot(
      path.resolve(
        import.meta.dirname,
        '../../evidence-api/tests/fixtures/full-lifecycle/fm',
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
const analyze = (value: unknown) =>
  previewDelivery(parseLiveDeliveryInput(value));
const fixtureInput = async (name: string) => {
  const rootPath = path.resolve(
    import.meta.dirname,
    name === 'home-renovation'
      ? '../../evidence-model-core/tests/fixtures/acceptance'
      : '../../evidence-model-core/tests/fixtures/regression',
    name,
  );
  const { document, issues } = await readModelRoot(
    path.join(rootPath, '.evidence/model'),
  );
  expect(issues).toEqual([]);
  return { rootPath, revision: 1, document, baseDocument: document };
};

describe('runtime delivery preview', () => {
  it('feeds replay changes to the separately read story body using the exact receipt ref', async () => {
    const document = createRehearsablePaymentModel();
    const story = document.stories[0]!;
    const reader = new StoryReader(document);
    const { projection } = reader.read(story.id);
    const preview = await previewDelivery(
      {
        rootPath: path.resolve('/not-on-disk'),
        revision: 7,
        document,
        baseDocument: document,
      },
      undefined,
      reader.index,
    );
    const analysis = preview.storyAnalysis.find(
      ({ flowId }) => flowId === story.id,
    )!;
    expect(
      preview.storyReadiness
        .find(({ storyId }) => storyId === story.id)
        ?.steps.flatMap(({ ownGaps }) => ownGaps),
    ).toEqual([]);
    expect(projection.scenes.at(-1)?.documentCard).not.toHaveProperty(
      'businessChanges',
    );
    const updated = applyStoryAnalysis(projection, analysis);
    expect(updated.scenes.at(-1)?.documentCard.businessChanges).toMatchObject([
      {
        field: 'requestState',
        before: 'open',
        after: 'completed',
        source: {
          kind: 'offline-lifecycle',
          stepRef: 'payment#confirm',
          requestStepRef: 'payment#request',
        },
      },
    ]);
  });
  it('previews the draft with its disk comparison blocked by an obsolete published baseline', async () => {
    const value = await input();
    const rootPath = await mkdtemp(path.join(tmpdir(), 'preview-old-release-'));
    try {
      const workspace = await initializeWorkspace(rootPath, value.baseDocument);
      await mkdir(workspace.release, { recursive: true });
      const entry = path.join(workspace.release, 'openapi.json');
      const prior = JSON.stringify({
        openapi: '3.1.0',
        info: { title: 'Published', version: '1' },
        paths: { '/orders': { $ref: './paths/orders.json' } },
      });
      await writeFile(entry, prior);
      value.document.manifest.name = 'Unsaved draft';
      const preview = await analyze({ ...value, rootPath });
      expect(preview.diff).toBeNull();
      expect(preview.baseModelDigest).toBeNull();
      expect(preview.changeLog).toContain('OPENAPI_SPLIT_OBSOLETE');
      expect(preview.openapi.info.title).toBe('Unsaved draft');
      expect(await readFile(entry, 'utf8')).toBe(prior);
    } finally {
      await rm(rootPath, { recursive: true, force: true });
    }
  });
  it('blocks comparison to an overwritten single-document release and keeps the draft', async () => {
    const value = await input();
    const rootPath = await mkdtemp(
      path.join(tmpdir(), 'preview-modified-release-'),
    );
    try {
      const workspace = await initializeWorkspace(rootPath, value.baseDocument);
      const published = buildDelivery(value.baseDocument);
      const { path: file, content } = openApiFile(published.openapi);
      await mkdir(workspace.release, { recursive: true });
      await writeFile(
        path.join(workspace.release, deliveryStatusFile),
        JSON.stringify({
          status: 'synced',
          modelId: published.modelId,
          outputs: { [file]: digestBytes(content) },
        }),
      );
      const entry = path.join(workspace.release, file);
      const overwritten = openApiFile({
        ...published.openapi,
        info: { ...published.openapi.info, title: 'Overwritten release' },
      }).content;
      await writeFile(entry, overwritten);
      value.document.manifest.name = 'Unsaved draft';
      const preview = await analyze({ ...value, rootPath });
      expect(preview.diff).toBeNull();
      expect(preview.issues).toContainEqual(
        expect.objectContaining({
          code: 'OPENAPI_BASELINE_BLOCKED',
          message: expect.stringContaining('OPENAPI_BASELINE_MODIFIED'),
        }),
      );
      expect(preview.openapi.info.title).toBe('Unsaved draft');
      expect(await readFile(entry, 'utf8')).toBe(overwritten);
    } finally {
      await rm(rootPath, { recursive: true, force: true });
    }
  });
  it('previews unsaved edits without exposing a route writer', async () => {
    const value = await input();
    value.document.entities.find(
      (entity) => entity.id === '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
    )!.label = '新合同';
    const result = await analyze(value);
    expect(result).toMatchObject({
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
      reviewRoutes: [],
      uncoveredCapabilities: [],
    });
    expect(result).not.toHaveProperty('artifacts');
  });

  it('projects the same aggregate parents and independent roots as the domain routes', async () => {
    const input = await fixtureInput('column-subscription');
    const result = await analyze(input);
    const flows = result.acceptanceFlows ?? [];
    const defenses = Object.values(result.preview.negativeDefenses).flatMap(
      (cases) => cases ?? [],
    );
    expect(defenses.length).toBeGreaterThan(0);
    for (const defense of defenses) {
      const execution = flows.find(({ id }) => id === defense.id);
      expect(execution?.steps).toEqual([
        expect.objectContaining({
          ref: defense.occurrence?.occurrenceId,
          occurrence: defense.occurrence,
          provenance: expect.objectContaining({ purpose: 'negative' }),
        }),
      ]);
    }
    expect(input.document.readStories.length).toBeGreaterThan(0);
    for (const story of input.document.readStories) {
      const flow = flows.find((f) => f.id === story.id);
      expect(flow?.steps.at(-1), story.id).toMatchObject({
        method: 'GET',
        status: 200,
        occurrence: {
          flowId: story.id,
          occurrenceId: flow?.steps.at(-1)?.ref,
          method: 'GET',
          routeId: expect.any(String),
        },
      });
    }
    expect(result).toMatchObject({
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
      ]),
    });
  });

  it('uses implicit roots when undeclared and keeps an anchored RFP in its signing channel', async () => {
    const value = await fixtureInput('home-renovation');
    const domain = value.document.entities.find(
      ({ id }) => id === 'ae9b898f-3ce9-5244-824f-c7964bb23a20',
    );
    if (domain?.category !== 'context')
      throw new Error('Missing property context');
    delete domain.rootRefs;
    const result = await analyze(value);
    expect(result).toMatchObject({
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
    });
  });

  it('projects the domain anchor of a new standalone proposal', async () => {
    const value = await fixtureInput('home-renovation');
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

    expect(await analyze({ ...value, document })).toMatchObject({
      candidateRoutes: expect.not.arrayContaining([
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
    });
  });

  it('includes a shared proposal channel in every signing contract and leaves an unsigned channel independent', async () => {
    const value = await input();
    const channelId = '35c9520e-e827-5d80-9f42-d2a4e1ad217f';
    const channel = value.document.entities.find(({ id }) => id === channelId)!;
    if (channel.category !== 'context')
      throw new Error('Missing signing channel');
    value.document.entities.push({
      ...channel,
      id: '6da5c9a1-9297-5e9b-a02b-91db35638fc6',
      key: 'context.unsigned',
      rootRefs: [],
    });
    const signing = value.document.relationships.find(
      ({ kind }) => kind === 'signs',
    )!;
    value.document.relationships.push({
      ...signing,
      id: 'relation.shared',
      targetRef: '42d11755-4444-59b1-b58b-9d3dc0e957f1',
    });
    expect(await analyze(value)).toMatchObject({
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
    });
  });

  it('projects a remedy, its named wire examples and its conditional HAL entrance', async () => {
    const { document } = await readModelRoot(
      path.resolve(
        import.meta.dirname,
        '../../evidence-model-core/tests/fixtures/models/multi-context-procurement/.evidence/model',
      ),
    );
    document.readStories = synthesizeReadStories(document);
    const id =
      'route.branch-rel-breach-claims-overdue.e0525193-1cd8-5e45-bb4b-2e1ccd5814c5';
    const branch = {
      relationshipRef: 'rel-breach-claims-overdue',
      breachedRequestRef: '71b1c7b5-ecf9-58b5-bad3-6e3593bb3f7d',
      kind: 'breach_compensation',
    };
    expect(
      await analyze({
        rootPath: path.resolve('/draft'),
        revision: 1,
        document,
        baseDocument: document,
      }),
    ).toMatchObject({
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
          fields: [
            expect.objectContaining({ name: 'overdue_days' }),
            expect.objectContaining({
              name: 'expired_at',
              required: true,
              timeRole: 'deadline',
              reason: 'caller',
            }),
          ],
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
              requestBody: {
                overdue_days: 2,
                expired_at: '2026-02-15T18:00:00Z',
              },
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
    });
  });

  it('keeps a malformed model envelope out and reports an attributed draft diagnostic without diffing', async () => {
    expect(() => parseLiveDeliveryInput(null)).toThrow('无效的 API 预览请求');
    const value = await input();
    const edge = value.document.relationships.find(
      ({ kind }) => kind === 'references',
    )!;
    edge.targetRef = 'missing.entity';
    expect(await analyze(value)).toMatchObject({
      diff: null,
      issues: expect.arrayContaining([
        expect.objectContaining({ code: 'FM_INVALID', severity: 'block' }),
      ]),
    });
  });
});

it('shows only operations with provenance and active gaps', async () => {
  const result = await analyze(await fixtureInput('commodity-rfp'));
  expect(result.reviewRoutes.length).toBeGreaterThan(0);
  expect(
    result.reviewRoutes.every((route) => route.activatedByStories?.length),
  ).toBe(true);
  expect(
    result.uncoveredCapabilities.every(
      (route) => !route.activatedByStories.length,
    ),
  ).toBe(true);
});
it('uses the configured auth policy for preview before a release exists', async () => {
  const preview = await input();
  const directory = await mkdtemp(
    path.join(tmpdir(), 'evidence-live-delivery-settings-'),
  );
  try {
    const workspace = await initializeWorkspace(directory, preview.document);
    await writeWorkspaceConfig(workspace.root, {
      delivery: { auth: { scheme: 'bearer' } },
    });
    const rootPath = workspace.root;
    await expect(analyze({ ...preview, rootPath })).resolves.toMatchObject({
      openapi: {
        components: {
          securitySchemes: { BearerAuth: { type: 'http', scheme: 'bearer' } },
        },
      },
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
