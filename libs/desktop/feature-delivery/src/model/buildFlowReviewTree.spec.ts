import { describe, expect, it } from 'vitest';
import {
  flowReviewPreview,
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
  it('orders business stages and keeps nested remedies and their results with the breached request', () => {
    const input = flowReviewPreview();
    const tree = buildFlowReviewTree(input);
    expect(tree.stages.map((stage) => ids(stage.nodes))).toEqual([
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
          rel: 'next:pay',
        },
      ],
    });
    expect(ids(tree.stages[2]!.nodes)).toEqual(['ship', 'pay']);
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
    const blocked = filterFlowSpine(tree, 'blocks');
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
    expect(tree.stages[2]?.nodes).toContain(tree.byRouteId.get('orphan'));
    expect(filterFlowSpine(tree, 'all').matches.size).toBe(3);
  });
});
