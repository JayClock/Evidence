import {
  candidateRoute,
  reviewRoute,
} from '@evidence-poc/desktop-testing/liveDelivery';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  type DualOperatorCommand,
  buildRouteAddresses,
  createDomainGraph,
  createModelSession,
} from '@evidence-poc/evidence-model-core';

import { resolveInspectorHeaderMeta } from './inspector/inspectorHeaderMeta';
import { RightInspector } from './RightInspector';
import {
  createDesktopArchitectureFixture,
  createDesktopFixture,
} from '@evidence-poc/desktop-testing';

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
    fireEvent.mouseDown(screen.getByRole('tab', { name: '规则与字段' }), {
      button: 0,
    });
    expect(screen.getByRole('region', { name: '字段清单' })).toBeVisible();
  });

  it('renders the registry groups and the stable id read-only', () => {
    setup('9f790b4d-f91f-59f1-afa0-5408679f49dd').renderInspector();

    expect(
      screen.getByRole('tab', { name: '业务与权责', selected: true }),
    ).toBeVisible();
    fireEvent.mouseDown(screen.getByRole('tab', { name: '规则与字段' }), {
      button: 0,
    });
    expect(screen.getByRole('region', { name: '字段清单' })).toHaveTextContent(
      '来源锁 · API',
    );
    expect(
      screen.getByText('9f790b4d-f91f-59f1-afa0-5408679f49dd'),
    ).toBeVisible();
    fireEvent.mouseDown(screen.getByRole('tab', { name: '关系与接口' }), {
      button: 0,
    });
    expect(screen.getByRole('region', { name: '基础信息' })).toBeVisible();
    expect(screen.getByRole('region', { name: '责任锚定' })).toBeVisible();
  });

  it('keeps business labels, commitment and deadlines while switching specifications in place', () => {
    const graph = createDomainGraph(createDesktopFixture());
    const selection = {
      kind: 'entities',
      primaryId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      nodeIds: ['9f790b4d-f91f-59f1-afa0-5408679f49dd'],
      attributeName: null,
    } as const;
    const routes = [
      candidateRoute(
        reviewRoute('request', 'request', {
          entityRef: selection.primaryId,
          path: '/delivery-requests',
        }),
      ),
      candidateRoute(
        reviewRoute('detail', 'read', {
          entityRef: selection.primaryId,
          path: '/delivery-requests/{id}',
        }),
        false,
      ),
    ];
    const toggle = vi.fn();
    const { container: business } = render(
      <RightInspector
        graph={graph}
        selection={selection}
        routes={routes}
        onToggleRoute={toggle}
      />,
    );
    expect(screen.getByRole('region', { name: '对象摘要' })).toHaveTextContent(
      '履约请求',
    );
    expect(
      screen.getByRole('region', { name: '权责与时间窗' }),
    ).toHaveTextContent('权利方：供应方义务方：采购方');
    expect(screen.getByText(/正常完成/)).toHaveTextContent('收到「交付确认」');
    fireEvent.click(screen.getByRole('button', { name: '履约流向' }));
    expect(screen.queryByText(/正常完成/)).toBeNull();
    expect(business).toHaveTextContent('交付请求');
    expect(business).toHaveTextContent('履约时限');
    expect(screen.getByText('POST /delivery-requests')).toBeVisible();
    fireEvent.mouseDown(screen.getByRole('tab', { name: '关系与接口' }), {
      button: 0,
    });
    expect(
      screen.getByRole('checkbox', { name: 'POST /delivery-requests' }),
    ).toBeDisabled();
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'GET /delivery-requests/{id}' }),
    );
    expect(toggle).toHaveBeenCalledWith('detail', true);
    expect(
      screen.getByText('9f790b4d-f91f-59f1-afa0-5408679f49dd'),
    ).toBeVisible();
  });

  it('identifies a missing associated object on the selected request', () => {
    const document = createDesktopFixture();
    const request = document.entities.find(
      (entity) => entity.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    );
    if (request?.category !== 'evidence')
      throw new Error('Missing request fixture');
    request.responsibleRoleRef = 'role.missing';
    render(
      <RightInspector
        graph={createDomainGraph(document)}
        selection={{
          kind: 'entities',
          primaryId: request.id,
          nodeIds: [request.id],
          attributeName: null,
        }}
      />,
    );
    fireEvent.mouseDown(screen.getByRole('tab', { name: '关系与接口' }), {
      button: 0,
    });
    expect(screen.getByText('签署/经办角色').parentElement).toHaveTextContent(
      '关联对象缺失 · role.missing',
    );
  });

  it('shows the entity name as text, not a writable field', () => {
    setup('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a').renderInspector();
    expect(screen.getByText('采购协议')).toBeVisible();
    expect(screen.getByText('Procurement Contract')).toBeVisible();
    expect(screen.getByText('evidence.contract')).toBeVisible();
    expect(
      within(screen.getByRole('region', { name: '对象摘要' })).queryByRole(
        'textbox',
      ),
    ).toBeNull();
  });

  it('keeps the business key focused while the English name updates its route and restores rejected keys', () => {
    const model = createDesktopFixture();
    const subscriber = model.entities.find(
      ({ key }) => key === 'participant.buyer',
    )!;
    const domain = model.entities.find(({ key }) => key === 'context.catalog')!;
    if (subscriber.category !== 'participant' || domain.category !== 'context')
      throw new Error('Missing domain fixture');
    Object.assign(subscriber, {
      name: 'Subscriber',
      key: 'party.subscriber',
      contextRef: domain.id,
      lifecycle: 'creatable',
    });
    domain.rootRefs!.push(subscriber.id);
    const session = createModelSession({ document: model });
    session.select(subscriber.id);
    const renameEntity = vi.fn(
      (input: DualOperatorCommand<'rename_entity'>['input']) => {
        try {
          session.dispatch({ operator: 'rename_entity', input });
          return true;
        } catch {
          return false;
        }
      },
    );
    const quickMutate = {
      renameEntity,
      renameRelationship: vi.fn(),
      updateCardinality: vi.fn(),
      rebindResponsibleRole: vi.fn(),
      deleteSelection: vi.fn(),
      lockRequestInput: vi.fn(),
    };
    const pane = () => {
      const route = buildRouteAddresses(session.getDocument()).find(
        (r) => r.entityRef === subscriber.id && r.purpose === 'register',
      )!;
      return (
        <RightInspector
          graph={session.getGraph()}
          selection={session.getSelection()}
          quickMutate={quickMutate}
          routes={[
            candidateRoute(
              reviewRoute(route.id, route.purpose, {
                entityRef: subscriber.id,
                path: route.path,
              }),
            ),
          ]}
        />
      );
    };
    const { rerender } = render(pane());
    expect(screen.getByText('POST /subscribers')).toBeVisible();
    const name = screen.getByRole('textbox', { name: '英文业务名' });
    const key = screen.getByRole('textbox', { name: '业务键' });
    act(() => name.focus());
    fireEvent.change(name, { target: { value: 'User' } });
    act(() => key.focus());
    expect(renameEntity).toHaveBeenCalledExactlyOnceWith({
      entityId: subscriber.id,
      name: 'User',
      key: 'party.user',
    });
    rerender(pane());
    expect(key).toHaveFocus();
    expect(key).toHaveValue('party.user');
    expect(screen.getByText('POST /users')).toBeVisible();
    for (const value of ['Party.User', domain.key]) {
      fireEvent.change(key, { target: { value } });
      fireEvent.blur(key);
      expect(key).toHaveValue('party.user');
    }
    fireEvent.change(key, { target: { value: 'party.reader' } });
    fireEvent.blur(key);
    rerender(pane());
    expect(screen.getByText('POST /readers')).toBeVisible();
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

    fireEvent.mouseDown(screen.getByRole('tab', { name: '规则与字段' }), {
      button: 0,
    });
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

  it('shows only the declared context for a role', () => {
    setup('60db6e9d-fb72-5844-a565-ecfdfeabe61b').renderInspector();
    fireEvent.mouseDown(screen.getByRole('tab', { name: '关系与接口' }), {
      button: 0,
    });
    expect(screen.getByText('所属上下文').parentElement).toHaveTextContent(
      'e0d0675e-06b3-5915-af89-0107287723fe',
    );
    expect(
      screen.queryByText('c972e527-0f1b-5bbd-a650-05566aeecf0b'),
    ).toBeNull();
    expect(screen.queryByRole('combobox', { name: '所属上下文' })).toBeNull();
  });

  it('omits responsibility fields for roles', () => {
    setup('60db6e9d-fb72-5844-a565-ecfdfeabe61b').renderInspector();
    fireEvent.mouseDown(screen.getByRole('tab', { name: '关系与接口' }), {
      button: 0,
    });

    expect(screen.queryByText('责任锚定')).not.toBeInTheDocument();
    expect(screen.getByText('基础信息')).toBeInTheDocument();
  });

  it('copies the selected entity ID and opens its rules in the same inspector', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const previous = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    try {
      setup('9f790b4d-f91f-59f1-afa0-5408679f49dd').renderInspector();
      fireEvent.click(screen.getByRole('button', { name: '复制对象编号' }));
      expect(await screen.findByText('已复制')).toBeVisible();
      expect(writeText).toHaveBeenCalledWith(
        '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      );
      fireEvent.mouseDown(screen.getByRole('tab', { name: '规则与字段' }), {
        button: 0,
      });
      expect(
        screen.getByRole('region', { name: '履约结构' }),
      ).toHaveTextContent('rule.delivery-completion');
    } finally {
      if (previous) Object.defineProperty(navigator, 'clipboard', previous);
      else Reflect.deleteProperty(navigator, 'clipboard');
    }
  });

  it('opens the ledger sheet from the inspector footer', () => {
    setup('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a').renderInspector();

    fireEvent.click(screen.getByRole('button', { name: /查看核心要素台账/ }));

    expect(
      screen.getByRole('dialog', { name: /^核心要素台账 · 采购协议/ }),
    ).toBeInTheDocument();
  });

  it('opens the ledger sheet with Alt+L', () => {
    setup('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a').renderInspector();

    render(<input aria-label="其他面板输入" />);
    fireEvent.keyDown(screen.getByLabelText('其他面板输入'), {
      key: 'l',
      altKey: true,
      code: 'KeyL',
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.keyDown(window, { key: 'l', altKey: true, code: 'KeyL' });

    expect(
      screen.getByRole('dialog', { name: /^核心要素台账 · 采购协议/ }),
    ).toBeInTheDocument();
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
          routes={[]}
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
      expect(resolveInspectorHeaderMeta(selection, graph)).toMatchObject({
        title: '模型总览',
        deleteLabel: undefined,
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
