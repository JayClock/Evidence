import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  computeFulfillmentLayout,
  toSerializableLayout,
} from '@evidence-poc/evidence-canvas-interaction';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import { ArchitectureOverlayProvider } from './ArchitectureOverlayContext';
import { NodeCard } from './NodeCard';
import { CATEGORY_TOKENS, entityShape } from './colors';
import { summarizeCards } from './cardSummary';

describe('business card summaries', () => {
  it('displays the fork, endpoints and a separate fallback step control in compact mode', () => {
    const doc = createDesktopFixture();
    const node = computeFulfillmentLayout(createDomainGraph(doc)).nodeById.get(
      'evidence.confirmation',
    )!;
    render(
      <NodeCard
        node={node}
        selected
        dimmed={false}
        highlighted
        viewMode="simplified"
        summary={summarizeCards(doc).get(node.nodeId)!}
        onSelect={vi.fn()}
        stepMuted
        flowOverlay={{
          nodeId: node.nodeId,
          sequences: [1, 2],
          fallbackSequences: [2],
          role: 'breach',
          isStart: true,
          isEnd: true,
          isForkPoint: true,
          forkSequence: 1,
        }}
        sequenceBadge={<button>步骤 2</button>}
      />,
    );
    const card = screen.getByRole('button', { name: /交付确认/ });
    expect(card).toHaveClass('outline-primary');
    expect(card).toHaveStyle({ opacity: '0.55' });
    for (const label of ['起', '终', '从第 1 步转入'])
      expect(within(card).getByText(label)).toBeVisible();
    expect(screen.getByRole('button', { name: '步骤 2' })).toBeVisible();
    expect(within(card).queryByRole('button')).toBeNull();
  });
  it('uses the declared role, key-data first and distinct explicit rules', () => {
    const document = createDesktopFixture();
    const request = document.entities.find(
      (entity) => entity.id === 'evidence.request',
    )!;
    request.attributes!.push(
      { name: 'note', label: '备注', meaning: '补充说明', valueType: 'string' },
      {
        name: 'amount',
        label: '金额',
        meaning: '请求金额',
        valueType: 'int',
        keyData: true,
        derivedByRuleRef: 'rule.amount',
      },
      {
        name: 'status',
        label: '状态',
        meaning: '请求状态',
        valueType: 'string',
      },
    );
    document.rules.push({
      ...document.rules[0]!,
      id: 'rule.amount',
      kind: 'derivation',
      label: '金额派生',
      target: { entityRef: request.id, attribute: 'amount' },
    });
    const summary = summarizeCards(document).get(request.id)!;
    expect(summary.responsibility).toBe('供应方');
    expect(summary.attributes.map(({ label }) => label)).toEqual([
      '开始时间',
      '截止时间',
      '金额',
    ]);
    expect(summary.remainingAttributes).toBe(2);
    expect(summary.rules).toEqual([
      '交付完成（Delivery Completion）',
      '金额派生',
    ]);
    expect(
      summarizeCards(document).get('participant.buyer')!.responsibility,
    ).toBeNull();
  });

  it('badges the party that signs a non-contract evidence', () => {
    const document = createDesktopFixture();
    const summaries = summarizeCards(document);

    expect(summaries.get('evidence.request')!.partyBadge).toEqual({
      participants: [{ id: 'participant.supplier', label: '供应方企业' }],
      label: '供应方企业',
      total: 1,
    });
    // A contract states both sides by its roles; a badge would name only one.
    expect(summaries.get('evidence.contract')!.partyBadge).toBeNull();
    expect(summaries.get('participant.buyer')!.partyBadge).toBeNull();
  });

  it('counts extra players instead of hiding them', () => {
    const document = createDesktopFixture();
    document.entities.push({
      type: 'entity',
      id: 'participant.supplier-agent',
      category: 'participant',
      kind: 'party',
      name: 'Supplier Agent',
      label: '供应方代理',
    });
    document.relationships.push({
      type: 'relationship',
      id: 'relation.agent-plays-supplier',
      kind: 'plays_role',
      sourceRef: 'participant.supplier-agent',
      targetRef: 'role.supplier',
      label: '供应方代理扮演供应方',
    });

    const badge = summarizeCards(document).get('evidence.request')!.partyBadge!;

    expect(badge.label).toBe('供应方企业');
    expect(badge.total).toBe(2);
    expect(badge.participants.map(({ id }) => id)).toEqual([
      'participant.supplier',
      'participant.supplier-agent',
    ]);
  });

  it('keeps an unresolved responsibility reference separate from its business label', () => {
    const document = createDesktopFixture();
    const request = document.entities.find(
      (entity) => entity.id === 'evidence.request',
    )!;
    if (request.category === 'evidence')
      request.responsibleRoleRef = 'role.missing';
    expect(summarizeCards(document).get(request.id)).toMatchObject({
      responsibility: null,
      responsibilityRef: 'role.missing',
    });
    expect(
      summarizeCards(document).get('evidence.contract')!.responsibility,
    ).toBeNull();
  });
});

describe('NodeCard modes', () => {
  it.each([
    ['rfp', 'interval'],
    ['proposal', 'interval'],
    ['fulfillment_request', 'interval'],
    ['contract', 'moment'],
    ['fulfillment_confirmation', 'moment'],
    ['other_evidence', 'moment'],
  ] as const)(
    'shows the %s shape even before a business time is authored',
    (kind, shape) => {
      expect(
        entityShape({
          type: 'entity',
          category: 'evidence',
          id: 'draft',
          name: 'Draft',
          label: '草稿',
          kind,
        }),
      ).toBe(shape);
    },
  );
  it('shows the authored moment while reserving unresolved field details for expanded cards', () => {
    const document = createDesktopFixture();
    const proof = {
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      stage: 'fulfillment',
      id: 'evidence.payment',
      name: 'Payment Voucher',
      label: '付款凭证',
      attributes: [
        {
          name: 'amount',
          label: '实付金额',
          meaning: '实际付款金额',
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
    const { rerender } = render(<NodeCard {...props} viewMode="standard" />);
    expect(screen.getByLabelText(/^凭证时刻：/)).toHaveAttribute(
      'data-time-attribute',
      'created_at',
    );
    expect(screen.queryByText('待决')).toBeNull();
    rerender(<NodeCard {...props} viewMode="expanded" />);
    expect(screen.getByText('待决')).toHaveAttribute(
      'data-key-data-source',
      'needs-decision',
    );
  });
  it('distinguishes a rights window from a fixed confirmation stamp and exposes CEL guards', () => {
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
      <NodeCard
        {...props}
        node={layout.nodeById.get('evidence.request')!}
        summary={summaries.get('evidence.request')!}
      />,
    );
    expect(
      screen.getByText('started_at: timestamp · 核心要素'),
    ).toBeInTheDocument();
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
      <NodeCard
        {...props}
        viewMode="expanded"
        node={layout.nodeById.get('evidence.request')!}
        summary={summaries.get('evidence.request')!}
      />,
    );
    expect(container.querySelector('[data-card-rule]')).toHaveAttribute(
      'title',
      expect.stringContaining('confirmation.confirmed_at'),
    );
    rerender(
      <NodeCard
        {...props}
        node={layout.nodeById.get('evidence.confirmation')!}
        summary={summaries.get('evidence.confirmation')!}
      />,
    );
    const stamp = screen.getByLabelText(/^盖章确认：/);
    expect(stamp).toHaveAttribute('data-time-attribute', 'confirmed_at');
    expect(stamp).toHaveStyle({ color: '#9f1239', borderColor: '#e84c6f' });
    expect(container.querySelector('[data-rights-claim]')).toBeNull();
    expect(container.querySelector('[data-node-id]')).toHaveStyle({
      borderRightWidth: '2px',
    });
  });

  it('distinguishes compact pills from an evidence socket and omits badges on the agreement and socket', () => {
    const doc = createDesktopFixture();
    doc.entities.push({
      type: 'entity',
      category: 'role',
      kind: 'evidence',
      id: 'socket',
      name: 'Voucher',
      label: '凭单',
      contextRef: 'context.procurement',
    });
    const layout = computeFulfillmentLayout(
      createDomainGraph(doc),
      'simplified',
    );
    const summaries = summarizeCards(doc);
    const props = {
      selected: false,
      dimmed: false,
      highlighted: false,
      viewMode: 'simplified' as const,
      onSelect: vi.fn(),
    };
    const { container, rerender } = render(<></>);
    for (const [id, pill] of [
      ['participant.buyer', true],
      ['role.supplier', true],
      ['socket', false],
      ['evidence.contract', false],
    ] as const) {
      const node = layout.nodeById.get(id)!;
      const token = CATEGORY_TOKENS[node.entity.category];
      rerender(
        <NodeCard {...props} node={node} summary={summaries.get(id)!} />,
      );
      expect(screen.getByRole('button')).toHaveStyle({
        backgroundColor: token.simplifiedFill,
        borderColor: token.stroke,
      });
      expect(container.querySelector('[data-pill]') !== null).toBe(pill);
      expect(container.querySelector('[data-responsible-role]')).toBeNull();
      if (id === 'socket') expect(screen.getByText('凭证角色化')).toBeVisible();
    }
  });

  it('renders compact domain capabilities with modeled parameters, without choosing a conflicting sample', () => {
    const document = createDesktopFixture();
    document.entities.push({
      type: 'entity',
      id: 'calculator',
      category: 'participant',
      kind: 'thing',
      domainRole: 'calculator',
      name: 'Penalty Interest Calculation',
      label: '罚息测算',
      attributes: [
        {
          name: 'daily_rate',
          label: '日罚息',
          meaning: '合同日费率',
          valueType: 'decimal',
        },
      ],
    });
    const layout = computeFulfillmentLayout(createDomainGraph(document));
    const node = layout.nodeById.get('calculator')!;
    const props = {
      node,
      summary: summarizeCards(document).get(node.nodeId)!,
      selected: false,
      dimmed: false,
      highlighted: false,
      viewMode: 'standard' as const,
      onSelect: vi.fn(),
    };
    const { container } = render(<NodeCard {...props} />);
    expect(
      container.querySelector('[data-capability="calculator"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-capability="calculator"]'),
    ).toHaveTextContent('日罚息');
  });

  it('shows the route list, exposure, stale state and the wait point on the elasticity layer', () => {
    const document = createDesktopFixture();
    const graph = createDomainGraph(document);
    const node =
      computeFulfillmentLayout(graph).nodeById.get('evidence.request')!;
    const props = {
      node,
      selected: false,
      dimmed: false,
      highlighted: false,
      viewMode: 'standard' as const,
      summary: summarizeCards(document).get(node.nodeId)!,
      onSelect: vi.fn(),
    };
    const routes = [
      {
        entityRef: node.nodeId,
        method: 'POST',
        path: '/test/request',
        exposure: 'internal',
      },
      {
        entityRef: node.nodeId,
        method: 'GET',
        path: '/test/request/{id}',
        exposure: 'external',
      },
    ] as const;
    const { rerender } = render(
      <ArchitectureOverlayProvider
        graph={graph}
        mode="elasticity"
        routes={routes}
      >
        <NodeCard {...props} />
      </ArchitectureOverlayProvider>,
    );
    expect(screen.getByRole('list', { name: '关联接口' })).toHaveTextContent(
      '内部 · POST /test/request',
    );
    expect(screen.getByText('对外 · GET /test/request/{id}')).toBeVisible();
    expect(screen.getByText('异步等待')).toBeVisible();
    rerender(
      <ArchitectureOverlayProvider
        graph={graph}
        mode="elasticity"
        routes={routes}
      >
        <NodeCard {...props} viewMode="simplified" />
      </ArchitectureOverlayProvider>,
    );
    const compactRoute = screen.getByText(
      '内部 · POST /test/request',
    ).parentElement;
    expect(compactRoute).toHaveAttribute('data-architecture-routes', 'compact');
    expect(compactRoute).toHaveAttribute(
      'title',
      expect.stringContaining('对外 · GET /test/request/{id}'),
    );
    expect(compactRoute).toHaveTextContent('+1');
    rerender(
      <ArchitectureOverlayProvider
        graph={graph}
        mode="elasticity"
        routes={routes}
        suspended
      >
        <NodeCard {...props} />
      </ArchitectureOverlayProvider>,
    );
    expect(screen.queryByText(/POST|接口|API/)).toBeNull();
    expect(screen.queryByText('异步等待')).toBeNull();
    rerender(
      <ArchitectureOverlayProvider
        graph={graph}
        mode="elasticity"
        routes={routes}
        stale
      >
        <NodeCard {...props} viewMode="expanded" />
      </ArchitectureOverlayProvider>,
    );
    expect(screen.getByText('API 待刷新')).toBeVisible();
    expect(screen.getByText('对外 · GET /test/request/{id}')).toBeVisible();
    rerender(
      <ArchitectureOverlayProvider graph={graph} mode="elasticity">
        <NodeCard {...props} />
      </ArchitectureOverlayProvider>,
    );
    expect(screen.getByText('暂未关联接口')).toBeInTheDocument();
  });
  it('keeps an accessible responsibility in bounds and hides detail only in simplified mode', () => {
    const document = createDesktopFixture();
    const graph = createDomainGraph(document);
    const node = computeFulfillmentLayout(graph, 'standard').nodeById.get(
      'evidence.request',
    )!;
    const props = {
      node,
      selected: false,
      dimmed: false,
      highlighted: false,
      summary: summarizeCards(document).get(node.nodeId)!,
      onSelect: vi.fn(),
    };
    const { rerender } = render(<NodeCard {...props} viewMode="standard" />);
    const card = screen.getByRole('button', {
      name: '交付请求（履约请求）',
    });
    const roleBadge = within(card).getByLabelText('责任角色：供应方');
    expect(roleBadge).toHaveClass('absolute', 'right-1');
    expect(roleBadge).toHaveStyle({
      backgroundColor: '#fef3c7',
      borderColor: '#d97706',
      color: '#78350f',
    });
    expect(within(card).getByText('履约请求').parentElement).toHaveStyle({
      color: '#9f1239',
    });
    const interval = within(card).getByLabelText(/^履行时段：/);
    expect(within(card).getByText('<request>')).toBeVisible();
    expect(within(interval).getByText('开始时间 → 截止时间')).toHaveStyle({
      color: '#9f1239',
    });
    expect(interval.firstElementChild).toHaveStyle({
      backgroundColor: '#e84c6f',
    });
    expect(within(card).getByLabelText('当事人：供应方企业')).toHaveTextContent(
      '供应方企业',
    );
    expect(
      within(card).getByText('时间：开始时间 → 截止时间'),
    ).toBeInTheDocument();
    expect(within(card).getByText('规则 1')).toHaveAttribute(
      'title',
      '交付完成（Delivery Completion）',
    );
    expect(card).toHaveStyle({ height: '156px', backgroundColor: '#fff1f5' });
    fireEvent.keyDown(card, { key: ' ' });
    expect(props.onSelect).toHaveBeenCalledWith(node.nodeId, false);
    fireEvent.click(card, { ctrlKey: true });
    expect(props.onSelect).toHaveBeenLastCalledWith(node.nodeId, true);

    const compact = computeFulfillmentLayout(graph, 'simplified').nodeById.get(
      node.nodeId,
    )!;
    rerender(
      <NodeCard {...props} node={compact} viewMode="simplified" selected />,
    );
    expect(screen.queryByText('规则 1')).toBeNull();
    expect(screen.getByLabelText('责任角色：供应方')).toBeInTheDocument();
    expect(screen.getByLabelText('当事人：供应方企业')).toHaveClass(
      'absolute',
      'bottom-1',
      'left-1',
    );
    expect(card).not.toHaveTextContent(
      /<request>|evidence\.request|started_at|expired_at|CEL/,
    );
    for (const hint of card.querySelectorAll('[title]')) {
      expect(hint.getAttribute('title')).not.toMatch(
        /role\.supplier|participant\.supplier/,
      );
    }
    expect(card.querySelector('[data-start-attribute]')).toBeNull();
    expect(within(card).queryByText('履约请求')).toBeNull();
    expect(card).toHaveStyle({
      height: '82px',
      borderWidth: '1.5px',
      borderColor: '#e84c6f',
      backgroundColor: '#ffe4ec',
    });
    expect(card).toHaveClass('ring-primary');
    expect(card.querySelector('header')).toHaveClass('text-foreground');
    expect(
      toSerializableLayout(
        computeFulfillmentLayout(graph, 'simplified'),
      ).nodes.find((placed) => placed.nodeId === node.nodeId)!.box,
    ).toEqual(compact.box);
  });
});
