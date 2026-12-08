import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { createModelSession } from '@evidence-poc/evidence-model-session';

import { resolveInspectorHeaderMeta } from './inspector/inspectorHeaderMeta';
import { RightInspector, type RightInspectorProps } from './RightInspector';
import {
  createDesktopArchitectureFixture,
  createDesktopFixture,
} from '@evidence-poc/desktop-testing';
import {
  candidateRoute,
  forbiddenRoleDefense,
  liveDeliveryPreview,
  reviewRoute,
} from '@evidence-poc/desktop-testing/liveDelivery';

const setup = (nodeId: string | null) => {
  const session = createModelSession({ document: createDesktopFixture() });
  session.select(nodeId);
  const renderInspector = () =>
    render(
      <RightInspector
        graph={session.getGraph()}
        selection={session.getSelection()}
      />,
    );

  return { session, renderInspector };
};

describe('RightInspector', () => {
  it('shows identity, service timestamps and domain fields with their distinct origins', () => {
    const document = createDesktopFixture();
    const evidence = document.entities.find(
      ({ kind }) => kind === 'fulfillment_request',
    )!;
    const domain = document.entities.find(({ kind }) => kind === 'thing')!;
    const identity = {
      name: 'id',
      valueType: 'id',
      label: '主键',
      meaning: '实例标识',
    } as const;
    evidence.attributes = [...(evidence.attributes ?? []), identity];
    domain.attributes = [
      identity,
      {
        name: 'title',
        valueType: 'string',
        label: '标题',
        meaning: '领域服务维护',
      },
    ];
    const session = createModelSession({ document });
    session.select(evidence.id);
    const props = () => ({
      graph: session.getGraph(),
      selection: session.getSelection(),
    });
    const { rerender } = render(<RightInspector {...props()} />);
    expect(
      screen.getByRole('button', { name: 'id 字段详情' }),
    ).toHaveTextContent('服务端生成');
    expect(
      screen.getByRole('button', { name: 'started_at 字段详情' }),
    ).toHaveTextContent('服务端打点');
    session.select(domain.id);
    rerender(<RightInspector {...props()} />);
    expect(
      screen.getByRole('button', { name: 'title 字段详情' }),
    ).toHaveTextContent('领域只读');
    expect(
      screen.getByRole('button', { name: 'title 字段详情' }),
    ).toHaveTextContent('只读');
  });
  it('shows static API endpoints only through the engineering lens, with the field list nearby', () => {
    const entityRef = '9f790b4d-f91f-59f1-afa0-5408679f49dd';
    const { session } = setup(entityRef);
    const preview = {
      ...liveDeliveryPreview(),
      candidateRoutes: [
        candidateRoute(reviewRoute('request', 'request', { entityRef })),
      ],
    };
    const props = {
      graph: session.getGraph(),
      selection: session.getSelection(),
    };
    const delivery = { preview, flowStepRoute: null, engineeringLens: false };
    const { rerender } = render(
      <RightInspector {...props} delivery={delivery} />,
    );
    expect(screen.queryByRole('region', { name: '对象投影接口' })).toBeNull();
    expect(screen.getByRole('region', { name: '字段清单' })).toBeVisible();

    rerender(
      <RightInspector
        {...props}
        delivery={{ ...delivery, engineeringLens: true, stale: true }}
      />,
    );
    const api = within(screen.getByRole('region', { name: '对象投影接口' }));
    expect(api.getByText('/request')).toBeVisible();
    expect(api.getByText('API 待刷新')).toBeVisible();
    expect(screen.queryByRole('heading', { name: /核心提交/ })).toBeNull();
    expect(screen.getByRole('region', { name: '字段清单' })).toBeVisible();

    rerender(
      <RightInspector
        {...props}
        delivery={{ ...delivery, engineeringLens: true, preview: null }}
      />,
    );
    expect(screen.queryByRole('region', { name: '对象投影接口' })).toBeNull();
    expect(screen.getByRole('region', { name: '字段清单' })).toBeVisible();
  });

  it('keeps the field list for a role without projected endpoints in engineering view', () => {
    const document = createDesktopFixture();
    const role = document.entities.find(({ key }) => key === 'role.buyer');
    if (!role) throw new Error('Expected the buyer role');
    render(
      <RightInspector
        graph={createDomainGraph(document)}
        selection={{
          kind: 'entities',
          primaryId: role.id,
          nodeIds: [role.id],
          attributeName: null,
        }}
        delivery={{
          engineeringLens: true,
          preview: liveDeliveryPreview(),
          flowStepRoute: null,
        }}
      />,
    );
    expect(screen.queryByRole('region', { name: '对象投影接口' })).toBeNull();
    expect(screen.getByRole('region', { name: '字段清单' })).toHaveTextContent(
      '未声明业务属性',
    );
  });

  it('routes a field diagnostic to the active step table and restores the field list in business view', () => {
    const entityRef = '9f790b4d-f91f-59f1-afa0-5408679f49dd';
    const { session } = setup(entityRef);
    const field = {
      name: 'started_at',
      label: '开始时间',
      meaning: '提交时间',
      required: true,
      reason: 'service-time' as const,
      valueType: 'timestamp',
    };
    const write = candidateRoute(
      reviewRoute('request', 'request', { entityRef, stamped: [field] }),
    );
    const preview = liveDeliveryPreview();
    const props = {
      graph: session.getGraph(),
      selection: {
        kind: 'entities',
        primaryId: entityRef,
        nodeIds: [entityRef],
        attributeName: null,
      },
      delivery: {
        engineeringLens: true,
        preview: {
          ...preview,
          candidateRoutes: [write],
          preview: {
            ...preview.preview,
            negativeDefenses: { [write.id]: [forbiddenRoleDefense] },
          },
        },
        flowStepRoute: {
          storyId: 'procurement',
          stepId: 'request',
          causeRefs: [],
          precedingSteps: [],
          entityRef,
          routeId: write.id,
          expectedStatus: 201,
          domainSeedEntityRefs: [],
        },
      },
    } satisfies RightInspectorProps;
    const { rerender } = render(<RightInspector {...props} />);
    expect(resolveInspectorHeaderMeta(props.selection, props.graph)).toEqual({
      title: '交付请求',
      badge: { variant: 'evidence', label: '履约请求' },
      subtitle: '商品采购',
    });
    expect(screen.queryByRole('region', { name: '对象摘要' })).toBeNull();
    const api = within(screen.getByRole('table', { name: '接口调用链' }));
    expect(screen.queryByRole('region', { name: '字段清单' })).toBeNull();
    expect(api.getByText('无前置读取端点')).toBeVisible();
    expect(api.getByText('无结果回查端点')).toBeVisible();
    expect(
      api.getByRole('row', { name: /响应.*requestState/ }),
    ).toHaveTextContent('"open"');
    const row = api.getByRole('row', { name: /打点.*started_at/ });
    const scrollIntoView = vi.fn();
    Object.defineProperty(row, 'scrollIntoView', { value: scrollIntoView });
    const selection = { ...props.selection, attributeName: field.name };
    rerender(<RightInspector {...props} selection={selection} />);
    expect(row).toHaveAttribute('aria-current', 'true');
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });

    const openNegativeTab = () =>
      fireEvent.mouseDown(screen.getByRole('tab', { name: /负向用例.*1/ }), {
        button: 0,
      });
    openNegativeTab();
    fireEvent.click(screen.getByRole('radio', { name: '403·1' }));
    fireEvent.click(
      screen.getByRole('button', { name: forbiddenRoleDefense.title }),
    );
    rerender(
      <RightInspector
        {...props}
        selection={selection}
        delivery={{
          ...props.delivery,
          flowStepRoute: {
            ...props.delivery.flowStepRoute,
            stepId: 'request-again',
          },
        }}
      />,
    );
    openNegativeTab();
    expect(screen.getByRole('radio', { name: '全部 1' })).toBeChecked();
    expect(
      screen.getByRole('button', { name: forbiddenRoleDefense.title }),
    ).toHaveAttribute('aria-expanded', 'false');

    rerender(
      <RightInspector
        {...props}
        selection={selection}
        delivery={{ ...props.delivery, engineeringLens: false }}
      />,
    );
    expect(screen.queryByRole('table', { name: '接口调用链' })).toBeNull();
    expect(screen.getByRole('region', { name: '对象摘要' })).toHaveTextContent(
      '交付请求',
    );
    const list = within(screen.getByRole('region', { name: '字段清单' }));
    const trigger = list.getByRole('button', { name: 'started_at 字段详情' });
    expect(trigger.closest('li')).toHaveAttribute('aria-current', 'true');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('dispatches a relationship-focused intent for exposed cross-contract coupling', () => {
    const graph = createDomainGraph(createDesktopArchitectureFixture());
    const onDispatchIntent = vi.fn(async () => true);
    render(
      <RightInspector
        graph={graph}
        selection={{ kind: 'relationship', edgeId: 'relation.carrier-1' }}
        onDispatchIntent={onDispatchIntent}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'AI 角色化并反转依赖' }),
    );
    expect(onDispatchIntent).toHaveBeenCalledExactlyOnceWith({
      focus: { kind: 'relationship', edgeId: 'relation.carrier-1' },
      prompt: expect.stringContaining('确认能力角色的业务含义与名称'),
    });
  });

  it('summarizes key data and gate health until an entity is selected', () => {
    const { session } = setup(null);
    const { rerender } = render(
      <RightInspector
        graph={session.getGraph()}
        selection={{ kind: 'none' }}
        gateReport={{ blockCount: 2, warnCount: 3, isStageGateReady: false }}
      />,
    );
    expect(screen.getByLabelText('工程指标')).toHaveTextContent('服务端派生');
    expect(
      screen.getByRole('region', { name: 'API 阶段门禁' }),
    ).toHaveTextContent('BLOCK · 待完善 · 阻断 2 · 警告 3');
    rerender(
      <RightInspector
        graph={session.getGraph()}
        selection={{
          kind: 'entities',
          primaryId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          nodeIds: ['9f790b4d-f91f-59f1-afa0-5408679f49dd'],
          attributeName: null,
        }}
      />,
    );
    expect(screen.queryByRole('region', { name: 'API 阶段门禁' })).toBeNull();
    expect(screen.getByRole('region', { name: '字段清单' })).toBeVisible();
  });

  it('shows the request summary, fields and fulfillment structure on one page', () => {
    const { session, renderInspector } = setup(
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    );
    renderInspector();
    const summary = screen.getByRole('region', { name: '对象摘要' });
    expect(summary).toHaveTextContent(/^履约请求商品采购交付请求$/);
    expect(summary).toHaveClass('bg-surface', 'border-l-[3px]');
    expect(within(summary).queryByRole('button')).toBeNull();
    expect(screen.queryByRole('button', { name: /要素台账/ })).toBeNull();
    expect(screen.queryByRole('tablist')).toBeNull();
    const fields = screen.getByRole('region', { name: '字段清单' });
    const fulfillment = screen.getByRole('region', { name: '履约结构' });
    expect(summary).toAppearBefore(fields);
    expect(fields).toHaveClass('bg-surface');
    expect(fields).toHaveTextContent('来源锁 · API');
    expect(fields).toAppearBefore(fulfillment);
    expect(fulfillment).toHaveTextContent('rule.delivery-completion');
    expect(session.canUndo()).toBe(false);
  });

  it('highlights a selected attribute and preserves its expanded details', () => {
    const { session } = setup('9f790b4d-f91f-59f1-afa0-5408679f49dd');
    const inspector = () => (
      <RightInspector
        graph={session.getGraph()}
        selection={session.getSelection()}
      />
    );
    const { rerender } = render(inspector());
    const contractId = '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a';
    session.select(contractId);
    rerender(inspector());
    fireEvent.click(screen.getByRole('button', { name: 'signed_at 字段详情' }));
    session.selectAttribute(contractId, 'signed_at');
    rerender(inspector());
    expect(
      screen.getByRole('button', { name: 'signed_at 字段详情' }),
    ).toHaveAttribute('aria-expanded', 'true');
    const selected = screen.getByRole('listitem', { current: true });
    expect(selected).toHaveClass('bg-dev-subtle/70', 'border-l-primary');
    expect(selected).toHaveTextContent('signed_at: timestamp');
    const trigger = within(selected).getByRole('button', {
      name: 'signed_at 字段详情',
    });
    expect(within(trigger).getByText('signed_at')).toHaveClass(
      'text-foreground',
    );
    expect(within(trigger).getByText(': timestamp')).toHaveClass(
      'text-muted-foreground',
    );
  });

  it('shows the entity name as text, not a writable field', () => {
    setup('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a').renderInspector();
    expect(screen.getByText('采购协议')).toBeVisible();
    expect(
      within(screen.getByRole('region', { name: '对象摘要' })).queryByRole(
        'textbox',
      ),
    ).toBeNull();
  });

  it('shows declared derivation details when expanding an attribute', () => {
    const onDispatchIntent = vi.fn(async () => true);
    const fixture = createDesktopFixture();
    fixture.entities = fixture.entities.map((entity) =>
      entity.id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a' &&
      entity.category === 'evidence'
        ? {
            ...entity,
            attributes: [
              ...(entity.attributes ?? []),
              {
                name: 'total_amount',
                label: '合同总额（Total Amount）',
                meaning: '按协议数量与单价派生。',
                valueType: 'money',
                keyData: true,
                derivedByRuleRef: 'rule.contract-total',
              },
            ],
          }
        : entity,
    );
    fixture.rules = [
      ...fixture.rules,
      {
        type: 'rule',
        id: 'rule.contract-total',
        kind: 'derivation',
        label: '合同总额派生',
        description: '按数量与单价派生合同总额。',
        contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        bindings: { contract: { ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a' } },
        expression: 'contract.quantity * 100',
        resultType: 'money',
        target: {
          entityRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          attribute: 'total_amount',
        },
      },
    ];

    const session = createModelSession({ document: fixture });

    render(
      <RightInspector
        graph={session.getGraph()}
        onDispatchIntent={onDispatchIntent}
        selection={{
          kind: 'entities',
          primaryId: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          nodeIds: ['35f8cb1d-50ea-5a11-a3d0-20b967bfd12a'],
          attributeName: null,
        }}
      />,
    );

    fireEvent.click(screen.getByLabelText('total_amount 字段详情'));
    const viewer = screen.getByRole('textbox', {
      name: '合同总额（Total Amount）的计算公式',
    });
    expect(viewer).toHaveTextContent('contract.quantity * 100');
    expect(viewer).toHaveAttribute('contenteditable', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'AI 编辑派生公式' }));
    expect(onDispatchIntent).toHaveBeenCalledExactlyOnceWith({
      focus: {
        kind: 'entities',
        nodeIds: ['35f8cb1d-50ea-5a11-a3d0-20b967bfd12a'],
      },
      prompt: expect.stringMatching(/total_amount.*contract\.quantity \* 100/),
    });
    expect(screen.queryByRole('button', { name: '保存派生公式' })).toBeNull();
    expect(session.canUndo()).toBe(false);
  });

  it.each(['role.buyer', 'thing.inventory', 'context.procurement'])(
    'shows the summary and empty field list for %s',
    (key) => {
      const entity = createDesktopFixture().entities.find(
        (e) => e.key === key,
      )!;
      setup(entity.id).renderInspector();
      expect(
        screen.getByRole('region', { name: '对象摘要' }),
      ).toHaveTextContent(entity.label);
      expect(screen.getByText('未声明业务属性')).toBeVisible();
      expect(screen.queryByRole('tablist')).toBeNull();
    },
  );

  it('shows modeled clauses and notes below related fulfillment rules', () => {
    const document = createDesktopFixture();
    const confirmation = document.entities.find(
      ({ key }) => key === 'evidence.confirmation',
    )!;
    const inspect = () => (
      <RightInspector
        graph={createDomainGraph(document)}
        selection={{
          kind: 'entities',
          primaryId: confirmation.id,
          nodeIds: [confirmation.id],
          attributeName: null,
        }}
      />
    );
    confirmation.sourceSnippet = { text: '签收后出具交付确认。' };
    confirmation.notes = '分批签收。';
    const { rerender } = render(inspect());
    const rules = screen.getByRole('region', { name: '关联履约规则' });
    const clause = screen.getByRole('region', { name: '依据条款原文' });
    const notes = screen.getByRole('region', { name: '备注' });
    expect(rules).toHaveTextContent('rule.delivery-completion');
    expect(rules).toAppearBefore(clause);
    expect(clause).toHaveTextContent(confirmation.sourceSnippet.text);
    expect(clause).toAppearBefore(notes);
    expect(notes).toHaveTextContent(confirmation.notes);
    delete confirmation.sourceSnippet;
    confirmation.notes = '   ';
    rerender(inspect());
    expect(screen.queryByRole('region', { name: '依据条款原文' })).toBeNull();
    expect(screen.queryByRole('region', { name: '备注' })).toBeNull();
  });

  it.each([
    [true, 0, 0, 'PASS'],
    [true, 1, 0, 'WARN'],
    [false, 0, 0, 'WARN'],
    [false, 1, 2, 'BLOCK'],
  ] as const)(
    'combines readiness, direct coupling and compatibility into the gate',
    (isStageGateReady, exposedCouplingCount, breakingChangeCount, status) => {
      const open = vi.fn();
      render(
        <RightInspector
          graph={createDomainGraph(
            exposedCouplingCount
              ? createDesktopArchitectureFixture()
              : createDesktopFixture(),
          )}
          selection={{ kind: 'none' }}
          gateReport={{
            blockCount: 0,
            warnCount: 0,
            isStageGateReady,
            breakingChangeCount,
          }}
          delivery={{
            engineeringLens: false,
            preview: liveDeliveryPreview(),
            flowStepRoute: null,
          }}
          onOpenDelivery={open}
        />,
      );
      const gate = screen.getByRole('region', { name: 'API 阶段门禁' });
      expect(gate).toHaveTextContent(status);
      expect(gate).toHaveTextContent(
        `exported: 0 / 0 endpoints · oasdiff: ${breakingChangeCount} breaking`,
      );
      fireEvent.click(screen.getByRole('button', { name: '打开工程交付中心' }));
      expect(open).toHaveBeenCalledOnce();
    },
  );

  it('falls back to the overview header and body for a stale selection', () => {
    const graph = createDomainGraph(createDesktopFixture());
    for (const selection of [
      {
        kind: 'entities',
        primaryId: 'missing',
        nodeIds: ['missing'],
        attributeName: null,
      },
      { kind: 'relationship', edgeId: 'gone' },
    ] as const) {
      expect(resolveInspectorHeaderMeta(selection, graph)).toEqual({
        title: '模型总览',
      });
      const view = render(
        <RightInspector graph={graph} selection={selection} />,
      );
      expect(
        screen.getByRole('region', {
          name: 'API 阶段门禁',
        }),
      ).toBeVisible();
      view.unmount();
    }
  });
});
