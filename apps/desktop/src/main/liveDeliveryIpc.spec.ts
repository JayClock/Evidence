import { describe, expect, it, vi } from 'vitest';
import path from 'node:path';
import { readModelRoot } from '@evidence-poc/evidence-model-io';
import type { LiveDeliveryInput } from '@evidence-poc/desktop-contracts/delivery';
import { EVIDENCE_IPC_CHANNELS } from '@evidence-poc/desktop-contracts/ipc';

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
const invoke = (value: unknown) =>
  handlers.get(EVIDENCE_IPC_CHANNELS.deliveryLivePreview)!(
    { sender: {} },
    value,
  );

describe('live delivery IPC', () => {
  it('only registers a read-only preview and projects unsaved edits', async () => {
    registerDeliveryIpc();
    expect([...handlers.keys()]).toEqual([
      EVIDENCE_IPC_CHANNELS.deliveryLivePreview,
    ]);
    const value = await input();
    value.document.entities.find(
      (entity) => entity.id === 'contract.product-procurement',
    )!.label = '新合同';
    expect(await invoke({ ...value, includeArtifacts: true })).toMatchObject({
      success: true,
      analysis: {
        revision: 7,
        diff: expect.any(Object),
        contractFlows: [
          {
            contextId: 'context.product-procurement',
            label: '商品采购协议上下文',
            contractRef: 'contract.product-procurement',
            isEntry: true,
            dependsOnContextIds: ['context.wechat-payment'],
            preContractContextIds: ['context.product-sourcing'],
          },
          {
            contextId: 'context.wechat-payment',
            label: '微信支付服务',
            contractRef: 'contract.wechat-payment',
            isEntry: false,
            dependsOnContextIds: [],
            preContractContextIds: [],
          },
        ],
        reviewRoutes: expect.arrayContaining([
          expect.objectContaining({
            purpose: 'sign',
            entityLabel: '新合同',
            entityRef: 'contract.product-procurement',
          }),
        ]),
        artifacts: expect.arrayContaining([
          expect.objectContaining({ path: 'openapi.json' }),
          expect.objectContaining({ path: 'draft-status.json' }),
        ]),
      },
    });
  });

  it('assigns signing channels by parent or proposal while leaving ambiguous drafts unassigned', async () => {
    registerDeliveryIpc();
    const value = await input();
    const channel = value.document.entities.find(
      (entity) => entity.id === 'context.product-sourcing',
    );
    if (channel?.category !== 'context')
      throw new Error('Missing signing channel');
    delete channel.parentContextRef;
    value.document.entities.push(
      {
        ...channel,
        id: 'context.other-channel',
        parentContextRef: 'context.wechat-payment',
      },
      { ...channel, id: 'context.ambiguous-channel' },
      {
        type: 'entity',
        id: 'proposal.shared',
        category: 'evidence',
        kind: 'proposal',
        name: 'Unassigned Quotation',
        label: '待归属报价',
        contextRef: 'context.ambiguous-channel',
      },
    );
    for (const contract of [
      'contract.product-procurement',
      'contract.wechat-payment',
    ]) {
      value.document.relationships.push({
        type: 'relationship',
        id: `${contract}-shared`,
        kind: 'references',
        label: '引用报价',
        sourceRef: contract,
        targetRef: 'proposal.shared',
      });
    }
    expect(await invoke(value)).toMatchObject({
      success: true,
      analysis: {
        contractFlows: [
          {
            contextId: 'context.product-procurement',
            preContractContextIds: ['context.product-sourcing'],
          },
          {
            contextId: 'context.wechat-payment',
            preContractContextIds: ['context.other-channel'],
          },
        ],
      },
    });
  });

  it('projects a remedy, its named wire examples and its conditional HAL entrance', async () => {
    registerDeliveryIpc();
    const { document } = await readModelRoot(
      path.resolve(
        import.meta.dirname,
        '../../../../libs/evidence-model-core/tests/fixtures/models/multi-context-procurement/.evidence/model',
      ),
    );
    const id = 'route.branch-rel-breach-claims-overdue.req-breach-penalty';
    const branch = {
      relationshipRef: 'rel-breach-claims-overdue',
      breachedRequestRef: 'req-equipment-delivery',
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
            storyId: 'late-delivery',
            kind: 'breach_branch',
            forkSequence: 7,
            steps: expect.arrayContaining([
              expect.objectContaining({
                ref: 'happy-path#step-7',
                sequence: 7,
                inherited: true,
                role: 'shared',
              }),
              expect.objectContaining({
                ref: 'late-delivery#step-9',
                role: 'breach',
                routeId: id,
              }),
              expect.objectContaining({
                ref: 'late-delivery#step-10',
                routeId: null,
                bindingError: expect.any(String),
              }),
            ]),
          }),
        ]),
        reviewRoutes: expect.arrayContaining([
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
                label: 'late-delivery#step-9',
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
        hypermedia: expect.arrayContaining([
          expect.objectContaining({
            fromRouteId: 'route.read.req-equipment-delivery',
            toRouteId: id,
            rel: 'breach:compensate:rel-breach-claims-overdue',
            method: 'POST',
            href: expect.stringContaining('/compensations/'),
            breachBranch: branch,
          }),
        ]),
      },
    });
  });

  it('keeps a malformed model envelope out and reports an attributed draft diagnostic without diffing', async () => {
    registerDeliveryIpc();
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
