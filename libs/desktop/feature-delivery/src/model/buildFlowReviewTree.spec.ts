import { describe, expect, it } from 'vitest';
import {
  columnSubscriptionReviewPreview,
  flowReviewPreview,
  multiContractReviewPreview,
  reviewRoute,
} from '@evidence-poc/desktop-testing/liveDelivery';
import {
  buildFlowReviewTree,
  type FlowReviewNode,
} from './buildFlowReviewTree';
import { filterFlowSpine } from './filterFlowSpine';

const ids = (nodes: readonly FlowReviewNode[]) =>
  nodes.map((node) => node.route.id);

describe('business flow review tree', () => {
  it('indexes memberships by story and role while retaining repeated visits and unbound steps in order', () => {
    const tree = buildFlowReviewTree(flowReviewPreview());
    expect(tree.byStoryId.get('denied')?.forkSequence).toBe(3);
    expect(tree.byRouteId.get('refund')?.storyRefs).toEqual([
      { storyId: 'late', kind: 'breach_branch', role: 'breach' },
      { storyId: 'denied', kind: 'negative', role: 'shared' },
      { storyId: 'denied', kind: 'negative', role: 'negative' },
    ]);
    const refs = (
      story: string,
      filter: Parameters<typeof filterFlowSpine>[1],
    ) => filterFlowSpine(tree, filter, story).steps.map((s) => s.ref);
    expect(refs('denied', 'all')).toEqual([
      'purchase#sign',
      'purchase#ship',
      'late#1',
      'denied#1',
      'denied#draft',
    ]);
    expect(refs('late', 'branches')).toEqual(['late#1', 'late#3']);
    expect(refs('denied', 'branches')).toEqual(['denied#1']);
    expect(refs('denied', 'changes')).toEqual(['late#1', 'denied#1']);
    expect(refs('denied', 'blocks')).toEqual([
      'late#1',
      'denied#1',
      'denied#draft',
    ]);
    expect(filterFlowSpine(tree, 'all', 'deleted-story').matches.size).toBe(
      tree.byRouteId.size,
    );
  });
  it('keeps every domain operation under its aggregate and only independent evidence in the query fallback', () => {
    const input = columnSubscriptionReviewPreview();
    const tree = buildFlowReviewTree(input);
    const domain = tree.domainContexts[0]!;
    expect(tree.ungroupedStages).toEqual([]);
    expect(ids(tree.standaloneReads)).toEqual(['product']);
    expect(tree.byRouteId.size).toBe(input.reviewRoutes.length);
    expect(tree.domainNodeByRouteId.size).toBe(6);
    expect(tree.stats).toMatchObject({
      domainResourceCount: 4,
      domainWriteCount: 2,
      contractWriteCount: 9,
    });
    expect(domain.roots.map(({ entityRef }) => entityRef)).toEqual([
      'party.publisher',
      'thing.topic',
    ]);
    const [publisher, topic] = domain.roots;
    const column = publisher!.children[0]!;
    const chapter = column.children[0]!;
    expect(column.primaryRoute.route.id).toBe('column');
    expect(ids(column.attachedReads)).toEqual(['column-detail']);
    expect(tree.domainNodeByRouteId.get('column-detail')).toBe(column);
    expect(chapter).toMatchObject({
      breadcrumb: ['发布者', '专栏', '章节'],
      primaryRoute: { route: { id: 'chapter', method: 'GET' } },
    });
    expect(column.children.map(({ entityRef }) => entityRef)).toEqual([
      'thing.chapter',
    ]);
    expect(topic?.relatedEntityRefs).toEqual(['party.publisher']);
    expect(filterFlowSpine(tree, 'domain', null).matches).toEqual(
      new Set(tree.domainNodeByRouteId.keys()),
    );
    const contracts = filterFlowSpine(tree, 'contract', null).matches;
    expect(contracts.has('ship')).toBe(true);
    expect(contracts.has('column')).toBe(false);
    expect(contracts.has('product')).toBe(false);
  });

  it('keeps the full aggregate path when a descendant operation matches a change or blocker', () => {
    const input = columnSubscriptionReviewPreview();
    const chapter = input.reviewRoutes.find(({ id }) => id === 'chapter')!;
    const tree = buildFlowReviewTree({
      ...input,
      diff: {
        ...input.diff!,
        changes: [
          {
            id: 'endpoint-added',
            level: 1,
            operation: 'get',
            path: chapter.path,
            text: '新增章节查询',
          },
        ],
      },
      issues: [{ ...input.issues[0]!, targetNodeId: chapter.entityRef }],
    });
    for (const filter of ['changes', 'blocks'] as const) {
      const result = filterFlowSpine(tree, filter, null);
      expect(result.matches).toEqual(new Set(['chapter']));
      expect(result.visible).toEqual(
        new Set(['publisher', 'column', 'chapter']),
      );
      expect(result.firstId).toBe('chapter');
    }
  });
  it('orders business stages and keeps nested remedies and their results with the breached request', () => {
    const input = flowReviewPreview();
    const tree = buildFlowReviewTree(input);
    expect(tree.flows[0]!.stages.map((stage) => ids(stage.nodes))).toEqual([
      ['rfp', 'quote'],
      ['agreement'],
      ['pay', 'ship'],
    ]);
    const ship = tree.byRouteId.get('ship')!;
    expect(ids(ship.confirmations)).toEqual(['receipt']);
    expect(ids(ship.breachBranches)).toEqual(['refund']);
    const refund = ship.breachBranches[0]!;
    expect(ids(refund.confirmations)).toEqual(['refund-result']);
    expect(refund.confirmations[0]?.flowLane).toBe('breach_compensation');
    expect(ids(refund.breachBranches)).toEqual(['dispute']);
    expect(refund.breachBranches[0]?.flowLane).toBe('escalation');
    expect(ship.hasBreachCoverage).toBe(true);
    expect(tree.byRouteId.get('pay')?.hasBreachCoverage).toBe(false);
    expect(ship.attachedReads.map((read) => read.id)).toEqual(['read-ship']);
    expect(ids(tree.standaloneReads)).toEqual(['product']);
    expect(tree.byRouteId.size).toBe(input.reviewRoutes.length);
    expect(tree.stats).toEqual({
      domainResourceCount: 0,
      domainWriteCount: 0,
      contractWriteCount: 9,
      primaryWriteCount: 6,
      breachBranchCount: 2,
      readCount: 2,
      uncoveredRequestCount: 1,
      breakingRouteCount: 1,
    });
  });

  it('orders dependent requests by actual next steps and indexes shared confirmations and repeated entrances once', () => {
    const input = flowReviewPreview();
    const shared = reviewRoute('shared', 'confirm', {
      requestRefs: ['pay', 'ship'],
    });
    const refund = input.reviewRoutes.find((r) => r.id === 'refund')!;
    const otherEntrance = {
      ...refund,
      id: 'refund-from-pay',
      breachBranch: { ...refund.breachBranch!, breachedRequestRef: 'pay' },
    };
    const tree = buildFlowReviewTree({
      ...input,
      reviewRoutes: [...input.reviewRoutes, shared, otherEntrance],
      hypermedia: [
        ...input.hypermedia,
        {
          fromRouteId: 'receipt',
          toRouteId: 'pay',
          method: 'POST',
          href: '/pay',
          rel: 'ev:request-pay',
        },
      ],
    });
    expect(
      ids(
        tree.flows[0]!.stages.find(({ key }) => key === 'fulfillment')!.nodes,
      ),
    ).toEqual(['ship', 'pay']);
    for (const id of ['pay', 'ship'])
      expect(tree.byRouteId.get(id)?.confirmations).toContain(
        tree.byRouteId.get('shared'),
      );
    expect(ids(tree.byRouteId.get('pay')!.breachBranches)).toEqual([
      'refund-from-pay',
    ]);
    for (const id of ['refund', 'refund-from-pay'])
      expect(tree.byRouteId.get(id)?.breachBranches[0]).toBe(
        tree.byRouteId.get('dispute'),
      );
  });

  it('shows shared channel operations in both flows and counts each operation once', () => {
    const input = multiContractReviewPreview();
    const original = buildFlowReviewTree(input);
    const channelIds = input.contractFlows[0]!.preContractContextIds;
    const tree = buildFlowReviewTree({
      ...input,
      contractFlows: input.contractFlows.map((flow) => ({
        ...flow,
        preContractContextIds: channelIds,
      })),
    });
    expect(tree.flows.map((flow) => ids(flow.stages[0]!.nodes))).toEqual([
      ['rfp', 'quote'],
      ['rfp', 'quote'],
    ]);
    expect(tree.stats).toEqual(original.stats);
  });

  it('keeps each contract’s stages, children and reads within its projected flow', () => {
    const input = multiContractReviewPreview();
    const core = input.contractFlows[0]!;
    const bank = input.contractFlows[1]!;
    const tree = buildFlowReviewTree({
      ...input,
      reviewRoutes: [
        ...input.reviewRoutes,
        reviewRoute('bank-sign', 'sign', {
          contractRef: bank.contractRef,
          contextRef: 'unknown',
        }),
        reviewRoute('bank-receipt', 'confirm', {
          contractRef: null,
          contextRef: bank.contextId,
          requestRef: 'ship',
        }),
        reviewRoute('bank-query', 'read', {
          contractRef: null,
          contextRef: bank.contextId,
          entityRef: 'ship',
        }),
      ],
    });
    expect(
      tree.flows.map(({ contextId, dependsOnContextIds, stages }) => ({
        contextId,
        dependsOnContextIds,
        stages: stages.map(({ nodes }) => ids(nodes)),
      })),
    ).toEqual([
      {
        contextId: core.contextId,
        dependsOnContextIds: [bank.contextId],
        stages: [['rfp', 'quote'], ['agreement'], ['pay', 'ship']],
      },
      {
        contextId: bank.contextId,
        dependsOnContextIds: [],
        stages: [
          [],
          ['a-bank', 'bank-sign'],
          ['bank-query', 'bank-receipt', 'bank-transfer'],
        ],
      },
    ]);
    expect(ids(tree.byRouteId.get('ship')!.confirmations)).toEqual(['receipt']);
    expect(
      tree.byRouteId.get('ship')!.attachedReads.map(({ id }) => id),
    ).toEqual(['read-ship']);
    expect(ids(tree.standaloneReads)).toEqual(['product']);
    expect(tree.byRouteId.get('receipt')?.nextEdges[0]?.toRouteId).toBe(
      'bank-transfer',
    );
    expect(tree.ungroupedStages).toEqual([]);
  });

  it('keeps unassigned routes filterable without matching null contract references or crossing fallback contexts', () => {
    const input = flowReviewPreview();
    const draft = {
      ...input.contractFlows[0]!,
      contextId: '0151f678-7d58-54de-aa51-4765f84d66f8',
      contractRef: null,
      preContractContextIds: [],
    };
    const owner = { contractRef: null, contextRef: 'orphan-channel' };
    const tree = buildFlowReviewTree({
      ...input,
      contractFlows: [draft],
      preview: {
        ...input.preview,
        services: [
          {
            id: '35fef3f1-d91c-52bf-a1df-10ae85c7ccdb',
            contextRef: owner.contextRef,
            name: '待关联签约的渠道',
            kind: 'channel',
            routeCount: 2,
            routes: ['orphan-rfp', 'orphan-propose'],
            routePrefixes: [],
            supplies: [],
            consumes: [],
            notes: '',
          },
        ],
      },
      reviewRoutes: [
        reviewRoute('draft-sign', 'sign', {
          ...owner,
          contextRef: '0151f678-7d58-54de-aa51-4765f84d66f8',
        }),
        reviewRoute('orphan-propose', 'propose', owner),
        reviewRoute('orphan-rfp', 'open', owner),
        reviewRoute('ship', 'request', {
          ...owner,
          contextRef: 'unassigned-one',
        }),
        reviewRoute('receipt', 'confirm', {
          ...owner,
          contextRef: 'unassigned-two',
          requestRef: 'ship',
        }),
      ],
      issues: [{ ...input.issues[0]!, targetNodeId: 'orphan-propose' }],
    });
    expect(tree.flows[0]!.stages.map(({ nodes }) => ids(nodes))).toEqual([
      [],
      ['draft-sign'],
      [],
    ]);
    expect(tree.flows[1]).toMatchObject({
      contextId: owner.contextRef,
      unlinkedChannel: true,
    });
    expect(ids(tree.flows[1]!.stages[0]!.nodes)).toEqual([
      'orphan-rfp',
      'orphan-propose',
    ]);
    expect(tree.ungroupedStages.map(({ nodes }) => ids(nodes))).toEqual([
      ['ship', 'receipt'],
    ]);
    expect(tree.byRouteId.get('ship')!.confirmations).toEqual([]);
    expect(filterFlowSpine(tree, 'blocks', null).firstId).toBe(
      'orphan-propose',
    );
    expect(filterFlowSpine(tree, 'all', null).matches.size).toBe(
      tree.byRouteId.size,
    );
  });

  it('breaks ties between ready routes by ID regardless of HAL edge order', () => {
    const input = flowReviewPreview();
    const reviewRoutes = ['a', 'b', 'c', 'd'].map((id) =>
      reviewRoute(id, 'request'),
    );
    const hypermedia = ['d', 'c'].map((fromRouteId) => ({
      fromRouteId,
      toRouteId: 'a',
      rel: 'ev:request-a',
      method: 'POST' as const,
      href: '/a',
    }));
    for (const edges of [hypermedia, [...hypermedia].reverse()]) {
      const tree = buildFlowReviewTree({
        ...input,
        reviewRoutes,
        hypermedia: edges,
      });
      expect(
        ids(
          tree.flows[0]!.stages.find(({ key }) => key === 'fulfillment')!.nodes,
        ),
      ).toEqual(['b', 'c', 'd', 'a']);
    }
  });

  it('keeps method-specific changes and blockers distinct from model-wide, removed and entity diagnostics', () => {
    const input = flowReviewPreview();
    const tree = buildFlowReviewTree({
      ...input,
      diff: {
        ...input.diff!,
        changes: [
          ...input.diff!.changes,
          {
            id: 'endpoint-added',
            level: 1,
            operation: 'get',
            path: '/ship',
            text: '新增',
          },
          {
            id: 'new-option',
            level: 1,
            operation: 'POST',
            path: '/ship',
            text: '选填字段',
          },
        ],
      },
      issues: [
        ...input.issues,
        {
          issueId: 'get',
          code: 'API_BREAKING_CHANGE',
          source: 'audit_api',
          severity: 'block',
          message: '读取变更',
          targetNodeId: 'ship',
          apiOperation: { method: 'GET', path: '/ship' },
        },
        {
          issueId: 'removed',
          code: 'API_BREAKING_CHANGE',
          source: 'audit_api',
          severity: 'block',
          message: '旧路由',
          targetNodeId: 'ship',
          apiOperation: { method: 'POST', path: '/old' },
        },
        {
          issueId: 'field',
          code: 'API_EXAMPLE_INVALID',
          source: 'audit_api',
          severity: 'warn',
          message: '字段缺失',
          targetNodeId: 'ship#id',
        },
        {
          issueId: 'global',
          code: 'API_BASELINE_INVALID',
          source: 'audit_api',
          severity: 'block',
          message: '基线无效',
        },
      ],
    });
    expect(tree.byRouteId.get('read-ship')).toMatchObject({
      diffBadge: 'added',
      diffSeverity: 'info',
      issueSeverity: 'block',
    });
    expect(
      tree.byRouteId.get('read-ship')?.issues.map((i) => i.issueId),
    ).toEqual(['get', 'field']);
    expect(tree.byRouteId.get('ship')).toMatchObject({
      diffBadge: 'modified',
      issueSeverity: 'warn',
    });
    expect(tree.byRouteId.get('refund')).toMatchObject({
      diffBadge: 'breaking',
      diffSeverity: 'breaking',
      issueSeverity: 'block',
    });
    expect(tree.byRouteId.get('ship')?.issues.map((i) => i.issueId)).toEqual([
      'field',
    ]);
    const blocked = filterFlowSpine(tree, 'blocks', null);
    expect(blocked.matches).toEqual(new Set(['read-ship', 'refund']));
    expect(blocked.visible.has('ship')).toBe(true);
    expect(blocked.visible.has('pay')).toBe(false);
  });

  it('keeps cyclic or disconnected authoring drafts inspectable', () => {
    const input = flowReviewPreview();
    const a = reviewRoute('a', 'compensate', {
      breachBranch: {
        kind: 'breach_compensation',
        relationshipRef: 'a-b',
        breachedRequestRef: 'b',
      },
    });
    const b = reviewRoute('b', 'compensate', {
      breachBranch: {
        kind: 'breach_compensation',
        relationshipRef: 'b-a',
        breachedRequestRef: 'a',
      },
    });
    const orphan = reviewRoute('orphan', 'confirm', { requestRef: 'absent' });
    const tree = buildFlowReviewTree({
      ...input,
      reviewRoutes: [b, a, orphan],
    });
    expect(tree.byRouteId.size).toBe(3);
    expect(
      tree.flows[0]!.stages.find(({ key }) => key === 'fulfillment')?.nodes,
    ).toContain(tree.byRouteId.get('orphan'));
    expect(filterFlowSpine(tree, 'all', null).matches.size).toBe(3);
  });
});
