import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { computeFulfillmentLayout } from '@evidence/canvas-interaction';
import { createDomainGraph } from '@evidence/model-core';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { createEmptyDomainModel } from '@evidence/schema';
import { CATEGORY_TOKENS, ROLE_BADGE_STYLE } from '../../colors';
import { summarizeCards } from '../../cardSummary';
import { TestLeafNode } from '../testSupport';

describe('evidence node strategies', () => {
  it.each([
    ['rfp', 'interval', '履行时段'],
    ['proposal', 'interval', '履行时段'],
    ['fulfillment_request', 'interval', '履行时段'],
    ['contract', 'moment', '签署时刻'],
    ['fulfillment_confirmation', 'moment', '盖章确认'],
    ['other_evidence', 'moment', '凭证时刻'],
  ] as const)(
    'renders %s even without an authored business time',
    (kind, shape, label) => {
      const doc = createEmptyDomainModel();
      const id = 'evidence-under-test';
      doc.entities.push({
        type: 'entity',
        category: 'evidence',
        kind,
        id,
        key: 'draft',
        contextRef: 'draft-context',
        name: 'Draft',
        label: '草稿',
      });
      const node = computeFulfillmentLayout(
        createDomainGraph(doc),
      ).nodeById.get(id)!;
      render(
        <TestLeafNode
          node={node}
          viewMode="simplified"
          summary={summarizeCards(doc).get(id)!}
        />,
      );
      expect(screen.getByLabelText(`${label}：未设置`)).toHaveAttribute(
        'data-node-shape',
        shape,
      );
    },
  );

  it('never displays a single party or owner on a contract, even if provided in the summary', () => {
    const doc = createDesktopFixture();
    const id = '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a';
    const node = computeFulfillmentLayout(createDomainGraph(doc)).nodeById.get(
      id,
    )!;
    const summary = summarizeCards(doc).get(
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!;
    expect(summary.partyBadge).not.toBeNull();
    expect(summary.responsibility).not.toBeNull();
    render(<TestLeafNode node={node} viewMode="standard" summary={summary} />);
    expect(screen.getByLabelText(/^签署时刻：/)).toBeVisible();
    expect(
      screen.queryByLabelText(/^责任角色：|^当事人：/),
    ).not.toBeInTheDocument();
  });
  it('shows the authored moment while reserving unresolved field details for expanded cards', () => {
    const document = createDesktopFixture();
    const proof = {
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      stage: 'fulfillment',
      id: 'b3fddea5-e2d7-5daf-a560-1fd47ec02a27',
      key: 'evidence.payment',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      name: 'Payment Voucher',
      label: '付款凭证',
      attributes: [
        {
          name: 'amount',
          label: '实付金额',
          meaning: '实际付款金额',
          valueType: 'money',
          required: true,
          keyData: true,
        },
        {
          name: 'created_at',
          label: '付款时间',
          meaning: '到账时刻',
          timeRole: 'occurrence',
          valueType: 'timestamp',
          required: true,
          keyData: true,
        },
      ],
    } as const;
    document.entities.push(
      structuredClone({ ...proof, attributes: [...proof.attributes] }),
    );
    const layout = computeFulfillmentLayout(createDomainGraph(document));
    const props = {
      node: layout.nodeById.get(proof.id)!,
      summary: summarizeCards(document).get(proof.id)!,
      selected: false,
      dimmed: false,
      highlighted: false,
      onSelect: vi.fn(),
    };
    render(<TestLeafNode {...props} viewMode="standard" />);
    expect(screen.getByLabelText(/^凭证时刻：/)).toHaveAttribute(
      'data-time-attribute',
      'created_at',
    );
    expect(screen.queryByText('待决')).toBeNull();
  });
  it('distinguishes a rights window from a fixed confirmation stamp and leaves CEL details to the inspector', () => {
    const document = createDesktopFixture();
    const layout = computeFulfillmentLayout(createDomainGraph(document));
    const summaries = summarizeCards(document);
    const props = {
      selected: false,
      dimmed: false,
      highlighted: false,
      viewMode: 'standard' as const,
      onSelect: vi.fn(),
    };
    const { container, rerender } = render(
      <TestLeafNode
        {...props}
        node={layout.nodeById.get('9f790b4d-f91f-59f1-afa0-5408679f49dd')!}
        summary={summaries.get('9f790b4d-f91f-59f1-afa0-5408679f49dd')!}
      />,
    );
    expect(screen.getByText('started_at → expired_at')).toBeVisible();
    expect(screen.getByText('核心 2/2')).toBeVisible();
    expect(screen.getByText('权利方主张')).toHaveAttribute(
      'title',
      expect.stringContaining('主张方：供应方企业'),
    );
    expect(
      container.querySelector(
        '[data-start-attribute="started_at"][data-end-attribute="expired_at"]',
      ),
    ).not.toBeNull();
    expect(container.querySelector('[data-card-rule]')).toBeNull();
    rerender(
      <TestLeafNode
        {...props}
        node={layout.nodeById.get('6f95bdde-3c9e-530c-a110-0eb3b699638a')!}
        summary={summaries.get('6f95bdde-3c9e-530c-a110-0eb3b699638a')!}
      />,
    );
    const stamp = screen.getByLabelText(/^盖章确认：/);
    expect(screen.getByLabelText(/^责任角色：/)).toBeVisible();
    expect(screen.queryByLabelText(/^当事人：/)).not.toBeInTheDocument();
    expect(stamp).toHaveAttribute('data-time-attribute', 'confirmed_at');
    expect(within(stamp).getByText('confirmed_at')).toBeVisible();
    const token = CATEGORY_TOKENS.evidence;
    expect(stamp).toHaveClass('border');
    expect(stamp).not.toHaveClass('border-double');
    expect(stamp).toHaveStyle({
      color: token.text,
      borderColor: token.stroke,
      backgroundColor: token.tint,
    });
    expect(container.querySelector('[data-rights-claim]')).toBeNull();
    expect(container.querySelector('[data-node-id]')).toHaveStyle({
      borderRightWidth: '1px',
      borderLeftWidth: '3px',
    });
  });

  it('keeps an accessible responsibility in bounds and hides detail only in simplified mode', () => {
    const document = createDesktopFixture();
    const graph = createDomainGraph(document);
    const node = computeFulfillmentLayout(graph).nodeById.get(
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!;
    const props = {
      node,
      selected: false,
      dimmed: false,
      highlighted: false,
      summary: summarizeCards(document).get(node.nodeId)!,
      onSelect: vi.fn(),
    };
    const { rerender } = render(
      <TestLeafNode {...props} viewMode="standard" />,
    );
    const card = screen.getByRole('button', {
      name: '交付请求（履约请求）',
    });
    const roleBadge = within(card).getByLabelText('责任角色：供应方');
    expect(roleBadge).toHaveClass('absolute', 'right-1');
    expect(roleBadge).toHaveStyle({
      backgroundColor: ROLE_BADGE_STYLE.fill,
      borderColor: ROLE_BADGE_STYLE.border,
      color: ROLE_BADGE_STYLE.text,
    });
    expect(within(card).getByText('<FR>')).toHaveAttribute(
      'title',
      '凭证 · 履约请求',
    );
    expect(card).toHaveAttribute('title', node.entity.id);
    expect(card).toHaveTextContent(node.entity.name);
    expect(card).not.toHaveTextContent(node.entity.id);
    const interval = within(card).getByLabelText(/^履行时段：/);
    expect(interval).toHaveClass('font-mono');
    expect(within(interval).getByText('started_at → expired_at')).toHaveStyle({
      color: '#9f1239',
    });
    expect(interval.firstElementChild).toHaveStyle({
      backgroundColor: CATEGORY_TOKENS.evidence.stroke,
    });
    expect(within(card).queryByLabelText('当事人：供应方企业')).toBeNull();
    expect(card.querySelector('[data-node-telemetry]')).toHaveClass('h-6');
    expect(within(card).getByText('CEL 1')).toHaveAttribute(
      'title',
      '交付完成（Delivery Completion）',
    );
    expect(card).toHaveStyle({
      height: '104px',
      backgroundColor: 'var(--color-surface)',
      borderLeftColor: CATEGORY_TOKENS.evidence.stroke,
    });
    fireEvent.keyDown(card, { key: ' ' });
    expect(props.onSelect).not.toHaveBeenCalled();
    fireEvent.keyUp(card, { key: ' ' });
    expect(props.onSelect).toHaveBeenCalledWith(node.nodeId, false);
    fireEvent.click(card, { ctrlKey: true });
    expect(props.onSelect).toHaveBeenLastCalledWith(node.nodeId, true);

    rerender(<TestLeafNode {...props} viewMode="simplified" selected />);
    expect(screen.queryByText('CEL 1')).toBeNull();
    expect(screen.getByLabelText('责任角色：供应方')).toBeInTheDocument();
    const businessStrip = card.querySelector<HTMLElement>(
      '[data-node-business-strip]',
    )!;
    expect(businessStrip).toHaveClass('h-6');
    expect(
      within(businessStrip).getByLabelText('当事人：供应方企业'),
    ).toBeVisible();
    expect(card).not.toHaveTextContent(
      /<FR>|evidence\.request|started_at|expired_at|CEL/,
    );
    for (const hint of card.querySelectorAll('[title]')) {
      expect(hint.getAttribute('title')).not.toMatch(
        /role\.supplier|participant\.supplier/,
      );
    }
    expect(within(card).getByText('开始时间 → 截止时间')).toBeVisible();
    expect(within(card).queryByText('履约请求')).toBeNull();
    expect(card).toHaveStyle({
      height: '104px',
      borderWidth: '1px',
      borderLeftColor: CATEGORY_TOKENS.evidence.borderMuted,
      backgroundColor: CATEGORY_TOKENS.evidence.businessFill,
    });
    expect(card).toHaveClass('ring-primary');
    expect(card.querySelector('header')).toHaveClass('h-7', 'text-foreground');
  });
});
