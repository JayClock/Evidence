import { describe, expect, it } from 'vitest';
import {
  createEmptyDomainModel,
  EVIDENCE_KIND_LABELS,
  EVIDENCE_TIME_ATTRIBUTES,
  type EntityAST,
  type DomainStoryAST,
  type RelationshipAST,
} from '@evidence/schema';
import { createDomainGraph } from './graph.js';
import { inspectModelHealth } from './modelHealth.js';

const evidence = (
  id: string,
  kind: Extract<EntityAST, { category: 'evidence' }>['kind'],
  contextRef?: string,
) =>
  ({
    type: 'entity',
    category: 'evidence',
    id,
    key: id,
    name: kind.replaceAll('_', ' '),
    label: EVIDENCE_KIND_LABELS[kind],
    kind,
    contextRef: contextRef as string,
  }) as const;
const context = (
  id: string,
  kind: Extract<EntityAST, { category: 'context' }>['kind'],
  rootRefs?: string[],
) =>
  ({
    type: 'entity',
    category: 'context',
    id,
    key: id,
    name: 'Service Agreement',
    label: '服务协议',
    kind,
    ...(rootRefs && { rootRefs }),
  }) as const;
const role = (
  id: string,
  kind: 'party' | 'evidence' | 'context' | 'domain',
  contextRef: string,
) =>
  ({
    type: 'entity',
    category: 'role',
    id,
    key: id,
    name: 'Service Provider',
    label: '服务方',
    kind,
    contextRef,
  }) as const;
const thing = (id: string) =>
  ({
    type: 'entity',
    category: 'participant',
    kind: 'thing',
    id,
    key: id,
    name: 'Product',
    label: '商品',
    contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
  }) as const;
const edge = (
  sourceRef: string,
  targetRef: string,
  extra?: Partial<RelationshipAST>,
): RelationshipAST => ({
  type: 'relationship',
  id: `relation.${sourceRef}-${targetRef}`,
  label: '关联',
  kind: 'references',
  sourceRef,
  targetRef,
  ...extra,
});
const time = (timeRole: 'start' | 'occurrence' | 'deadline') => ({
  name:
    timeRole === 'occurrence'
      ? EVIDENCE_TIME_ATTRIBUTES.fulfillment_confirmation.occurrence
      : EVIDENCE_TIME_ATTRIBUTES.fulfillment_request[timeRole],
  label: timeRole,
  meaning: timeRole,
  valueType: 'timestamp' as const,
  required: true,
  keyData: true,
  timeRole,
});
const scan = (
  entities: EntityAST[] = [],
  relationships: RelationshipAST[] = [],
  stories: DomainStoryAST[] = [],
) =>
  inspectModelHealth(
    createDomainGraph({
      ...createEmptyDomainModel(),
      entities,
      relationships,
      stories,
    }),
  );

const request = {
  ...evidence('request.work', 'fulfillment_request', 'context.contract'),
  responsibleRoleRef: 'ad5393f6-2fd7-5e92-a918-b24b938e4023',
  attributes: [time('start'), time('deadline')],
};
const result = {
  ...evidence(
    'confirmation.work',
    'fulfillment_confirmation',
    'context.contract',
  ),
  responsibleRoleRef: '0daf1e87-9acc-54b2-a897-59214486c87b',
  attributes: [time('occurrence')],
};
const contractContext = context('context.contract', 'contract', [
  'contract.work',
]);
const binding = edge(result.id, request.id);

const ids = (report: ReturnType<typeof scan>) =>
  report.issues.map(({ id }) => id);

describe('履约建模法 health advisories', () => {
  it('checks the subject of a socket-closed request and recognizes indirect confirmations', () => {
    const socket = role('role.payment', 'evidence', contractContext.id);
    const child = { ...result, id: 'ccc27bf1-719b-5649-a106-b4000f5f7cb9' };
    const entities = [contractContext, request, socket, result, child];
    const uses = edge(request.id, socket.id);
    const report = ids(scan(entities, [uses]));
    expect(report).toContain(`missing_subject_matter:${request.id}`);
    expect(report).toContain(`unbound_role_socket:${socket.id}`);
    expect(
      ids(scan(entities, [uses, binding, edge(child.id, result.id)])),
    ).not.toContain(`unpaired_fulfillment_stub:${child.id}`);
  });

  it('flags a request window missing its deadline', () => {
    expect(ids(scan([{ ...request, attributes: [time('start')] }]))).toContain(
      `temporal_semantic_mismatch:${request.id}`,
    );
    expect(ids(scan([request]))).not.toContain(
      `temporal_semantic_mismatch:${request.id}`,
    );
  });
  it('advises on undeclared amounts or rates in contract fulfillment only', () => {
    const amount = {
      name: 'paid_minor_units',
      label: '实付',
      meaning: '实际付款',
      valueType: 'int',
      required: false,
      keyData: true,
    } as const;
    const rate = {
      ...amount,
      name: 'feeRate',
      label: '费率',
      valueType: 'decimal',
    } as const;
    const quantity = { ...amount, name: 'quantity', label: '数量' };
    const findings = (entities: EntityAST[]) =>
      scan([contractContext, ...entities]).issues.filter(
        ({ code }) => code === 'untraced_key_amount',
      );
    expect(
      findings([
        { ...result, attributes: [amount, rate] },
        { ...request, attributes: [quantity] },
        {
          ...evidence('proof.refund', 'other_evidence', contractContext.id),
          attributes: [rate],
        },
        {
          ...evidence('proof.unassigned', 'other_evidence'),
          stage: 'fulfillment',
          attributes: [amount],
        },
        {
          ...evidence('proof.terms', 'contract', contractContext.id),
          attributes: [amount],
        },
      ]),
    ).toEqual([
      expect.objectContaining({
        targetNodeId: result.id,
        dimension: 'responsibility',
        severity: 'notice',
        inquiry: { nodeId: result.id, kind: 'trace' },
      }),
      expect.objectContaining({
        targetNodeId: 'proof.refund',
        severity: 'notice',
      }),
    ]);
    expect(
      findings([
        {
          ...result,
          attributes: [
            { ...amount, source: { kind: 'fact' } },
            { ...rate, derivedByRuleRef: 'rule.fee-rate' },
            { ...amount, name: 'other_amount', keyData: false },
          ],
        },
      ]),
    ).toEqual([]);
  });

  it('does not score an empty board, channel responses or evidence notes', () => {
    const report = scan(
      [
        evidence('rfp.work', 'rfp'),
        evidence('proposal.work', 'proposal'),
        {
          ...evidence('evidence.note', 'other_evidence'),
          notes: '不改变业务事实的备注',
        },
      ],
      [edge('proposal.work', 'rfp.work')],
    );
    expect(report).toEqual(scan());
    expect(report.overallScore).toBeNull();
    expect(report.issues).toEqual([]);
  });

  it('detects a missing timeout outcome even when a normal confirmation exists, and a later open compensation', () => {
    const comp = { ...request, id: '03f0f473-b8f8-5527-a109-5596eb59911d' };
    const handoff = evidence(
      'evidence.handoff',
      'other_evidence',
      'context.contract',
    );
    const first = [request, result];
    const stories: DomainStoryAST[] = [
      {
        type: 'story',
        id: 'delivery',
        title: '交付',
        kind: 'primary',
        primaryContextRef: request.contextRef!,
        steps: [
          {
            id: 'start',
            sequence: 1,
            actorRef: 'ad5393f6-2fd7-5e92-a918-b24b938e4023',
            activity: '发起',
            workObjectRef: request.id,
            asOf: '2026-01-01T00:00:00Z',
            basedOn: [],
            values: {},
          },
        ],
      },
    ];
    expect(scan(first, [binding], stories).issues).toContainEqual(
      expect.objectContaining({
        id: 'dead_end_request:request.work',
        inquiry: { kind: 'story', nodeId: request.id },
      }),
    );
    const chain = [...first, comp, handoff];
    const edges = [
      binding,
      edge(comp.id, request.id, { flowKind: 'breach_compensation' }),
    ];
    const findings = ids(scan(chain, edges));
    expect(findings).not.toContain('dead_end_request:request.work');
    expect(findings).toContain(
      'unhedged_breach_chain:03f0f473-b8f8-5527-a109-5596eb59911d',
    );
    const closed = scan(
      chain,
      [
        ...edges,
        edge(handoff.id, comp.id, {
          flowKind: 'escalation',
          terminalRemedyKind: 'lawsuit',
        }),
      ],
      stories,
    );
    expect(
      closed.issues
        .filter((issue) => issue.code !== 'missing_story_step')
        .map(({ code, inquiry }) => ({ code, inquiry })),
    ).toEqual([
      {
        code: 'missing_breach_rule',
        inquiry: { kind: 'story', nodeId: comp.id },
      },
      {
        code: 'missing_breach_rule',
        inquiry: { kind: 'story', nodeId: request.id },
      },
    ]);
  });

  it('finds party, responsibility, time and pairing gaps without treating auxiliary proof as a confirmation', () => {
    const owner = role(
      'ad5393f6-2fd7-5e92-a918-b24b938e4023',
      'party',
      contractContext.id,
    );
    const party: EntityAST = {
      type: 'entity',
      category: 'participant',
      kind: 'party',
      id: 'b01ec539-89bb-5fc7-ad16-39f9d13cd446',
      key: 'party.owner',
      contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      name: 'Owner',
      label: '主体',
    };
    const contract = {
      ...evidence('contract.work', 'contract', contractContext.id),
      roleRefs: [owner.id],
    };
    const draft = evidence('confirmation.unbound', 'fulfillment_confirmation');
    const proof = evidence(
      '45a622c1-3197-5480-a625-065b11b5859a',
      'other_evidence',
      contractContext.id,
    );
    const entities = [
      contractContext,
      owner,
      context(party.contextRef, 'domain', [party.id]),
      party,
      contract,
      request,
      result,
      draft,
      proof,
    ];
    const edges = [binding, edge(proof.id, result.id)];
    expect(ids(scan(entities, edges))).toEqual([
      'dead_end_request:request.work',
      'vacant_responsibility:confirmation.unbound',
      'unbound_party_role:ad5393f6-2fd7-5e92-a918-b24b938e4023',
      'unpaired_fulfillment_stub:confirmation.unbound',
      'missing_story_step:confirmation.unbound',
      'missing_story_step:confirmation.work',
      'missing_story_step:request.work',
      'missing_subject_matter:request.work',
      'temporal_semantic_mismatch:confirmation.unbound',
    ]);
    expect(
      ids(
        scan(entities, [
          ...edges,
          edge(party.id, owner.id, { kind: 'plays_role' }),
        ]),
      ),
    ).not.toContain('unbound_party_role:ad5393f6-2fd7-5e92-a918-b24b938e4023');
  });

  it('accepts a subject on a proof and flags unused things', () => {
    const proof = evidence(
      '45a622c1-3197-5480-a625-065b11b5859a',
      'other_evidence',
      contractContext.id,
    );
    const goods = thing('9d4a111b-128b-52ff-a841-6314c3f7b64b');
    const unused = thing('thing.unused');
    const entities = [request, result, proof, goods, unused, contractContext];
    const report = scan(entities, [
      binding,
      edge(proof.id, result.id),
      edge(proof.id, goods.id),
    ]);
    expect(report.dimensions.boundary).toEqual({
      checks: 3,
      issueCount: 1,
      score: 67,
    });
    expect(ids(report)).toEqual([
      'dead_end_request:request.work',
      'missing_story_step:confirmation.work',
      'missing_story_step:request.work',
      'orphan_subject_matter:thing.unused',
    ]);
  });

  it('reports cross-contract confirmation links as advice, and recognizes a bound capability socket', () => {
    const support = context('context.support', 'contract');
    const receipt = {
      ...result,
      id: '57fafbe5-ba31-5170-a074-f0a49c5c4a0a',
      contextRef: support.id,
    };
    const socket = role('role.payment', 'evidence', contractContext.id);
    const direct = edge(result.id, receipt.id);
    const uses = edge(result.id, socket.id);
    const provides = edge(receipt.id, socket.id, { kind: 'plays_role' });
    const entities = [
      contractContext,
      support,
      request,
      result,
      receipt,
      socket,
    ];
    const before = scan(entities, [binding, direct, uses]);
    expect(
      before.issues.filter(({ dimension }) => dimension === 'variation'),
    ).toMatchObject([
      {
        code: 'direct_foreign_confirmation',
        severity: 'review',
        targetNodeId: result.id,
        relatedNodeIds: [receipt.id],
      },
      {
        code: 'unbound_role_socket',
        targetNodeId: socket.id,
        inquiry: { nodeId: result.id, kind: 'trace' },
      },
    ]);
    const after = scan(entities, [binding, provides, uses]);
    expect(after.dimensions.variation).toEqual({
      checks: 1,
      score: 100,
      issueCount: 0,
    });
    expect(after).toEqual(
      scan([...entities].reverse(), [uses, provides, binding]),
    );
    const placeholder = role('wallet', 'context', contractContext.id);
    const provision = edge(placeholder.id, socket.id, { kind: 'plays_role' });
    expect(
      scan([...entities, placeholder], [binding, uses, provision]).dimensions
        .variation,
    ).toEqual(after.dimensions.variation);
    expect(
      ids(
        scan(
          [...entities, { ...placeholder, contextRef: support.id }],
          [uses, provision],
        ),
      ),
    ).toContain(`unbound_role_socket:${socket.id}`);
  });
});
