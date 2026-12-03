import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { InlinePatchCard } from './InlinePatchCard';
import type { PatchReview } from '../../state/usePatchReview';

const review = (overrides: Partial<PatchReview> = {}): PatchReview => ({
  turnId: 'turn-1',
  transactions: [
    {
      operator: 'record_breach_outcome',
      source: 'agent',
      rationale: '补齐退款履约现场',
      affectedIds: [
        'f9f41bf8-f86a-5593-aeac-d8c16650fff5',
        '186b3e07-8be8-5cea-ad93-f899c416d066',
      ],
      createdIds: ['f9f41bf8-f86a-5593-aeac-d8c16650fff5'],
      createdEntities: [
        { id: 'f9f41bf8-f86a-5593-aeac-d8c16650fff5', key: 'request.refund' },
      ],
      patches: [],
      inversePatches: [],
    },
  ],
  businessChanges: [],
  storyDrifts: [],
  counts: {
    addedCount: 1,
    modifiedCount: 1,
    removedCount: 0,
    keyDataChangedCount: 0,
  },
  addedIds: ['f9f41bf8-f86a-5593-aeac-d8c16650fff5'],
  removedIds: [],
  modifiedIds: ['186b3e07-8be8-5cea-ad93-f899c416d066'],
  addedEdgeIds: [],
  removedEdgeIds: [],
  modifiedEdgeIds: [],
  changedNodeIds: [
    'f9f41bf8-f86a-5593-aeac-d8c16650fff5',
    '186b3e07-8be8-5cea-ad93-f899c416d066',
  ],
  labels: new Map([['186b3e07-8be8-5cea-ad93-f899c416d066', '收货确认单']]),
  removedLocations: new Map(),
  overlay: {
    marks: new Map(),
    edgeMarks: new Map(),
    removedEdges: [],
    contextRemovals: new Map(),
  },
  revertable: true,
  ...overrides,
});

describe('InlinePatchCard', () => {
  it('shows the drift summary and starts sync only after a successful accept', () => {
    const drifts: PatchReview['storyDrifts'] = [
      {
        storyId: 'payment',
        storyTitle: '正常付款',
        stepId: 'sign',
        reason: 'missing_required_field',
        summary: '缺少必填输入 values.currency。',
      },
    ];
    const accept = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
    const sync = vi.fn();
    const card = (items: PatchReview['storyDrifts'], busy = false) => (
      <InlinePatchCard
        review={review({ storyDrifts: items })}
        onAccept={accept}
        onRevert={vi.fn()}
        onSyncStoryDrift={sync}
        busy={busy}
      />
    );
    const { rerender } = render(card([]));
    const action = () =>
      screen.queryByRole('button', { name: '保留并同步故事' });
    expect(screen.queryByText(/受影响的领域故事/)).toBeNull();
    expect(action()).toBeNull();
    rerender(card(drifts, true));
    expect(screen.getByText('受影响的领域故事（1 处）')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent(
      /正常付款.*sign.*values.currency/,
    );
    expect(action()).toBeNull();
    rerender(card(drifts));
    fireEvent.click(action()!);
    expect(sync).not.toHaveBeenCalled();
    fireEvent.click(action()!);
    expect(sync).toHaveBeenCalledExactlyOnceWith(drifts);
    expect(accept.mock.invocationCallOrder[1]).toBeLessThan(
      sync.mock.invocationCallOrder[0],
    );
  });

  it('lists each operator in order and locates an edge from the combined review', () => {
    const onFocusEdge = vi.fn();
    const onFocusEntity = vi.fn();
    const first = review().transactions[0];
    render(
      <InlinePatchCard
        review={review({
          transactions: [
            first,
            { ...first, operator: 'split_evidence_to_pair', rationale: '拆分' },
            { ...first, operator: 'bind_party_role', rationale: '绑定采购方' },
          ],
          addedEdgeIds: ['edge.fulfillment'],
          removedEdgeIds: ['edge.old'],
          removedLocations: new Map([
            ['edge.old', 'e0d0675e-06b3-5915-af89-0107287723fe'],
          ]),
        })}
        onAccept={vi.fn()}
        onRevert={vi.fn()}
        onFocusEdge={onFocusEdge}
        onFocusEntity={onFocusEntity}
      />,
    );

    fireEvent.click(screen.getByText('查看算子变更（3 步）'));
    const steps = screen.getByText('查看算子变更（3 步）').closest('details')!;
    expect(
      [...steps.querySelectorAll('li')].map((step) => step.textContent),
    ).toEqual([
      expect.stringContaining('补齐退款履约现场'),
      expect.stringContaining('拆分'),
      expect.stringContaining('绑定采购方'),
    ]);
    fireEvent.click(
      screen.getByRole('button', { name: '定位修改关系 edge.fulfillment' }),
    );
    expect(onFocusEdge).toHaveBeenCalledWith('edge.fulfillment');
    expect(screen.getByText('− edge.old')).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: '定位已删除关系 edge.old 的原位置' }),
    );
    expect(onFocusEntity).toHaveBeenCalledWith(
      'e0d0675e-06b3-5915-af89-0107287723fe',
    );
  });

  it('states the rationale and how many objects moved', () => {
    render(
      <InlinePatchCard
        review={review()}
        onAccept={() => true}
        onRevert={() => undefined}
      />,
    );

    expect(screen.getByLabelText('AI 修改复核')).toBeInTheDocument();
    const summary = screen.getByText('查看算子变更（1 步）');
    expect(summary.closest('details')).not.toHaveAttribute('open');
    fireEvent.click(summary);
    expect(screen.getByText('record_breach_outcome')).toBeVisible();
    expect(screen.getByLabelText('AI 修改复核')).toHaveTextContent(
      '补齐退款履约现场',
    );
    expect(screen.getByText('新增 1')).toBeInTheDocument();
    expect(screen.getByText('修改 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '保留修改' })).toHaveAttribute(
      'aria-keyshortcuts',
      'Meta+Enter Control+Enter',
    );
    expect(screen.getByRole('button', { name: '撤销修改' })).toHaveTextContent(
      /\((?:⌘⌫|CtrlBackspace)\)/,
    );
  });

  it('fills the message column and scrolls the in-thread decision into view', async () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
    try {
      render(
        <InlinePatchCard
          review={review()}
          placement="thread"
          onAccept={vi.fn()}
          onRevert={vi.fn()}
        />,
      );
      const card = screen.getByRole('region', { name: 'AI 修改复核' });
      expect(card).not.toHaveClass('max-w-lg');
      expect(card).toHaveTextContent('Assistant-UI 对话流内统一复核');
      await waitFor(() => expect(scroll.mock.contexts).toContain(card));
    } finally {
      scroll.mockRestore();
    }
  });

  it('pans the canvas to an object the patch touched', () => {
    const onFocusEntity = vi.fn();

    render(
      <InlinePatchCard
        review={review()}
        onAccept={() => true}
        onRevert={() => undefined}
        onFocusEntity={onFocusEntity}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: '定位修改对象 收货确认单',
      }),
    );

    expect(onFocusEntity).toHaveBeenCalledWith(
      '186b3e07-8be8-5cea-ad93-f899c416d066',
    );
  });

  it('does not offer to locate an object it just removed', () => {
    render(
      <InlinePatchCard
        review={review({
          removedIds: ['0ae78c96-d610-5aa6-ae5c-c8c617c77701'],
          addedIds: [],
        })}
        onAccept={() => true}
        onRevert={() => undefined}
        onFocusEntity={() => undefined}
      />,
    );

    expect(
      screen.queryByRole('button', {
        name: '定位修改对象 0ae78c96-d610-5aa6-ae5c-c8c617c77701',
      }),
    ).toBeNull();
    expect(
      screen.getByText(/0ae78c96-d610-5aa6-ae5c-c8c617c77701/),
    ).toBeInTheDocument();
  });

  it('offers both decisions while the patch is still the newest edit', () => {
    const onAccept = vi.fn();
    const onRevert = vi.fn();

    render(
      <InlinePatchCard
        review={review()}
        onAccept={onAccept}
        onRevert={onRevert}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '撤销修改' }));
    fireEvent.click(screen.getByRole('button', { name: '保留修改' }));

    expect(onRevert).toHaveBeenCalledTimes(1);
    expect(onAccept).toHaveBeenCalledTimes(1);
  });

  it('describes relation-only changes and waits for the current turn to settle', () => {
    render(
      <InlinePatchCard
        review={review({
          addedIds: [],
          modifiedIds: [],
          businessChanges: ['subjectMatter', 'terminalRemedy'],
          counts: {
            addedCount: 2,
            modifiedCount: 0,
            removedCount: 0,
            keyDataChangedCount: 0,
          },
        })}
        onAccept={vi.fn()}
        onRevert={vi.fn()}
        busy
      />,
    );
    expect(screen.getByText('新增 2')).toBeVisible();
    expect(screen.getByLabelText('业务变更')).toHaveTextContent(
      '关联交付标的物',
    );
    expect(screen.getByLabelText('业务变更')).toHaveTextContent('记录救济终点');
    expect(screen.getByRole('button', { name: '保留修改' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '撤销修改' })).toBeDisabled();
  });

  it('hides revert when the reviewed snapshot is no longer current', () => {
    render(
      <InlinePatchCard
        review={review({ revertable: false })}
        onAccept={() => true}
        onRevert={() => undefined}
      />,
    );

    expect(screen.queryByRole('button', { name: '撤销修改' })).toBeNull();
    expect(
      screen.getByText('模型版本已变化，无法撤销本轮修改。'),
    ).toBeInTheDocument();
  });

  it('does not pretend a structural no-op changed something', () => {
    render(
      <InlinePatchCard
        review={review({
          addedIds: [],
          modifiedIds: [],
          removedIds: [],
          counts: {
            addedCount: 0,
            modifiedCount: 0,
            removedCount: 0,
            keyDataChangedCount: 0,
          },
        })}
        onAccept={() => true}
        onRevert={() => undefined}
      />,
    );

    expect(screen.getByText('结构未变')).toBeInTheDocument();
    expect(screen.queryByLabelText('修改涉及的对象')).toBeNull();
  });
});
