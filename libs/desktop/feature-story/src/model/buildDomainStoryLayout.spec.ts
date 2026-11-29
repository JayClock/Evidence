import { describe, expect, it } from 'vitest';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import {
  createDesktopStoryFixture,
  storyFlow,
  storySnapshot,
} from '@evidence-poc/desktop-testing/story';
import type { StoryScene } from '@evidence-poc/evidence-agent/browser';
import { buildDomainStoryLayout } from './buildDomainStoryLayout';

const selection = storySnapshot().selected;
if (!selection) throw new Error('Expected procurement story');
const [contract, request, receipt] = selection.projection.scenes;
const buyer = contract.activity.actor;
const supplier = request.activity.actor;
const depositor = { roleId: 'role.depositor', roleLabel: '存款人' };

function twoContracts() {
  const model = createDesktopStoryFixture();
  model.entities.push(
    {
      type: 'entity',
      id: 'context.escrow',
      category: 'context',
      kind: 'contract',
      label: '资金托管',
    },
    {
      type: 'entity',
      id: depositor.roleId,
      category: 'role',
      kind: 'party',
      label: depositor.roleLabel,
      contextRef: 'context.escrow',
    },
    {
      type: 'entity',
      id: 'role.voucher',
      category: 'role',
      kind: 'evidence',
      label: '托管凭据',
      contextRef: 'context.escrow',
    },
    {
      type: 'entity',
      id: 'evidence.release',
      category: 'evidence',
      kind: 'fulfillment_request',
      label: '解付申请',
      contextRef: 'context.escrow',
    },
  );
  model.relationships.push(
    {
      type: 'relationship',
      id: 'buyer-depositor',
      kind: 'plays_role',
      sourceRef: 'participant.buyer',
      targetRef: depositor.roleId,
      label: '存款人身份',
    },
    {
      type: 'relationship',
      id: 'receipt-voucher',
      kind: 'plays_role',
      sourceRef: 'evidence.confirmation',
      targetRef: 'role.voucher',
      label: '作为托管凭据',
    },
    {
      type: 'relationship',
      id: 'release-voucher',
      kind: 'references',
      sourceRef: 'evidence.release',
      targetRef: 'role.voucher',
      label: '凭据解付',
    },
  );
  return createDomainGraph(model);
}

describe('buildDomainStoryLayout', () => {
  it('groups roles by first contract appearance and reuses each role across steps', () => {
    const scenes = [
      {
        ...contract,
        activity: { ...contract.activity, recipient: depositor },
      },
      request,
      { ...receipt, activity: { ...receipt.activity, recipient: buyer } },
      {
        ...contract,
        stepIndex: 4,
        activity: {
          ...contract.activity,
          actor: { roleId: '', roleLabel: '经办方待明确' },
        },
      },
    ];
    const layout = buildDomainStoryLayout({ graph: twoContracts(), scenes });
    expect(layout.columns.map((c) => [c.roleId, c.centerX])).toEqual([
      [buyer.roleId, 140],
      [supplier.roleId, 400],
      [depositor.roleId, 660],
      ['__unassigned__', 920],
    ]);
    expect(layout.columns[0].partyLabel).toBe('采购方企业（Buyer Org）');
    expect(layout.columns[2].partyLabel).toBe(layout.columns[0].partyLabel);
    expect(
      layout.contextBands.map((b) => [
        b.contextId,
        b.startCol,
        b.endCol,
        b.width,
      ]),
    ).toEqual([
      ['context.procurement', 0, 1, 520],
      ['context.escrow', 2, 2, 260],
      [null, 3, 3, 260],
    ]);
    expect(
      layout.rows.map((r) => [
        r.actorCol,
        r.targetCol,
        r.selfLoop,
        r.workObjectCenterX,
        r.y,
      ]),
    ).toEqual([
      [0, 2, false, 400, 48],
      [1, 0, false, 270, 112],
      [0, 0, true, 270, 176],
      [3, 3, true, 1050, 240],
    ]);
    expect(layout.width).toBeGreaterThan(layout.rows[3].workObjectCenterX);
  });

  it('links each consuming scene to its supplying instance of the evidence role', () => {
    const graph = twoContracts();
    const release: StoryScene = {
      ...request,
      stepIndex: 4,
      activity: {
        ...request.activity,
        actor: depositor,
        workObject: {
          entityId: 'evidence.release',
          entityKind: 'fulfillment_request',
          entityLabel: '解付申请',
        },
      },
      prerequisites: [
        {
          previousStepIndex: 1,
          fromActorLabel: '采购方',
          workObjectLabel: '交付确认',
          businessSummary: '凭第一次验收解付',
        },
      ],
    };
    const scenes = [{ ...receipt, stepIndex: 1 }, receipt, release];
    const { rows, roleifyArcs } = buildDomainStoryLayout({ graph, scenes });
    expect(roleifyArcs).toEqual([
      {
        id: 'receipt-voucher:1:4',
        fromStepIndex: 1,
        toStepIndex: 4,
        evidenceRoleLabel: '托管凭据',
        fromX: rows[0].workObjectCenterX,
        fromY: rows[0].y,
        toX: rows[2].workObjectCenterX,
        toY: rows[2].y,
      },
    ]);
    for (const partial of [[receipt], [release]])
      expect(
        buildDomainStoryLayout({ graph, scenes: partial }).roleifyArcs,
      ).toEqual([]);
  });

  it('attaches sandbox blocks and forks by sequence while retaining inherited and rejected examples', () => {
    const flow = storyFlow('remedy');
    const fork = { flow, step: flow.steps[0] };
    const scenes = [
      { ...contract, inherited: true },
      {
        ...request,
        stepIndex: 7,
        activity: { ...request.activity, rejectedExample: true as const },
      },
      { ...receipt, stepIndex: 9 },
    ];
    const { rows } = buildDomainStoryLayout({
      graph: twoContracts(),
      scenes,
      forksByStep: new Map([[7, [fork]]]),
      blockedScenes: new Set([9]),
    });
    expect(rows[0]).toMatchObject({
      scene: { inherited: true },
      blocked: false,
      forks: [],
    });
    expect(rows[1]).toMatchObject({
      scene: { activity: { rejectedExample: true } },
      forks: [fork],
    });
    expect(rows[2]).toMatchObject({ blocked: true, forks: [] });
    expect(
      buildDomainStoryLayout({ graph: twoContracts(), scenes: [] }),
    ).toEqual({
      width: 0,
      height: 0,
      columns: [],
      contextBands: [],
      rows: [],
      roleifyArcs: [],
    });
  });
});
