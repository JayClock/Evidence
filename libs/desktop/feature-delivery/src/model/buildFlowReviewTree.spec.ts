import { describe, expect, it } from 'vitest';
import {
  columnSubscriptionReviewPreview,
  flowReviewPreview,
  multiContractReviewPreview,
  reviewRoute,
  reviewNetworkEdge,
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
    expect(tree.byStoryId.has('denied')).toBe(false);
    expect(tree.byRouteId.get('refund')?.negativeCases).toMatchObject([
      { origin: 'rule_counterexample', status: 409 },
    ]);
    const result = filterFlowSpine(tree, 'branches', 'late');
    expect(result.steps.map(({ ref }) => ref)).toEqual(['late#1', 'late#3']);
  });
  it('keeps every domain operation under its aggregate and only independent evidence in the query fallback', () => {
    const input = columnSubscriptionReviewPreview();
    const tree = buildFlowReviewTree(input);
    expect(ids(tree.standaloneReads)).toEqual(['product']);
    expect(tree.byRouteId.size).toBe(input.reviewRoutes.length);
    expect(tree.domainNodeByRouteId.size).toBe(6);
    expect(tree.stats).toMatchObject({
      domainResourceCount: 4,
      contractWriteCount: 9,
    });
    expect(tree.domainResources.map(({ entityRef }) => entityRef)).toEqual([
      'party.publisher',
      'thing.topic',
    ]);
    const [publisher, topic] = tree.domainResources;
    const column = publisher!.children[0]!;
    const chapter = column.children[0]!;
    expect(column.primaryRoute.route.id).toBe('column-detail');
    expect(ids(column.attachedReads)).toEqual(['column']);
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
        new Set(['publisher-detail', 'column-detail', 'chapter']),
      );
      expect(result.firstId).toBe('chapter');
    }
  });
  it('orders business stages and keeps flat remedies and their results with the breached request', () => {
    const input = flowReviewPreview();
    const tree = buildFlowReviewTree(input);
    expect(tree.stages.map((stage) => ids(stage.nodes))).toEqual([
      ['rfp', 'quote'],
      ['agreement'],
      ['pay', 'ship'],
    ]);
    const ship = tree.byRouteId.get('ship')!;
    expect(ids(ship.confirmations)).toEqual(['receipt']);
    expect(
      ship.breachChain.map(({ node, depth, breachedRequestRef }) => [
        node.route.id,
        depth,
        breachedRequestRef,
      ]),
    ).toEqual([
      ['refund', 1, 'ship'],
      ['dispute', 2, 'refund'],
    ]);
    const refund = ship.breachChain[0]!.node;
    expect(ids(refund.confirmations)).toEqual(['refund-result']);
    expect(refund.confirmations[0]?.flowLane).toBe('breach_compensation');
    expect(refund.breachChain).toEqual([]);
    expect(ship.breachChain[1]?.node.flowLane).toBe('escalation');
    expect(ship.hasBreachCoverage).toBe(true);
    expect(tree.byRouteId.get('pay')?.hasBreachCoverage).toBe(false);
    expect(ship.attachedReads.map((read) => read.id)).toEqual(['read-ship']);
    expect(ids(tree.standaloneReads)).toEqual(['product']);
    expect(tree.byRouteId.size).toBe(input.reviewRoutes.length);
    expect(tree.stats).toEqual({
      domainResourceCount: 0,
      contractWriteCount: 9,
      primaryWriteCount: 6,
      breachBranchCount: 2,
      readCount: 2,
      uncoveredRequestCount: 1,
      breakingRouteCount: 1,
    });
  });

  it('orders actual next steps and references an already expanded terminal even through another entrance', () => {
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
    const dispute = input.reviewRoutes.find((r) => r.id === 'dispute')!;
    const terminalEntrance = {
      ...dispute,
      id: 'dispute-from-pay',
      path: '/pay/handoffs/dispute',
      breachBranch: {
        ...dispute.breachBranch!,
        relationshipRef: 'rule.pay',
        breachedRequestRef: 'pay',
      },
    };
    const tree = buildFlowReviewTree({
      ...input,
      reviewRoutes: [
        ...input.reviewRoutes,
        shared,
        otherEntrance,
        terminalEntrance,
      ],
      preview: {
        ...input.preview,
        network: {
          ...input.preview.network,
          edges: [
            ...input.preview.network.edges,
            reviewNetworkEdge('receipt', 'pay', 'ev:request-pay', 'POST'),
          ],
        },
      },
    });
    expect(
      ids(tree.stages.find(({ key }) => key === 'fulfillment')!.nodes),
    ).toEqual(['ship', 'pay']);
    for (const id of ['pay', 'ship'])
      expect(tree.byRouteId.get(id)?.confirmations).toContain(
        tree.byRouteId.get('shared'),
      );
    const ship = tree.byRouteId.get('ship')!;
    const pay = tree.byRouteId.get('pay')!;
    expect(
      ship.breachChain.map(({ node, sharedReferenceOfRouteId }) => [
        node.route.id,
        sharedReferenceOfRouteId,
      ]),
    ).toEqual([
      ['refund', undefined],
      ['dispute', undefined],
    ]);
    expect(
      pay.breachChain.map(
        ({ node, depth, isRuleBranch, sharedReferenceOfRouteId }) => [
          node.route.id,
          depth,
          isRuleBranch,
          sharedReferenceOfRouteId,
        ],
      ),
    ).toEqual([
      ['dispute-from-pay', 1, true, 'dispute'],
      ['refund-from-pay', 1, true, undefined],
      ['dispute', 2, false, 'dispute'],
    ]);
    expect(
      filterFlowSpine(tree, 'branches', null).matches.has('dispute-from-pay'),
    ).toBe(true);
  });

  it('shows a shared channel once even when more than one contract adopts it', () => {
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
    expect(ids(tree.stages[0]!.nodes)).toEqual(['rfp', 'quote']);
    expect(tree.stats).toEqual(original.stats);
  });

  it('flattens cross-contract remedies with sibling rules and retains causal ancestors under filters', () => {
    const input = multiContractReviewPreview();
    const { contextId: contextRef, contractRef } = input.contractFlows[1]!;
    const refund = input.reviewRoutes.find(({ id }) => id === 'refund')!;
    const secondary = reviewRoute('retry', 'compensate', {
      contextRef,
      contractRef,
      breachBranch: {
        kind: 'breach_compensation',
        breachedRequestRef: 'refund',
        relationshipRef: 'rule.retry',
      },
    });
    const final = reviewRoute('final', 'escalate', {
      contextRef,
      contractRef,
      breachBranch: {
        kind: 'escalation',
        breachedRequestRef: 'retry',
        relationshipRef: 'rule.final',
        remedyKind: 'arbitration',
      },
    });
    const tree = buildFlowReviewTree({
      ...input,
      reviewRoutes: [
        ...input.reviewRoutes.filter(({ id }) => id !== 'refund'),
        { ...refund, contextRef },
        secondary,
        final,
      ],
      issues: [{ ...input.issues[0]!, targetNodeId: 'final' }],
    });
    expect(tree.stages.map(({ nodes }) => ids(nodes))).toEqual([
      ['rfp', 'quote'],
      ['a-bank', 'agreement'],
      ['pay', 'ship', 'bank-transfer'],
    ]);
    const ship = tree.byRouteId.get('ship')!;
    expect(
      ship.breachChain.map(({ node, depth, isRuleBranch }) => [
        node.route.id,
        depth,
        isRuleBranch,
      ]),
    ).toEqual([
      ['refund', 1, false],
      ['dispute', 2, true],
      ['retry', 2, true],
      ['final', 3, false],
    ]);
    expect(ship.breachChain[0]?.crossContextFromParent).toBe(true);
    expect(tree.byRouteId.get('receipt')?.nextEdges[0]?.targetId).toBe(
      'bank-transfer',
    );
    const blockers = filterFlowSpine(tree, 'blocks', null);
    expect(blockers.matches).toEqual(new Set(['final']));
    expect(blockers.visible).toEqual(
      new Set(['ship', 'refund', 'retry', 'final']),
    );
  });

  it('keeps unassigned routes filterable and joins explicit references across draft contexts', () => {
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
        contexts: [
          {
            id: owner.contextRef,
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
    expect(tree.stages.map(({ nodes }) => ids(nodes))).toEqual([
      ['orphan-rfp', 'orphan-propose'],
      ['draft-sign'],
      ['ship'],
    ]);
    expect(ids(tree.byRouteId.get('ship')!.confirmations)).toEqual(['receipt']);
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
    const hypermedia = ['d', 'c'].map((sourceId) =>
      reviewNetworkEdge(sourceId, 'a', 'ev:request-a', 'POST'),
    );
    for (const edges of [hypermedia, [...hypermedia].reverse()]) {
      const tree = buildFlowReviewTree({
        ...input,
        reviewRoutes,
        preview: {
          ...input.preview,
          network: { ...input.preview.network, edges },
        },
      });
      expect(
        ids(tree.stages.find(({ key }) => key === 'fulfillment')!.nodes),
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
      tree.stages.find(({ key }) => key === 'fulfillment')?.nodes,
    ).toContain(tree.byRouteId.get('orphan'));
    expect(filterFlowSpine(tree, 'all', null).matches.size).toBe(3);
  });
});
