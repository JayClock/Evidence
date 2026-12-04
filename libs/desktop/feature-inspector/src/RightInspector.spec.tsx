import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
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

  it('keeps the object summary and two detail tabs focused on the selected request', () => {
    const { session, renderInspector } = setup(
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    );
    renderInspector();
    const summary = screen.getByRole('region', { name: '对象摘要' });
    expect(summary).toHaveTextContent(/^履约请求商品采购交付请求$/);
    expect(within(summary).queryByRole('button')).toBeNull();
    expect(screen.queryByRole('button', { name: /要素台账/ })).toBeNull();
    const tabs = within(screen.getByRole('tablist', { name: '对象详情分区' }));
    expect(tabs.getAllByRole('tab')).toHaveLength(2);
    expect(
      tabs.getByRole('tab', { name: '业务与权责', selected: true }),
    ).toBeVisible();
    const responsibility = screen.getByRole('region', { name: '权责与时间窗' });
    expect(responsibility).toHaveTextContent('权利方：供应方义务方：采购方');
    expect(responsibility).toHaveTextContent('履约时限');
    expect(screen.queryByRole('region', { name: '字段清单' })).toBeNull();
    fireEvent.mouseDown(tabs.getByRole('tab', { name: '规则与字段' }), {
      button: 0,
    });
    expect(screen.getByRole('region', { name: '字段清单' })).toHaveTextContent(
      '来源锁 · API',
    );
    expect(screen.getByRole('region', { name: '履约结构' })).toHaveTextContent(
      'rule.delivery-completion',
    );
    expect(session.canUndo()).toBe(false);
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
    expect(screen.getByText('签署/经办角色').parentElement).toHaveTextContent(
      '关联对象缺失 · role.missing',
    );
  });

  it('resets the active tab for a new node and opens fields when an attribute is selected', () => {
    const { session } = setup('9f790b4d-f91f-59f1-afa0-5408679f49dd');
    const inspector = () => (
      <RightInspector
        graph={session.getGraph()}
        selection={session.getSelection()}
      />
    );
    const { rerender } = render(inspector());
    fireEvent.mouseDown(screen.getByRole('tab', { name: '规则与字段' }), {
      button: 0,
    });
    const contractId = '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a';
    session.select(contractId);
    rerender(inspector());
    expect(
      screen.getByRole('tab', { name: '业务与权责', selected: true }),
    ).toBeVisible();
    session.selectAttribute(contractId, 'signed_at');
    rerender(inspector());
    expect(
      screen.getByRole('tab', { name: '规则与字段', selected: true }),
    ).toBeVisible();
    expect(screen.getByRole('listitem', { current: true })).toHaveTextContent(
      'signed_at',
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

  it('shows the role’s context and notes when provided', () => {
    const document = createDesktopFixture();
    const role = document.entities.find(({ key }) => key === 'role.buyer');
    if (!role) throw new Error('Missing buyer role fixture');
    const inspect = () => (
      <RightInspector
        graph={createDomainGraph(document)}
        selection={{
          kind: 'entities',
          primaryId: role.id,
          nodeIds: [role.id],
          attributeName: null,
        }}
      />
    );
    role.notes = '负责采购签收。';
    const { rerender } = render(inspect());
    expect(screen.getByRole('region', { name: '对象摘要' })).toHaveTextContent(
      '商品采购',
    );
    expect(screen.queryByRole('region', { name: '权责与时间窗' })).toBeNull();
    expect(screen.getByRole('region', { name: '备注' })).toHaveTextContent(
      role.notes,
    );
    role.notes = '   ';
    rerender(inspect());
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
