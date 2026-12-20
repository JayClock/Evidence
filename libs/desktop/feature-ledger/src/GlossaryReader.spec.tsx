import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { createDomainGraph } from '@evidence/model-core';
import type { AttributeAST } from '@evidence/schema';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { assert, describe, expect, it, vi } from 'vitest';
import { GlossaryReader, type GlossaryReaderProps } from './GlossaryReader';
import {
  indexGlossaryRoutes,
  projectGlossary,
  termKey,
  type GlossaryOccurrence,
  type TermRef,
} from './glossaryProjection';

const contract = '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a';
const request = '9f790b4d-f91f-59f1-afa0-5408679f49dd';
const confirmation = '6f95bdde-3c9e-530c-a110-0eb3b699638a';
const company = 'bab41fd4-d764-53a0-a8a0-5c0daca7879c';
const buyer = '60db6e9d-fb72-5844-a565-ecfdfeabe61b';
const supplier = 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05';
const boundary = 'e0d0675e-06b3-5915-af89-0107287723fe';
const invoiceProvider = '7f548553-4825-47f0-9b03-7780b3377ee2';

const object = (entityId: string): TermRef => ({ kind: 'object', entityId });
const field = (entityId: string, attribute: string): TermRef => ({
  kind: 'field',
  entityId,
  attribute,
});
const rule = (ruleId: string): TermRef => ({ kind: 'rule', ruleId });

const attr = (
  name: string,
  label: string,
  extra?: Partial<AttributeAST>,
): AttributeAST => ({
  name,
  label,
  meaning: `${label}的业务定义`,
  valueType: 'int',
  required: true,
  ...extra,
});

function fixture() {
  const model = createDesktopFixture();
  model.entities
    .find(({ id }) => id === contract)!
    .attributes!.push(
      attr('quantity', '采购数量', { source: { kind: 'fact' } }),
      attr('unit_minor', '成交单价', { source: { kind: 'fact' } }),
      attr('total_minor', '订单总价', { derivedByRuleRef: 'rule.total' }),
      attr('note', '备注'),
    );
  model.entities
    .find(({ id }) => id === confirmation)!
    .attributes!.push(
      attr('paid_minor', '已付货款', { derivedByRuleRef: 'rule.payment' }),
      attr('settled_minor', '已结算货款', {
        derivedByRuleRef: 'rule.settlement',
      }),
      attr('invoice_no', '电子发票号码', {
        valueType: 'string',
        source: {
          kind: 'capability-output',
          roleRef: invoiceProvider,
          operation: 'issue_invoice',
          output: 'invoice_number',
        },
      }),
    );
  model.entities.push({
    type: 'entity',
    category: 'role',
    kind: 'third_party',
    id: invoiceProvider,
    name: 'Invoice Provider',
    label: '电子发票服务',
    key: 'role.invoice-provider',
    contextRef: boundary,
    capabilities: [
      {
        name: 'issue_invoice',
        label: '开具发票',
        description: '开具电子发票',
        inputs: [],
        errors: [],
        outputs: [
          {
            name: 'invoice_number',
            label: '发票号码',
            meaning: '开票系统返回的号码',
            valueType: 'string',
            required: true,
          },
        ],
      },
    ],
  });
  model.relationships.push({
    type: 'relationship',
    id: 'relation.invoice-provider',
    kind: 'references',
    sourceRef: confirmation,
    targetRef: invoiceProvider,
    label: '查阅开票服务',
  });
  model.rules.push(
    {
      type: 'rule',
      id: 'rule.total',
      label: '计算订单总价',
      description: '成交单价乘以采购数量',
      kind: 'derivation',
      contextRef: boundary,
      bindings: { order: { ref: contract } },
      expression: 'order.quantity * order.unit_minor',
      resultType: 'int',
      target: { entityRef: contract, attribute: 'total_minor' },
    },
    {
      type: 'rule',
      id: 'rule.payment',
      label: '计算应付货款',
      description: '按照订单总价计算',
      kind: 'derivation',
      contextRef: boundary,
      bindings: { order: { ref: contract } },
      expression: 'order.total_minor',
      resultType: 'int',
      target: { entityRef: confirmation, attribute: 'paid_minor' },
    },
    {
      type: 'rule',
      id: 'rule.settlement',
      label: '计算结算金额',
      description: '以已付货款为依据',
      kind: 'derivation',
      contextRef: boundary,
      bindings: { payment: { ref: confirmation } },
      expression: 'payment.paid_minor',
      resultType: 'int',
      target: { entityRef: confirmation, attribute: 'settled_minor' },
    },
    {
      type: 'rule',
      id: 'rule.unverified',
      label: '付款前检查',
      description: '付款前确认关联依据',
      kind: 'precondition',
      contextRef: boundary,
      bindings: {
        order: { ref: contract },
        dangling: { ref: '9205e7c7-898e-4588-960b-fd92dd2e81c7' },
      },
      expression: 'order.pending && dangling.ready',
      resultType: 'bool',
      trigger: { event: 'before_emit', subjectRef: request },
    },
    {
      type: 'rule',
      id: 'rule.unfocused',
      label: '仅用运行时条件',
      description: '等待外部状态',
      kind: 'precondition',
      contextRef: boundary,
      bindings: { enabled: { type: 'bool' } },
      expression: 'enabled',
      resultType: 'bool',
      trigger: { event: 'before_emit', subjectRef: request },
    },
  );
  return model;
}

function setup(term: TermRef, override: Partial<GlossaryReaderProps> = {}) {
  const props: GlossaryReaderProps = {
    projection: projectGlossary(createDomainGraph(fixture())),
    term,
    engineering: false,
    diagnostics: null,
    occurrences: new Map(),
    onOpenTerm: vi.fn(),
    onLocate: vi.fn(),
    onCompareTermChange: vi.fn(),
    onAskAI: vi.fn(),
    ...override,
  };
  return { props, ...render(<GlossaryReader {...props} />) };
}

function section(title: string) {
  const node = screen.getByRole('heading', { name: title }).closest('section');
  assert(node);
  return within(node);
}

describe('GlossaryReader', () => {
  it('reads verified data flow in both directions and reveals traced indirect hops on request', () => {
    const { props, rerender } = setup(field(contract, 'total_minor'));
    expect(screen.getByRole('heading', { name: '订单总价' })).toBeVisible();
    expect(
      screen.queryByText('order.quantity * order.unit_minor'),
    ).not.toBeInTheDocument();
    rerender(<GlossaryReader {...props} engineering />);
    expect(
      section('规则表达式').getByText('order.quantity * order.unit_minor'),
    ).toBeVisible();
    const upstream = section('直接上游');
    fireEvent.click(
      upstream.getByRole('button', { name: '采购协议 · 采购数量' }),
    );
    expect(props.onOpenTerm).toHaveBeenCalledWith(
      field(contract, 'quantity'),
      undefined,
    );
    const downstream = section('直接下游');
    fireEvent.click(
      downstream.getByRole('button', { name: '交付确认 · 已付货款' }),
    );
    expect(props.onOpenTerm).toHaveBeenCalledWith(
      field(confirmation, 'paid_minor'),
      undefined,
    );
    expect(
      screen.queryByRole('button', { name: '交付确认 · 已结算货款' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '展开间接依赖' }));
    expect(screen.getByText('第 2 跳 ·')).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: '交付确认 · 已结算货款' }),
    );
    expect(props.onOpenTerm).toHaveBeenLastCalledWith(
      field(confirmation, 'settled_minor'),
      undefined,
    );
    fireEvent.click(screen.getByRole('button', { name: '收起间接依赖' }));
    expect(
      screen.queryByRole('button', { name: '交付确认 · 已结算货款' }),
    ).not.toBeInTheDocument();

    rerender(
      <GlossaryReader {...props} term={field(confirmation, 'paid_minor')} />,
    );
    expect(
      section('直接上游').getByRole('button', { name: '采购协议 · 订单总价' }),
    ).toBeVisible();
  });

  it('marks a dependency loop as visited and retains a single link for each hop', () => {
    const model = fixture();
    const quantity = model.entities
      .find(({ id }) => id === contract)!
      .attributes!.find(({ name }) => name === 'quantity')!;
    delete quantity.source;
    quantity.derivedByRuleRef = 'rule.cyclic';
    model.rules.push({
      type: 'rule',
      id: 'rule.cyclic',
      label: '数量循环',
      description: '循环模型',
      kind: 'derivation',
      contextRef: boundary,
      bindings: { payment: { ref: confirmation } },
      expression: 'payment.paid_minor',
      resultType: 'int',
      target: { entityRef: contract, attribute: 'quantity' },
    });
    setup(field(contract, 'quantity'), {
      projection: projectGlossary(createDomainGraph(model)),
    });
    fireEvent.click(screen.getByRole('button', { name: '展开间接依赖' }));
    const downstream = screen.getByRole('heading', {
      name: '间接下游',
    }).parentElement!;
    expect(within(downstream).getAllByText('已访问')).toHaveLength(1);
    expect(
      within(downstream).getByRole('button', { name: '采购协议 · 采购数量' }),
    ).toBeVisible();
  });

  it('shows capability provenance and keeps undeclared field sources distinct', () => {
    const { props, rerender } = setup(field(confirmation, 'invoice_no'));
    const sources = section('字段来源');
    expect(sources.getByText('能力输出')).toBeVisible();
    expect(sources.getByText('开具发票 → 发票号码')).toBeVisible();
    fireEvent.click(sources.getByRole('button', { name: '电子发票服务' }));
    expect(props.onOpenTerm).toHaveBeenCalledWith(
      object(invoiceProvider),
      undefined,
    );
    expect(screen.queryByText('invoice_no')).not.toBeInTheDocument();
    rerender(<GlossaryReader {...props} engineering />);
    expect(screen.getByText('invoice_no')).toBeVisible();
    expect(screen.getByText('issue_invoice · invoice_number')).toBeVisible();
    rerender(<GlossaryReader {...props} term={field(contract, 'note')} />);
    expect(section('字段来源').getByText('未声明来源')).toBeVisible();
  });

  it('shows a conditional rule trigger and unresolved reads without an invented output or AI target', () => {
    const { props, rerender } = setup(rule('rule.unverified'));
    expect(section('触发条件').getByText('凭证发出前')).toBeVisible();
    expect(
      section('触发条件').getByRole('button', { name: '交付请求' }),
    ).toBeVisible();
    expect(section('读取依据').getByText('关联对象，字段待核实')).toBeVisible();
    expect(
      screen.queryByRole('heading', { name: '写入目标' }),
    ).not.toBeInTheDocument();
    expect(props.onAskAI).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '问 AI' }));
    expect(props.onAskAI).toHaveBeenCalledWith(
      expect.objectContaining({
        terms: [rule('rule.unverified')],
        nodeIds: [contract],
      }),
    );
    rerender(
      <GlossaryReader {...props} term={rule('rule.unfocused')} engineering />,
    );
    expect(section('规则表达式').getByText('enabled')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '问 AI' }),
    ).not.toBeInTheDocument();
  });

  it('uses exact example identities and keeps read-only and structural examples out of chain debugging', () => {
    const term = field(contract, 'quantity');
    const base: GlossaryOccurrence = {
      flowId: 'order',
      flowTitle: '重复签约',
      stepKey: 'order.first',
      stepLabel: '第 1 步',
      instanceLabel: '首份订单',
      entityId: contract,
      attribute: 'quantity',
      reason: 'receipt',
      sample: { value: 0, source: 'authored' },
    };
    const second: GlossaryOccurrence = {
      ...base,
      stepKey: 'order.second',
      stepLabel: '第 2 步',
      instanceLabel: '补充订单',
      routeId: 'route.confirmed',
      sample: { value: false, source: 'assertion' },
    };
    const journey: GlossaryOccurrence = {
      ...base,
      flowId: 'journey',
      flowTitle: '正向履约旅程',
      journey: true,
      actTitle: '签约幕',
    };
    const preview: GlossaryOccurrence = {
      ...base,
      flowId: 'generated',
      flowTitle: '结构推导',
      preview: true,
      sample: { value: '', source: 'preview' },
    };
    const read: GlossaryOccurrence = {
      ...base,
      flowId: 'read',
      flowTitle: '查询订单',
      read: true,
      sample: undefined,
    };
    const onViewStory = vi.fn();
    const onViewContract = vi.fn();
    const onChainDebug = vi.fn();
    const { props } = setup(term, {
      occurrences: new Map([
        [termKey(term), [base, second, journey, preview, read]],
      ]),
      occurrence: second,
      onViewStory,
      onViewContract,
      canViewContract: ({ routeId }) => Boolean(routeId),
      onChainDebug,
      canDebug: ({ flowId, stepKey }) =>
        (flowId !== 'journey' && stepKey !== base.stepKey) ||
        flowId === 'generated' ||
        flowId === 'read',
    });
    expect(
      screen.getByRole('heading', { name: '故事实例 · 2 处' }),
    ).toBeVisible();
    const story = screen
      .getByRole('heading', { name: '重复签约 · 补充订单 · 第 2 步' })
      .closest('li')!;
    expect(within(story).getByText('当前来源')).toBeVisible();
    expect(within(story).getByText('false')).toBeVisible();
    const first = screen
      .getByRole('heading', { name: '重复签约 · 首份订单 · 第 1 步' })
      .closest('li')!;
    expect(within(first).getByText('0')).toBeVisible();
    expect(screen.getByText('""')).toBeVisible();
    expect(
      screen.getByRole('heading', { name: /正向履约旅程 · 签约幕/ }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: /查询订单.*查阅/ }),
    ).toBeVisible();
    fireEvent.click(within(story).getByRole('button', { name: /查看故事/ }));
    fireEvent.click(within(story).getByRole('button', { name: /查看契约/ }));
    fireEvent.click(within(story).getByRole('button', { name: /链式联调/ }));
    expect(onViewStory).toHaveBeenCalledExactlyOnceWith(second);
    expect(onViewContract).toHaveBeenCalledExactlyOnceWith(second);
    expect(onChainDebug).toHaveBeenCalledExactlyOnceWith(second);
    expect(screen.getAllByRole('button', { name: /链式联调/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '在画布定位' }));
    expect(props.onLocate).toHaveBeenCalledExactlyOnceWith(contract);
    fireEvent.click(screen.getByRole('button', { name: '问 AI' }));
    expect(props.onAskAI).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        terms: [term],
        nodeIds: [contract],
        labels: ['采购协议 · 采购数量'],
      }),
    );
  });

  it('offers verified no-story contracts and reports unknown analysis separately from empty results', () => {
    const onViewRoute = vi.fn();
    const { props, rerender } = setup(object(contract), {
      engineering: true,
      onViewRoute,
    });
    expect(screen.getByText('暂无关联的故事步骤')).toBeVisible();
    expect(screen.getByText('接口绑定待确认')).toBeVisible();
    expect(screen.getByText('待检查')).toBeVisible();
    expect(screen.queryByText('通过')).not.toBeInTheDocument();
    rerender(
      <GlossaryReader
        {...props}
        routes={indexGlossaryRoutes([])}
        diagnostics={new Map()}
      />,
    );
    expect(screen.getByText('未绑定接口')).toBeVisible();
    expect(screen.getByText('通过')).toBeVisible();
    rerender(
      <GlossaryReader
        {...props}
        routes={indexGlossaryRoutes([
          {
            entityRef: contract,
            id: 'route.contract',
            method: 'POST',
            path: '/contracts',
          },
          { entityRef: contract, method: 'GET', path: '/draft-contracts' },
        ])}
      />,
    );
    expect(screen.getByText('/draft-contracts')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '查看契约 · GET /draft-contracts' }),
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: '查看契约 · POST /contracts' }),
    );
    expect(onViewRoute).toHaveBeenCalledExactlyOnceWith(
      'route.contract',
      contract,
      undefined,
    );
  });

  it('preserves individual check severities while describing field results as host checks', () => {
    const { props, rerender } = setup(field(contract, 'quantity'), {
      diagnostics: new Map([
        [
          contract,
          {
            severity: 'block',
            issues: [
              {
                issueId: 'missing',
                severity: 'block',
                source: 'check_fm',
                code: 'MISSING',
                message: '缺少履约前置条件',
              },
              {
                issueId: 'pending',
                severity: 'warn',
                source: 'audit_key_data',
                code: 'PENDING',
                message: '时间单位待确认',
              },
              {
                issueId: 'example',
                severity: 'info',
                source: 'audit_story_complexity',
                code: 'EXAMPLE',
                message: '补充正向故事',
              },
            ],
          },
        ],
      ]),
    });
    expect(screen.getByText('所属对象检查')).toBeVisible();
    expect(screen.getByText('阻断')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '检查详情' }));
    const item = screen.getByText('时间单位待确认').closest('li')!;
    expect(within(item).getByText('警告')).toBeVisible();
    expect(screen.getByText('信息')).toBeVisible();
    rerender(<GlossaryReader {...props} diagnostics={null} />);
    expect(screen.getByText('待检查')).toBeVisible();
    expect(screen.queryByText('时间单位待确认')).not.toBeInTheDocument();
  });

  it('keeps the selected story step when drilling into a field shown on that step', () => {
    const host = object(contract);
    const quantity = field(contract, 'quantity');
    const target: GlossaryOccurrence = {
      entityId: contract,
      flowId: 'story.order',
      stepKey: 'story.order:second',
      stepLabel: '第 2 步',
      reason: 'receipt',
    };
    const earlier = {
      ...target,
      stepKey: 'story.order:first',
      attribute: 'quantity',
    };
    const exact = { ...target, attribute: 'quantity' };
    const { props } = setup(host, {
      occurrence: target,
      occurrences: new Map([
        [termKey(host), [target]],
        [termKey(quantity), [earlier, exact]],
      ]),
    });
    const fields = within(
      screen.getByRole('table', { name: '采购协议的字段' }),
    );
    fireEvent.click(fields.getByRole('button', { name: '采购数量' }));
    expect(props.onOpenTerm).toHaveBeenLastCalledWith(quantity, exact);
    fireEvent.click(fields.getByRole('button', { name: '备注' }));
    expect(props.onOpenTerm).toHaveBeenLastCalledWith(
      field(contract, 'note'),
      undefined,
    );
  });

  it('compares the two chosen identities, retains the pair on return, and only states formal direct relations', () => {
    const model = fixture();
    model.entities.find(({ id }) => id === supplier)!.label = '采购方企业';
    const projection = projectGlossary(createDomainGraph(model));
    const onAskAI = vi.fn();
    function ComparisonHarness() {
      const [open, setOpen] = useState(false);
      const [right, setRight] = useState<TermRef>();
      return (
        <GlossaryReader
          projection={projection}
          term={object(company)}
          occurrences={new Map()}
          engineering={false}
          diagnostics={null}
          compareOpen={open}
          compareTerm={right}
          onCompareOpenChange={setOpen}
          onCompareTermChange={setRight}
          onOpenTerm={vi.fn()}
          onLocate={vi.fn()}
          onAskAI={onAskAI}
        />
      );
    }
    render(<ComparisonHarness />);
    fireEvent.click(screen.getByRole('button', { name: '辨析概念' }));
    expect(screen.getByRole('heading', { name: '概念辨析' })).toHaveFocus();
    expect(
      screen.queryByRole('button', { name: '请 AI 辨析' }),
    ).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('combobox', { name: '对比概念' }), {
      key: 'ArrowDown',
    });
    expect(screen.getByRole('group', { name: '建议搭配' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: /^采购方 ·/ }));
    expect(screen.getByText('采购方企业扮演采购方')).toBeVisible();
    expect(
      screen.getByRole('columnheader', { name: /^右侧 · 采购方 ·/ }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '请 AI 辨析' }));
    expect(onAskAI).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        terms: [object(company), object(buyer)],
        nodeIds: [company, buyer],
        labels: ['采购方企业', '采购方'],
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: '返回词条' }));
    expect(screen.getByRole('heading', { name: '采购方企业' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: '辨析概念' }));
    expect(screen.getByText('采购方企业扮演采购方')).toBeVisible();
    fireEvent.keyDown(screen.getByRole('combobox', { name: '对比概念' }), {
      key: 'ArrowDown',
    });
    fireEvent.click(
      screen.getByRole('option', { name: /^采购方企业 · 商品采购 · 角色/ }),
    );
    expect(
      screen.queryByRole('heading', { name: '模型中的直接关系' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '请 AI 辨析' }));
    expect(onAskAI).toHaveBeenLastCalledWith(
      expect.objectContaining({
        terms: [object(company), object(supplier)],
        nodeIds: [company, supplier],
      }),
    );
  });
});
