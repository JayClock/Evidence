import { describe, expect, it } from 'vitest';
import {
  createDomainGraph,
  resolveStorySteps,
} from '@evidence-poc/evidence-model-core';
import {
  createEmptyDomainModel,
  type DomainModelDocument,
  type DomainStoryAST,
  type RelationshipAST,
  type StoryStepAST,
} from '@evidence-poc/evidence-schema';
import {
  collapseContextProjection,
  computeFlowHighlight,
  computeFulfillmentLayout,
  rectContainsRect,
} from '../index.js';

function model() {
  const doc = createEmptyDomainModel({ entryContextRefs: ['buyer'] });
  for (const id of ['buyer', 'bank']) {
    doc.entities.push({
      type: 'entity',
      category: 'context',
      kind: 'contract',
      id,
      label: id,
    });
  }
  for (const id of [
    'request',
    'confirmation',
    'unlinked',
    'bank.start',
    'bank.middle',
    'bank.end',
  ]) {
    doc.entities.push({
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      id,
      label: id,
      contextRef: id.startsWith('bank.') ? 'bank' : 'buyer',
    });
  }
  doc.entities.push({
    type: 'entity',
    category: 'role',
    kind: 'party',
    id: 'role',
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
      actorRef: 'role',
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
    id,
    title: id,
    steps,
    ...extra,
  };
  doc.stories.push(flow);
  return flow;
}
function highlight(
  doc: DomainModelDocument,
  flow: DomainStoryAST,
  ...fold: string[]
) {
  const graph = createDomainGraph(doc);
  const projection = collapseContextProjection({
    graph,
    collapsedContextIds: new Set(fold),
  });
  const layout = computeFulfillmentLayout(
    projection.graph,
    'standard',
    projection.placeholders,
  );
  return computeFlowHighlight({
    graph,
    layout,
    projection,
    story: flow,
    resolvedSteps: resolveStorySteps(doc, flow.id),
  });
}

describe('computeFlowHighlight', () => {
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
    const layout = computeFulfillmentLayout(createDomainGraph(doc), 'standard');
    for (const id of result.nodeIds)
      expect(
        rectContainsRect(result.bounds!, layout.nodeById.get(id)!.worldBox),
      ).toBe(true);
    expect(result.bounds).not.toEqual(layout.bounds);
  });

  it('resolves every explicit predecessor, even when it is not the preceding sentence', () => {
    const doc = model();
    link(doc, 'confirmation', 'unlinked');
    const flow = story(doc, 'main', ['request', 'unlinked', 'confirmation']);
    flow.steps[2]!.basedOn = ['s1', 'main#s2'];
    const result = highlight(doc, flow);
    expect([...result.edgeIds].sort()).toEqual([
      'confirmation-request',
      'confirmation-unlinked',
    ]);
    expect(
      result.edgeOverlays.get('confirmation-request')?.badges[0]?.label,
    ).toBe('3a');
    expect(
      result.edgeOverlays.get('confirmation-unlinked')?.badges[0]?.label,
    ).toBe('3b');
    expect(result.orderedSteps[2]?.label).toBe('3');
    expect(result.nodeOverlays.get('unlinked')?.fallbackSequences).toEqual([2]);
  });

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

  it('marks only the rejected arrival and retains a status for a rejection without an edge', () => {
    const doc = model();
    const flow = story(doc, 'denied', ['request', 'confirmation', 'unlinked'], {
      kind: 'negative',
    });
    flow.steps[1]!.expectedStatus = 409;
    flow.steps[2]!.expectedStatus = 422;
    const result = highlight(doc, flow);
    expect(result.orderedSteps.map((b) => b.role)).toEqual([
      'primary',
      'negative',
      'negative',
    ]);
    expect(result.edgeOverlays.get('confirmation-request')).toMatchObject({
      blocked: true,
      reversed: true,
    });
    expect(result.nodeOverlays.get('unlinked')).toMatchObject({
      rejectedStatus: 422,
      fallbackSequences: [3],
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
              id: 'via',
              label: '协议',
              contextRef: 'buyer',
            }
          : {
              type: 'entity',
              category: 'role',
              kind: 'evidence',
              id: 'via',
              label: '凭据',
              contextRef: 'buyer',
            },
      );
      link(
        doc,
        'request',
        'via',
        kind === 'socket' ? 'plays_role' : 'references',
      );
      link(doc, 'unlinked', 'via');
      const flow = story(doc, 'denied', ['request', 'unlinked'], {
        kind: 'negative',
      });
      flow.steps[1]!.expectedStatus = 403;
      const result = highlight(doc, flow);
      expect(result.nodeOverlays.get('via')?.sequences).toEqual([2]);
      expect(result.edgeOverlays.get('request-via')).toMatchObject({
        reversed: false,
        blocked: false,
      });
      expect(result.edgeOverlays.get('unlinked-via')).toMatchObject({
        reversed: true,
        blocked: true,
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
      Array(3).fill('__collapsed_ctx:buyer:bank'),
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
    doc.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'contract',
        id: 'escrow',
        label: '托管',
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'other_evidence',
        id: 'escrow.note',
        label: '托管凭证',
        contextRef: 'escrow',
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'context',
        id: 'provider',
        label: '服务方',
        contextRef: 'buyer',
      },
    );
    link(doc, 'bank', 'provider', 'plays_role');
    link(doc, 'escrow', 'provider', 'plays_role');
    link(doc, 'escrow.note', 'confirmation');
    const flow = story(doc, 'main', ['confirmation', 'bank.start']);
    const result = highlight(doc, flow, 'bank', 'escrow');
    expect(result.orderedSteps[1]).toMatchObject({
      nodeId: 'provider',
      collapsedContextId: 'bank',
    });
    expect([...result.edgeOverlays.values()]).toMatchObject([
      { collapsedContextIds: ['bank'] },
    ]);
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
        id: 'seller',
        label: '卖方',
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'other_evidence',
        id: 'seller.note',
        label: '卖方凭证',
        contextRef: 'seller',
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'evidence',
        id: 'bank.socket',
        label: '银行凭证',
        contextRef: 'bank',
      },
    );
    link(doc, 'request', 'bank.socket');
    link(doc, 'seller.note', 'bank.socket');
    const flow = story(doc, 'main', ['request', 'seller.note']);
    expect(highlight(doc, flow).edgeIds.size).toBe(2);
    const folded = highlight(doc, flow, 'bank');
    expect(folded.edgeIds.size).toBe(0);
    expect(folded.nodeOverlays.get('seller.note')?.fallbackSequences).toEqual([
      2,
    ]);
  });
});
