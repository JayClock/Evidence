import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  computeFulfillmentLayout,
  toSerializableLayout,
} from '@evidence-poc/evidence-canvas-interaction';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import { httpMethodStyle } from '@evidence-poc/desktop-ui-kit';
import { DevOverlayProvider } from './DevOverlayContext';
import { NodeCard } from './NodeCard';
import { CATEGORY_TOKENS, ROLE_BADGE_STYLE, entityShape } from './colors';
import { summarizeCards } from './cardSummary';

describe('business card summaries', () => {
  it('displays the fork, endpoints and a separate fallback step control in compact mode', () => {
    const doc = createDesktopFixture();
    const node = computeFulfillmentLayout(createDomainGraph(doc)).nodeById.get(
      '6f95bdde-3c9e-530c-a110-0eb3b699638a',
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
      (entity) => entity.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd',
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
      summarizeCards(document).get('bab41fd4-d764-53a0-a8a0-5c0daca7879c')!
        .responsibility,
    ).toBeNull();
  });

  it('badges the party that signs a non-contract evidence', () => {
    const document = createDesktopFixture();
    const summaries = summarizeCards(document);

    expect(
      summaries.get('9f790b4d-f91f-59f1-afa0-5408679f49dd')!.partyBadge,
    ).toEqual({
      participants: [
        { id: '0ed8853d-b4f8-5770-ae29-f472dc7e7ef6', label: '供应方企业' },
      ],
      label: '供应方企业',
      total: 1,
    });
    // A contract states both sides by its roles; a badge would name only one.
    expect(
      summaries.get('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a')!.partyBadge,
    ).toBeNull();
    expect(
      summaries.get('bab41fd4-d764-53a0-a8a0-5c0daca7879c')!.partyBadge,
    ).toBeNull();
  });

  it('counts extra players instead of hiding them', () => {
    const document = createDesktopFixture();
    document.entities.push({
      type: 'entity',
      id: '4bc01c2e-8eb0-5d0d-a1ba-2cba03019aa0',
      key: 'participant.supplier-agent',
      contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      category: 'participant',
      kind: 'party',
      name: 'Supplier Agent',
      label: '供应方代理',
    });
    document.relationships.push({
      type: 'relationship',
      id: 'relation.agent-plays-supplier',
      kind: 'plays_role',
      sourceRef: '4bc01c2e-8eb0-5d0d-a1ba-2cba03019aa0',
      targetRef: 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      label: '供应方代理扮演供应方',
    });

    const badge = summarizeCards(document).get(
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!.partyBadge!;

    expect(badge.label).toBe('供应方企业');
    expect(badge.total).toBe(2);
    expect(badge.participants.map(({ id }) => id)).toEqual([
      '0ed8853d-b4f8-5770-ae29-f472dc7e7ef6',
      '4bc01c2e-8eb0-5d0d-a1ba-2cba03019aa0',
    ]);
  });

  it('keeps an unresolved responsibility reference separate from its business label', () => {
    const document = createDesktopFixture();
    const request = document.entities.find(
      (entity) => entity.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!;
    if (request.category === 'evidence')
      request.responsibleRoleRef = 'role.missing';
    expect(summarizeCards(document).get(request.id)).toMatchObject({
      responsibility: null,
      responsibilityRef: 'role.missing',
    });
    expect(
      summarizeCards(document).get('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a')!
        .responsibility,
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
          id: '0151f678-7d58-54de-aa51-4765f84d66f8',
          key: 'draft',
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
      id: 'b3fddea5-e2d7-5daf-a560-1fd47ec02a27',
      key: 'evidence.payment',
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
    render(<NodeCard {...props} viewMode="standard" />);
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
      <NodeCard
        {...props}
        node={layout.nodeById.get('9f790b4d-f91f-59f1-afa0-5408679f49dd')!}
        summary={summaries.get('9f790b4d-f91f-59f1-afa0-5408679f49dd')!}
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
        node={layout.nodeById.get('6f95bdde-3c9e-530c-a110-0eb3b699638a')!}
        summary={summaries.get('6f95bdde-3c9e-530c-a110-0eb3b699638a')!}
      />,
    );
    const stamp = screen.getByLabelText(/^盖章确认：/);
    expect(stamp).toHaveAttribute('data-time-attribute', 'confirmed_at');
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

  it('distinguishes compact pills from an evidence socket and omits badges on the agreement and socket', () => {
    const doc = createDesktopFixture();
    doc.entities.push({
      type: 'entity',
      category: 'role',
      kind: 'evidence',
      id: 'e4e42632-5491-5201-aaff-61901468ecc3',
      key: 'socket',
      name: 'Voucher',
      label: '凭单',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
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
      ['bab41fd4-d764-53a0-a8a0-5c0daca7879c', true],
      ['d3b950a6-2c37-5e79-ab67-bf0d3bcf8f05', true],
      ['e4e42632-5491-5201-aaff-61901468ecc3', false],
      ['35f8cb1d-50ea-5a11-a3d0-20b967bfd12a', false],
    ] as const) {
      const node = layout.nodeById.get(id)!;
      const token = CATEGORY_TOKENS[node.entity.category];
      rerender(
        <NodeCard {...props} node={node} summary={summaries.get(id)!} />,
      );
      expect(screen.getByRole('button')).toHaveStyle({
        backgroundColor: token.businessFill,
        borderLeftColor: token.borderMuted,
      });
      expect(container.querySelector('[data-pill]') !== null).toBe(pill);
      expect(container.querySelector('[data-responsible-role]')).toBeNull();
      if (node.entity.kind === 'evidence')
        expect(screen.queryByText('能力插槽')).toBeNull();
    }
  });

  it('draws the evolution tier above the engineering surface without tinting it', () => {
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
    if (node.entity.category !== 'evidence' || !node.entity.contextRef)
      throw new Error('Expected the delivery request to belong to a context');
    const topology = {
      contexts: [
        {
          id: node.entity.contextRef,
          kind: 'fulfillment' as const,
          routePrefixes: [],
          notes: '',
        },
      ],
      links: [],
    };
    const cardIn = (viewMode: 'standard' | 'simplified') => (
      <DevOverlayProvider graph={graph} enabled topology={topology}>
        <NodeCard {...props} viewMode={viewMode} />
      </DevOverlayProvider>
    );
    const { rerender } = render(cardIn('standard'));
    const card = screen.getByRole('button', { name: '交付请求（履约请求）' });
    expect(card).toHaveStyle({ backgroundColor: 'var(--color-surface)' });
    expect(card.querySelector('[data-evolution-accent]')).toHaveStyle({
      backgroundColor: 'var(--color-info)',
    });
    rerender(cardIn('simplified'));
    expect(
      card.querySelector('[data-evolution-accent]'),
    ).not.toBeInTheDocument();
  });

  it('shows the route list, exposure, stale state and the wait point on the elasticity layer', () => {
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
    const network = {
      nodes: routes.map((route, index) => ({
        ...route,
        id: String(index),
        kind: 'route' as const,
        reachable: true,
        pruned: false,
        isEntrypoint: index === 0,
      })),
      edges: [],
      prunedEdges: [],
    };
    const { rerender } = render(
      <DevOverlayProvider graph={graph} enabled network={network}>
        <NodeCard {...props} />
      </DevOverlayProvider>,
    );
    expect(screen.getByText('异步等待')).toBeVisible();
    const method = screen.getByText('POST');
    expect(method).toHaveStyle(httpMethodStyle('POST'));
    const compactRoute = method.parentElement!;
    expect(within(compactRoute).getByText('内部 ·')).toBeVisible();
    expect(within(compactRoute).getByText('/test/request')).toBeVisible();
    expect(compactRoute).toHaveAttribute('data-architecture-routes', 'compact');
    expect(compactRoute).toHaveAttribute(
      'title',
      expect.stringContaining('对外 · GET /test/request/{id}'),
    );
    expect(compactRoute).toHaveTextContent('+1');
    expect(screen.getByText('入口')).toBeVisible();
    expect(screen.getByRole('img', { name: '路由可达' })).toBeVisible();
    rerender(
      <DevOverlayProvider graph={graph} enabled network={network} suspended>
        <NodeCard {...props} />
      </DevOverlayProvider>,
    );
    expect(screen.queryByText(/POST|接口|API/)).toBeNull();
    expect(screen.queryByText('异步等待')).toBeNull();
    rerender(
      <DevOverlayProvider graph={graph} enabled network={network} stale>
        <NodeCard {...props} />
      </DevOverlayProvider>,
    );
    expect(screen.getByText('API 待刷新')).toBeVisible();
    expect(screen.queryByText('对外 · GET /test/request/{id}')).toBeNull();
    rerender(
      <DevOverlayProvider graph={graph} enabled>
        <NodeCard {...props} />
      </DevOverlayProvider>,
    );
    expect(screen.queryByText(/POST|GET/)).toBeNull();
  });
  it('keeps an accessible responsibility in bounds and hides detail only in simplified mode', () => {
    const document = createDesktopFixture();
    const graph = createDomainGraph(document);
    const node = computeFulfillmentLayout(graph, 'standard').nodeById.get(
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
    const { rerender } = render(<NodeCard {...props} viewMode="standard" />);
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
    expect(within(card).getByText('履约请求').parentElement).toHaveClass(
      'bg-muted/70',
      'text-secondary-foreground',
    );
    const interval = within(card).getByLabelText(/^履行时段：/);
    expect(within(card).getByText('<request>')).toBeVisible();
    expect(within(interval).getByText('开始时间 → 截止时间')).toHaveStyle({
      color: '#9f1239',
    });
    expect(interval.firstElementChild).toHaveStyle({
      backgroundColor: CATEGORY_TOKENS.evidence.stroke,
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
    expect(card).toHaveStyle({
      height: '156px',
      backgroundColor: 'var(--color-surface)',
      borderLeftColor: CATEGORY_TOKENS.evidence.stroke,
    });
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
    expect(within(card).getByLabelText(/^履行时段/)).toBeVisible();
    expect(within(card).queryByText('履约请求')).toBeNull();
    expect(card).toHaveStyle({
      height: '82px',
      borderWidth: '1px',
      borderLeftColor: CATEGORY_TOKENS.evidence.borderMuted,
      backgroundColor: CATEGORY_TOKENS.evidence.businessFill,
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
