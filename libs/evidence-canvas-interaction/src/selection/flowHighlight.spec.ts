import { assert, describe, expect, it } from 'vitest';
import {
  createDomainGraph,
  resolveStorySteps,
  resolveStoryTraces,
} from '@evidence/model-core';
import {
  createEmptyDomainModel,
  type DomainModelDocument,
  type DomainStoryAST,
  type RelationshipAST,
  type StoryStepAST,
} from '@evidence/schema';
import {
  collapseContextProjection,
  computeFlowHighlight,
  computeReceiptEvidencePath,
  applySimulationToFlowHighlight,
  computeFulfillmentLayout,
  rectContainsRect,
} from '../index.js';

function model() {
  const doc = createEmptyDomainModel({ entryContextRefs: ['buyer'] });
  for (const [id, name, label] of [
    ['buyer', 'Purchase', '采购'],
    ['bank', 'Banking', '银行结算'],
  ] as const) {
    doc.entities.push({
      type: 'entity',
      category: 'context',
      kind: 'contract',
      id,
      key: id,
      name,
      label,
    });
  }
  for (const [id, name, label] of [
    ['request', 'Payment Request', '付款请求'],
    ['confirmation', 'Payment Confirmation', '付款确认'],
    ['unlinked', 'Receipt', '收据'],
    ['bank.start', 'Transfer Request', '转账申请'],
    ['bank.middle', 'Transfer Order', '转账指令'],
    ['bank.end', 'Transfer Receipt', '转账回执'],
  ] as const) {
    doc.entities.push({
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      id,
      key: id,
      name,
      label,
      contextRef: id.startsWith('bank.') ? 'bank' : 'buyer',
    });
  }
  doc.entities.push({
    type: 'entity',
    category: 'role',
    kind: 'party',
    id: '0dc43dae-9d64-5a47-a45a-83ae2520b774',
    key: 'role',
    name: 'Buyer',
    label: '买方',
    contextRef: 'buyer',
  });
  link(doc, 'confirmation', 'request');
  link(doc, 'bank.start', 'confirmation');
  return doc;
}

function link(
  doc: DomainModelDocument,
  from: string,
  to: string,
  kind: RelationshipAST['kind'] = 'references',
) {
  doc.relationships.push({
    type: 'relationship',
    kind,
    id: `${from}-${to}`,
    sourceRef: from,
    targetRef: to,
    label: kind,
  });
}
function story(
  doc: DomainModelDocument,
  id: string,
  refs: string[],
  extra: Partial<DomainStoryAST> = {},
) {
  const steps = refs.map(
    (workObjectRef, i): StoryStepAST => ({
      id: `s${i + 1}`,
      sequence: i + 1,
      actorRef: '0dc43dae-9d64-5a47-a45a-83ae2520b774',
      activity: `操作 ${i + 1}`,
      asOf: '2026-11-11T08:00:00Z',
      workObjectRef,
      basedOn: [],
      values: {},
    }),
  );
  const flow: DomainStoryAST = {
    type: 'story',
    kind: 'primary',
    primaryContextRef: doc.manifest.entryContextRefs[0]!,
    id,
    title: id,
    steps,
    ...extra,
  };
  doc.stories.push(flow);
  return flow;
}
function bankPlaceholderId(doc: DomainModelDocument) {
  const projection = collapseContextProjection({
    graph: createDomainGraph(doc),
    collapsedContextIds: new Set(['bank']),
  });
  const id = [...projection.collapsedPlaceholderIds].find((id) => {
    const entity = projection.graph.getEntity(id);
    return entity?.category === 'role' && entity.contextRef === 'buyer';
  });
  if (!id) throw new Error('Expected a folded bank node in buyer');
  return id;
}

function projectFlow(
  doc: DomainModelDocument,
  flow: DomainStoryAST,
  ...fold: string[]
) {
  const graph = createDomainGraph(doc);
  const projection = collapseContextProjection({
    graph,
    collapsedContextIds: new Set(fold),
  });
  const layout = computeFulfillmentLayout(projection.graph, projection);
  return computeFlowHighlight({
    graph,
    layout,
    projection,
    story: flow,
    resolvedSteps: resolveStorySteps(doc, flow.id),
  });
}

function highlight(...args: Parameters<typeof projectFlow>) {
  const result = projectFlow(...args);
  assert.isNotNull(result);
  return result;
}

it('follows an independently recorded payment across its check and earlier pricing evidence', () => {
  const doc = model();
  story(doc, 'checked', ['request', 'unlinked', 'confirmation', 'bank.start']);
  const graph = createDomainGraph(doc);
  const layout = computeFulfillmentLayout(graph);
  const trace = resolveStoryTraces(doc)[0]!;
  const amount = { fieldName: 'amount', value: '¥199.00', fieldLabel: '金额' };
  const path = computeReceiptEvidencePath({
    graph,
    layout,
    trace,
    step: trace.steps[3]!,
    field: 'received',
    trail: [
      {
        ...amount,
        depth: 1,
        kind: 'check',
        title: '应付',
        entityId: 'confirmation',
        origin: 'referenced',
      },
      {
        ...amount,
        depth: 2,
        kind: 'reference',
        title: '成交',
        entityId: 'request',
        origin: 'submitted',
      },
    ],
  });
  expect(path?.nodeIds).toEqual(
    new Set(['bank.start', 'confirmation', 'request']),
  );
  expect(path?.edgeIds).toEqual(
    new Set(['bank.start-confirmation', 'confirmation-request']),
  );
});

it('highlights the exact field lineage through reused cards and intermediate results', () => {
  const doc = model();
  story(doc, 'lineage', [
    'request',
    'unlinked',
    'confirmation',
    'bank.start',
    'request',
    'bank.middle',
  ]);
  const graph = createDomainGraph(doc);
  const layout = computeFulfillmentLayout(graph);
  const base = resolveStoryTraces(doc)[0]!;
  const [request, unrelated, confirmation, transfer, otherRequest, later] =
    base.steps;
  const requestedValue = {
    ref: request!.ref,
    entityRef: 'request',
    attribute: 'amount',
  };
  const receipt = {
    ...confirmation!,
    basedOn: [request!.ref],
    receiptFields: {
      amount: { kind: 'reference' as const, source: requestedValue },
    },
  };
  const result = {
    ...transfer!,
    basedOn: [receipt.ref, otherRequest!.ref],
    receiptFields: {
      net: {
        kind: 'derivation' as const,
        ruleRef: 'calculate-net',
        operands: [
          { ...requestedValue, binding: 'request', value: 3900 },
          {
            ref: receipt.ref,
            entityRef: receipt.entityId,
            attribute: 'amount',
            binding: 'confirmation',
            value: 3900,
          },
        ],
      },
      other: {
        kind: 'reference' as const,
        source: {
          ref: unrelated!.ref,
          entityRef: unrelated!.entityId,
          attribute: 'amount',
        },
      },
    },
  };
  const trace = {
    ...base,
    steps: [request!, unrelated!, receipt, result, otherRequest!, later!],
  };
  const path = computeReceiptEvidencePath({
    graph,
    layout,
    trace,
    step: result,
    field: 'net',
  });
  expect(path?.nodeIds).toEqual(
    new Set(['request', 'confirmation', 'bank.start']),
  );
  expect(path?.edgeIds).toEqual(
    new Set(['confirmation-request', 'bank.start-confirmation']),
  );
  expect(
    computeReceiptEvidencePath({
      graph,
      layout,
      trace,
      step: result,
      field: 'submitted',
    }),
  ).toBeNull();
});

describe('computeFlowHighlight', () => {
  it('follows a signing arrow from proposal to contract with either endpoint folded', () => {
    const doc = model();
    const channel = doc.entities.find(({ id }) => id === 'bank')!;
    const proposal = doc.entities.find(({ id }) => id === 'bank.middle')!;
    const contract = doc.entities.find(({ id }) => id === 'unlinked')!;
    assert(
      channel.category === 'context' &&
        proposal.category === 'evidence' &&
        contract.category === 'evidence',
    );
    channel.kind = 'pre_contract';
    proposal.kind = 'proposal';
    contract.kind = 'contract';
    link(doc, proposal.id, contract.id, 'signs');
    const flow = story(doc, 'main', [proposal.id, contract.id]);
    for (const fold of [[], ['bank'], ['buyer'], ['bank', 'buyer']]) {
      const result = highlight(doc, flow, ...fold);
      expect([...result.edgeOverlays.values()]).toContainEqual(
        expect.objectContaining({
          reversed: false,
          collapsedContextIds: expect.arrayContaining(fold),
          badges: expect.arrayContaining([
            expect.objectContaining({ sequence: 2, reversed: false }),
          ]),
        }),
      );
    }
  });

  it('highlights an anchored resource and inherited fixtures without numbering them', () => {
    const doc = model();
    const anchorRef = 'house';
    doc.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'domain',
        id: 'cdb856d3-0ada-4a70-8cf9-0602520d35e2',
        key: 'context.property',
        name: 'Property Registry',
        label: '房屋资料',
        rootRefs: [anchorRef],
      },
      {
        type: 'entity',
        id: anchorRef,
        contextRef: 'cdb856d3-0ada-4a70-8cf9-0602520d35e2',
        key: 'thing.house',
        category: 'participant',
        kind: 'thing',
        name: 'House',
        label: '房屋',
      },
    );
    const request = doc.entities.find((entity) => entity.id === 'request');
    assert(request?.category === 'evidence');
    request.kind = 'rfp';
    link(doc, 'request', anchorRef);
    const main = story(doc, 'main', ['request'], {
      fixtures: [
        {
          id: 'house',
          workObjectRef: anchorRef,
          values: { address: '示例路 18 号' },
        },
      ],
    });
    const branch = story(doc, 'branch', ['confirmation'], {
      kind: 'breach_branch',
      forkedFrom: { storyId: main.id, stepId: main.steps[0]!.id },
    });
    const result = highlight(doc, branch);
    expect(result.preconditions).toEqual([
      { ref: 'main#house', label: '房屋', detail: '示例路 18 号' },
    ]);
    expect(
      result.orderedSteps.map(({ workObjectRef, sequence }) => [
        workObjectRef,
        sequence,
      ]),
    ).toEqual([
      ['request', 1],
      ['confirmation', 2],
    ]);
    expect(result.nodeOverlays.get(anchorRef)).toMatchObject({
      participantRole: 'flow_member',
      sequences: [],
      isStart: false,
    });
    expect(result.edgeOverlays.get('request-house')).toMatchObject({
      participantLink: 'context_link',
      badges: [],
    });
  });
  it('orders the steps, frames their visible geometry and reverses a backward reference', () => {
    const doc = model();
    const flow = story(doc, 'main', ['request', 'confirmation']);
    flow.steps.reverse();
    const result = highlight(doc, flow);
    expect([...result.nodeIds]).toEqual(['request', 'confirmation']);
    expect([...result.contextIds]).toEqual(['buyer']);
    expect(result.orderedSteps[0]).toMatchObject({
      label: '1',
      actorLabel: '买方',
      role: 'primary',
    });
    expect(result.edgeOverlays.get('confirmation-request')).toMatchObject({
      reversed: true,
      badges: [{ sequence: 2 }],
      role: 'primary',
    });
    expect(result.nodeOverlays.get('request')).toMatchObject({
      isStart: true,
      fallbackSequences: [1],
    });
    expect(result.nodeOverlays.get('confirmation')).toMatchObject({
      isEnd: true,
      fallbackSequences: [],
    });
    const layout = computeFulfillmentLayout(createDomainGraph(doc));
    for (const id of result.nodeIds)
      expect(
        rectContainsRect(result.bounds!, layout.nodeById.get(id)!.worldBox),
      ).toBe(true);
    expect(result.bounds).not.toEqual(layout.bounds);
  });

  it.each([false, true])(
    'numbers every explicit predecessor in declared order (reversed: %s)',
    (reverse) => {
      const doc = model();
      link(doc, 'confirmation', 'unlinked');
      const flow = story(doc, 'main', ['request', 'unlinked', 'confirmation']);
      flow.steps[2]!.basedOn = ['s1', 'main#s2'];
      if (reverse) flow.steps[2]!.basedOn.reverse();
      const result = highlight(doc, flow);
      expect([...result.edgeIds].sort()).toEqual([
        'confirmation-request',
        'confirmation-unlinked',
      ]);
      expect(
        result.edgeOverlays.get('confirmation-request')?.badges[0]?.label,
      ).toBe(reverse ? '3b' : '3a');
      expect(
        result.edgeOverlays.get('confirmation-unlinked')?.badges[0]?.label,
      ).toBe(reverse ? '3a' : '3b');
      expect(result.orderedSteps[2]?.label).toBe('3');
      expect(result.nodeOverlays.get('unlinked')?.fallbackSequences).toEqual([
        2,
      ]);
    },
  );

  it('marks the authored fork anchor and merges shared and breach visits in sequence and direction', () => {
    const doc = model();
    story(doc, 'main', ['request', 'confirmation']);
    const branch = story(doc, 'late', ['request'], {
      kind: 'breach_branch',
      forkedFrom: { storyId: 'main', stepId: 's2' },
    });
    branch.steps[0]!.basedOn = ['main#s2'];
    const result = highlight(doc, branch);
    expect(result.orderedSteps.map((b) => b.role)).toEqual([
      'shared',
      'shared',
      'breach',
    ]);
    expect(result.nodeOverlays.get('confirmation')).toMatchObject({
      isForkPoint: true,
      forkSequence: 2,
    });
    expect(result.edgeOverlays.get('confirmation-request')).toMatchObject({
      role: 'breach',
      reversed: false,
      badges: [
        { sequence: 2, reversed: true },
        { sequence: 3, reversed: false },
      ],
    });
  });

  it.each(['contract', 'socket'] as const)(
    'uses two routed hops through a shared %s',
    (kind) => {
      const doc = model();
      doc.entities.push(
        kind === 'contract'
          ? {
              type: 'entity',
              category: 'evidence',
              kind: 'contract',
              id: 'caf84736-0f5a-55a1-a829-5faac8eb83cd',
              key: 'via',
              name: 'Agreement',
              label: '协议',
              contextRef: 'buyer',
            }
          : {
              type: 'entity',
              category: 'role',
              kind: 'evidence',
              id: 'caf84736-0f5a-55a1-a829-5faac8eb83cd',
              key: 'via',
              name: 'Receipt',
              label: '凭据',
              contextRef: 'buyer',
            },
      );
      link(
        doc,
        'request',
        'caf84736-0f5a-55a1-a829-5faac8eb83cd',
        kind === 'socket' ? 'plays_role' : 'references',
      );
      link(doc, 'unlinked', 'caf84736-0f5a-55a1-a829-5faac8eb83cd');
      const flow = story(doc, 'main', ['request', 'unlinked']);
      const result = highlight(doc, flow);
      expect(
        result.nodeOverlays.get('caf84736-0f5a-55a1-a829-5faac8eb83cd')
          ?.sequences,
      ).toEqual(kind === 'socket' ? [] : [2]);
      expect(
        result.edgeOverlays.get('request-caf84736-0f5a-55a1-a829-5faac8eb83cd'),
      ).toMatchObject({
        reversed: false,
      });
      expect(
        result.edgeOverlays.get(
          'unlinked-caf84736-0f5a-55a1-a829-5faac8eb83cd',
        ),
      ).toMatchObject({
        reversed: true,
      });
    },
  );

  it('carries an internal run on its actual boundary edge and keeps the folded card as the step target', () => {
    const doc = model();
    const flow = story(doc, 'main', [
      'request',
      'confirmation',
      'bank.start',
      'bank.middle',
      'bank.end',
    ]);
    const result = highlight(doc, flow, 'bank');
    const edge = [...result.edgeOverlays.values()].find((e) =>
      e.collapsedContextIds.includes('bank'),
    )!;
    expect(edge.relationshipId).toMatch(/^__collapsed_edge:/);
    expect(edge.badges.map((b) => b.sequence)).toEqual([3, 4, 5]);
    expect(edge.reversed).toBe(true);
    expect(result.orderedSteps.slice(2).map((b) => b.nodeId)).toEqual(
      Array(3).fill(bankPlaceholderId(doc)),
    );
    expect(result.nodeIds.has('bank.start')).toBe(false);
    expect(highlight(doc, flow).edgeIds.has('bank.start-confirmation')).toBe(
      true,
    );
  });

  it('falls back on the placeholder for an entirely folded story and avoids unrelated aggregate edges', () => {
    const doc = model();
    const local = story(doc, 'local', ['bank.start', 'bank.middle']);
    expect([
      ...highlight(doc, local, 'bank').nodeOverlays.values(),
    ]).toMatchObject([
      { fallbackSequences: [1, 2], isStart: true, isEnd: true },
    ]);
    const unrelated = story(doc, 'other', ['confirmation', 'bank.end']);
    expect(highlight(doc, unrelated, 'bank').edgeIds.size).toBe(0);
  });

  it('expands only the contract visited by the flow when two providers share one folded role and edge', () => {
    const doc = model();
    const escrow = '70f14054-70ba-51c7-a526-dc4e9e482830';
    const receipt = 'c44f106f-21c2-591c-a4ec-c9cdb4f8c97c';
    const provider = 'c9c27140-6e3d-5edb-aa0f-993bd010311d';
    doc.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'contract',
        id: escrow,
        key: 'escrow',
        name: 'Escrow',
        label: '托管',
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'other_evidence',
        id: receipt,
        key: 'escrow.note',
        name: 'Escrow Receipt',
        label: '托管凭证',
        contextRef: escrow,
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'context',
        id: provider,
        key: 'provider',
        name: 'Service Provider',
        label: '服务方',
        contextRef: 'buyer',
      },
    );
    link(doc, 'bank', provider, 'plays_role');
    link(doc, escrow, provider, 'plays_role');
    link(doc, receipt, 'confirmation');
    for (const [context, evidence] of [
      ['bank', 'bank.start'],
      [escrow, receipt],
    ] as const) {
      const flow = story(doc, context, ['confirmation', evidence]);
      for (const folded of [
        ['bank', escrow],
        [escrow, 'bank'],
      ]) {
        const result = highlight(doc, flow, ...folded);
        expect(result.orderedSteps[1]).toMatchObject({
          nodeId: provider,
          collapsedContextId: context,
        });
        expect([...result.edgeOverlays.values()]).toMatchObject([
          { collapsedContextIds: [context] },
        ]);
      }
    }
  });

  it('keeps missing work objects in the drawer without inventing geometry', () => {
    const doc = model();
    const result = highlight(doc, story(doc, 'draft', ['absent']));
    expect(result.bounds).toBeNull();
    expect(result.orderedSteps).toMatchObject([
      { nodeId: null, workObjectRef: 'absent' },
    ]);
  });

  it('falls back when folding splits a two-hop socket route across two different consumer cards', () => {
    const doc = model();
    doc.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'contract',
        id: 'df1357d6-6fcc-5719-a86c-df9c373e0c77',
        key: 'seller',
        name: 'Seller',
        label: '卖方',
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'other_evidence',
        id: '6e64b58d-382f-5604-a540-2a655134b143',
        key: 'seller.note',
        name: 'Seller Receipt',
        label: '卖方凭证',
        contextRef: 'df1357d6-6fcc-5719-a86c-df9c373e0c77',
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'evidence',
        id: '8ad98c01-4ee6-5d16-a8e1-9647d81364f0',
        key: 'bank.socket',
        name: 'Bank Receipt',
        label: '银行凭证',
        contextRef: 'bank',
      },
    );
    link(doc, 'request', '8ad98c01-4ee6-5d16-a8e1-9647d81364f0');
    link(
      doc,
      '6e64b58d-382f-5604-a540-2a655134b143',
      '8ad98c01-4ee6-5d16-a8e1-9647d81364f0',
    );
    const flow = story(doc, 'main', [
      'request',
      '6e64b58d-382f-5604-a540-2a655134b143',
    ]);
    expect(highlight(doc, flow).edgeIds.size).toBe(2);
    const folded = highlight(doc, flow, 'bank');
    expect(folded.edgeIds.size).toBe(0);
    expect(
      folded.nodeOverlays.get('6e64b58d-382f-5604-a540-2a655134b143')
        ?.fallbackSequences,
    ).toEqual([2]);
  });
});

describe('applySimulationToFlowHighlight', () => {
  const fork = { flowId: 'late', title: '延期', step: 3 };
  const simulation = {
    activeStep: 2,
    blockedScenes: new Set([4]),
    breachedStep: null,
    triggeredRuleCount: 1,
    forksByStep: new Map([[2, [fork]]]),
  };
  it('highlights support and implementation dependencies only on their active step', () => {
    const doc = model();
    for (const [id, kind, contextRef] of [
      ['calculator', 'domain', 'buyer'],
      ['warehouse', 'context', 'bank'],
      ['channel', 'context', 'buyer'],
      ['receipt', 'evidence', 'buyer'],
      ['tax', 'third_party', 'buyer'],
      ['callback', 'third_party', 'buyer'],
    ] as const) {
      doc.entities.push({
        type: 'entity',
        category: 'role',
        kind,
        id,
        key: id,
        name: id,
        label: id,
        contextRef,
      });
    }
    const request = doc.entities.find(({ id }) => id === 'request');
    assert(request?.category === 'evidence');
    request.kind = 'fulfillment_request';
    link(doc, 'request', 'calculator');
    link(doc, 'confirmation', 'receipt');
    link(doc, 'channel', 'receipt', 'plays_role');
    link(doc, 'bank.start', 'warehouse');
    link(doc, 'bank.start', 'tax');
    const support = doc.entities.find(({ id }) => id === 'bank.start');
    assert(support?.category === 'evidence');
    support.attributes = [
      {
        name: 'invoice_number',
        label: '发票号码',
        meaning: '开票结果',
        valueType: 'id',
        required: false,
        source: {
          kind: 'capability-output',
          roleRef: 'tax',
          operation: 'issue',
          output: 'number',
        },
      },
    ];
    const confirmation = doc.entities.find(({ id }) => id === 'confirmation');
    assert(confirmation?.category === 'evidence');
    confirmation.kind = 'fulfillment_confirmation';
    confirmation.callbackRoleRefs = ['callback'];
    const flow = story(doc, 'main', ['request', 'confirmation', 'unlinked']);
    flow.steps[1]!.actorRef = 'callback';
    const base = highlight(doc, flow);
    const at = (activeStep: number | null) =>
      applySimulationToFlowHighlight(base, { ...simulation, activeStep });
    const quote = at(1);
    expect(quote.nodeOverlays.get('calculator')).toMatchObject({
      participantRole: 'flow_member',
      sequences: [],
    });
    expect(quote.edgeOverlays.get('request-calculator')).toMatchObject({
      participantLink: 'context_link',
      badges: [],
    });

    const active = at(2);
    const nodes = ['bank.start', 'warehouse', 'channel', 'receipt', 'tax'];
    const edges = [
      'bank.start-confirmation',
      'bank.start-warehouse',
      'bank.start-tax',
      'confirmation-receipt',
    ];
    for (const id of nodes)
      expect(active.nodeOverlays.get(id)).toMatchObject({
        participantRole: 'flow_member',
        sequences: [],
        fallbackSequences: [],
      });
    for (const id of edges)
      expect(active.edgeOverlays.get(id)).toMatchObject({
        participantLink: 'context_link',
        badges: [],
      });
    expect(active.edgeOverlays.get('channel-receipt')).toMatchObject({
      participantLink: 'roleify_link',
      badges: [],
    });
    expect(active.nodeOverlays.get('callback')?.participantRole).toBe('actor');
    expect(active.nodeOverlays.has('calculator')).toBe(false);
    expect(active.edgeOverlays.has('request-calculator')).toBe(false);
    expect(active.edgeOverlays.get('confirmation-request')).toMatchObject({
      progressState: 'active',
      badges: [{ sequence: 2 }],
    });
    for (const inactive of [at(3), at(null)]) {
      for (const id of nodes) expect(inactive.nodeOverlays.has(id)).toBe(false);
      for (const id of [...edges, 'channel-receipt'])
        expect(inactive.edgeOverlays.has(id)).toBe(false);
    }

    const folded = highlight(doc, flow, 'bank');
    const foldedActive = applySimulationToFlowHighlight(folded, simulation);
    expect(foldedActive.nodeOverlays.get(bankPlaceholderId(doc))).toMatchObject(
      { participantRole: 'flow_member', sequences: [] },
    );
    const aggregateEdges = folded.stepParticipants
      .get(2)!
      .supportingEdgeIds.filter((id) => id.startsWith('__collapsed_edge:'));
    expect(aggregateEdges).toHaveLength(2);
    for (const id of aggregateEdges)
      expect(foldedActive.edgeOverlays.get(id)).toMatchObject({
        participantLink: 'context_link',
        badges: [],
      });
  });

  it('keeps side roles and their links independent of document visits, progress and branches', () => {
    const doc = model();
    doc.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'domain',
        id: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
        key: 'context.organization',
        name: 'Trading Organizations',
        label: '交易主体',
      },
      {
        type: 'entity',
        category: 'participant',
        kind: 'party',
        id: 'b5cccfe9-f19e-5916-aaf8-2c447f2b717c',
        key: 'firm',
        contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
        name: 'Company',
        label: '公司',
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'party',
        contextRef: 'buyer',
        id: 'df1357d6-6fcc-5719-a86c-df9c373e0c77',
        key: 'seller',
        name: 'Seller',
        label: '卖方',
      },
    );
    link(
      doc,
      'b5cccfe9-f19e-5916-aaf8-2c447f2b717c',
      '0dc43dae-9d64-5a47-a45a-83ae2520b774',
      'plays_role',
    );
    doc.entities.push({
      type: 'entity',
      category: 'participant',
      kind: 'party',
      id: 'supplier',
      key: 'party.supplier',
      contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      name: 'Supplier',
      label: '供货公司',
    });
    link(doc, 'supplier', 'df1357d6-6fcc-5719-a86c-df9c373e0c77', 'plays_role');
    link(doc, 'confirmation', 'df1357d6-6fcc-5719-a86c-df9c373e0c77');
    const flow = story(doc, 'main', [
      'request',
      'confirmation',
      'bank.start',
      'unlinked',
    ]);
    flow.steps[1]!.targetActorRef = 'df1357d6-6fcc-5719-a86c-df9c373e0c77';
    const base = highlight(doc, flow);
    const result = applySimulationToFlowHighlight(base, simulation);
    expect(base.actorNodeIds).toEqual(
      new Set([
        '0dc43dae-9d64-5a47-a45a-83ae2520b774',
        'df1357d6-6fcc-5719-a86c-df9c373e0c77',
        'b5cccfe9-f19e-5916-aaf8-2c447f2b717c',
        'supplier',
      ]),
    );
    expect(result.nodeIds.has('0dc43dae-9d64-5a47-a45a-83ae2520b774')).toBe(
      false,
    );
    expect(
      result.nodeOverlays.get('0dc43dae-9d64-5a47-a45a-83ae2520b774'),
    ).toMatchObject({
      participantRole: 'actor',
      sequences: [],
    });
    expect(
      result.nodeOverlays.get('df1357d6-6fcc-5719-a86c-df9c373e0c77')
        ?.participantRole,
    ).toBe('recipient');
    expect(
      result.nodeOverlays.get('b5cccfe9-f19e-5916-aaf8-2c447f2b717c')
        ?.participantRole,
    ).toBe('party');
    expect(
      result.edgeOverlays.get(
        'b5cccfe9-f19e-5916-aaf8-2c447f2b717c-0dc43dae-9d64-5a47-a45a-83ae2520b774',
      ),
    ).toMatchObject({
      participantLink: 'party_link',
      badges: [],
    });
    expect(
      result.edgeOverlays.get(
        'confirmation-df1357d6-6fcc-5719-a86c-df9c373e0c77',
      )?.participantLink,
    ).toBe('actor_link');
    expect(result.nodeOverlays.get('supplier')).toMatchObject({
      participantRole: 'party',
      sequences: [],
    });
    expect(
      result.edgeOverlays.get('supplier-df1357d6-6fcc-5719-a86c-df9c373e0c77'),
    ).toMatchObject({ participantLink: 'party_link', badges: [] });
    expect(result.orderedSteps.map((s) => s.progressState)).toEqual([
      'completed',
      'active',
      'upcoming',
      'blocked',
    ]);
    expect(result.nodeOverlays.get('confirmation')).toMatchObject({
      breached: true,
      forks: [fork],
    });
    expect(
      applySimulationToFlowHighlight(base, {
        ...simulation,
        activeStep: 1,
      }).nodeOverlays.get('df1357d6-6fcc-5719-a86c-df9c373e0c77')
        ?.participantRole,
    ).toBe('flow_member');
  });
  it('lights the visible evidence-role bridge for both ends and preserves numbered shared edges', () => {
    const doc = model();
    doc.entities.push({
      type: 'entity',
      id: 'e4e42632-5491-5201-aaff-61901468ecc3',
      key: 'socket',
      category: 'role',
      kind: 'evidence',
      name: 'Receipt',
      label: '凭据',
      contextRef: 'bank',
    });
    link(doc, 'request', 'e4e42632-5491-5201-aaff-61901468ecc3', 'plays_role');
    link(doc, 'bank.end', 'e4e42632-5491-5201-aaff-61901468ecc3');
    const flow = story(doc, 'bridge', ['request', 'bank.end', 'request']);
    const base = highlight(doc, flow);
    for (const sequence of [1, 2])
      expect(base.stepParticipants.get(sequence)?.roleifyEdgeIds).toEqual([
        'request-e4e42632-5491-5201-aaff-61901468ecc3',
      ]);
    expect(base.stepParticipants.get(3)?.roleifyEdgeIds).toEqual([]);
    const result = applySimulationToFlowHighlight(base, {
      ...simulation,
      blockedScenes: new Set([3]),
    });
    expect(
      result.edgeOverlays.get('request-e4e42632-5491-5201-aaff-61901468ecc3'),
    ).toMatchObject({
      participantLink: 'roleify_link',
      progressState: 'active',
      badges: [{ sequence: 2 }, { sequence: 3 }],
    });
    expect(result.nodeOverlays.get('request')?.progressState).toBe('completed');
  });
  it.each([1, 3, 7])(
    'matches confirmations to their causal request through %i intermediate steps',
    (count) => {
      const doc = model();
      const socket = 'receipt-role';
      doc.entities.push({
        type: 'entity',
        category: 'role',
        kind: 'evidence',
        id: socket,
        key: socket,
        contextRef: 'buyer',
        name: 'Receipt',
        label: '充值确认',
      });
      const request = doc.entities.find((entity) => entity.id === 'request');
      assert(request?.category === 'evidence');
      request.kind = 'fulfillment_request';
      link(doc, 'request', socket);
      for (const id of ['bank.start', 'bank.end']) {
        const provider = doc.entities.find((entity) => entity.id === id);
        assert(provider?.category === 'evidence');
        provider.kind = 'fulfillment_confirmation';
        link(doc, id, socket, 'plays_role');
      }
      const flow = story(doc, 'periods', [
        'request',
        ...Array.from({ length: count }, () => 'unlinked'),
        'request',
        'bank.start',
        'bank.end',
      ]);
      for (let i = 1; i <= count; i++) flow.steps[i]!.basedOn = [`s${i}`];
      // The newer request is closer, but unrelated to the first confirmation.
      flow.steps[count + 2]!.basedOn = [`s${count + 1}`];
      const base = highlight(doc, flow);
      for (const [sequence, provider] of [
        [1, 'bank.start'],
        [count + 3, 'bank.start'],
        [count + 2, 'bank.end'],
        [count + 4, 'bank.end'],
      ] as const) {
        expect(base.stepParticipants.get(sequence)?.roleifyEdgeIds).toEqual([
          `${provider}-${socket}`,
          `request-${socket}`,
        ]);
        const active = applySimulationToFlowHighlight(base, {
          ...simulation,
          activeStep: sequence,
        });
        expect(active.nodeOverlays.get(socket)).toMatchObject({
          participantRole: 'flow_member',
          sequences: [],
        });
        expect(
          active.edgeOverlays.get(`${provider}-${socket}`)?.participantLink,
        ).toBe('roleify_link');
      }
      expect(base.stepParticipants.get(2)?.roleifyEdgeIds).toEqual([]);

      const firstConfirmation = flow.steps[count + 2]!;
      const parents = [`s${count + 1}`, `s${count + 2}`];
      for (const basedOn of [parents, [...parents].reverse()]) {
        firstConfirmation.basedOn = basedOn;
        const merged = highlight(doc, flow);
        expect(merged.stepParticipants.get(1)?.roleifyEdgeIds).toEqual([]);
        expect(
          merged.stepParticipants.get(count + 2)?.roleifyEdgeIds,
        ).toContain(`bank.start-${socket}`);
      }
    },
  );
  it('preserves the identity of a folded actor and projects their role onto the visible placeholder', () => {
    const doc = model();
    doc.entities.push({
      type: 'entity',
      category: 'role',
      kind: 'party',
      contextRef: 'bank',
      id: '68cdde53-4ac4-5a21-a9b9-265d7e8eb67f',
      key: 'banker',
      name: 'Bank',
      label: '银行',
    });
    const flow = story(doc, 'main', ['confirmation', 'bank.start']);
    flow.steps[1]!.actorRef = '68cdde53-4ac4-5a21-a9b9-265d7e8eb67f';
    const result = applySimulationToFlowHighlight(
      highlight(doc, flow, 'bank'),
      simulation,
    );
    expect(result.stepParticipants.get(2)?.actorId).toBe(
      '68cdde53-4ac4-5a21-a9b9-265d7e8eb67f',
    );
    expect(result.nodeOverlays.get(bankPlaceholderId(doc))).toMatchObject({
      participantRole: 'actor',
      progressState: 'active',
    });
  });
});
