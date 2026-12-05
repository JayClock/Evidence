import {
  candidateRoute,
  reviewRoute,
} from '@evidence-poc/desktop-testing/liveDelivery';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EntityRoutesSection } from './EntityRoutesSection';
import type { EntityApiView, IoFieldChip } from './resolveEntityApiView';

const agreement = candidateRoute(
  reviewRoute('agreement', 'read', { entityLabel: '采购协议' }),
);
const request = candidateRoute(reviewRoute('request', 'request'));
const detail = candidateRoute(
  reviewRoute('status', 'read', { entityLabel: '交付请求' }),
);
const list = candidateRoute(
  reviewRoute('list', 'read', { responseShape: 'collection' }),
  false,
);
const chip = (name: string, sampleValue: unknown): IoFieldChip => ({
  name,
  label: name,
  required: true,
  sampleValue,
});
const flowChain = {
  kind: 'flow_chain',
  preReads: [
    {
      route: agreement,
      entryPoints: ['_templates["request"]'],
      consumedOutputs: [chip('quote.unitPrice', 12)],
      sampleJson: {
        _templates: { request: { target: '/request' } },
        unitPrice: 12,
      },
    },
  ],
  preHandoff: {
    rel: 'ev:request',
    halText: '↳ _links["ev:request"].href',
    halFormsText: '↳ _templates["request"]（含 target + 1 项必填声明）',
    gateRoles: ['采购方'],
  },
  write: {
    route: request,
    isActiveStep: true,
    expectedStatus: 202,
    isAsyncAccepted: true,
    pathInputs: [
      {
        name: 'contractId',
        entityRef: agreement.entityRef,
        entityLabel: '采购协议',
        sampleValue: 'agreement-1',
      },
    ],
    inputs: [chip('quantity', 10)],
    process: [
      {
        field: chip('amount', 120),
        kind: 'derived',
        expression: 'quote.unitPrice * request.quantity',
      },
    ],
    transitions: [],
    outputs: [chip('amount', 120)],
    requestExample: { quantity: 10 },
    responseExample: { amount: 120, _links: { self: { href: '/status' } } },
    exampleStatus: 202,
  },
  postHandoff: '202 响应头 Location + _links.self 指向状态轮询端点',
  postReads: [
    {
      route: detail,
      outputSummary: [chip('status', 'pending')],
      affordances: [
        {
          rel: 'ev:refund',
          href: '/refund',
          method: 'POST',
          toRouteId: 'refund',
          breachBranch: {
            kind: 'breach_compensation',
            relationshipRef: 'rel.breach',
            breachedRequestRef: 'request',
            condition: '超过截止时间',
          },
        },
      ],
      sampleJson: { status: 'pending', _links: { self: { href: '/status' } } },
    },
  ],
  extraReads: [list],
} satisfies EntityApiView;

describe('EntityRoutesSection', () => {
  it('renders nothing when the entity has no endpoints', () => {
    const { container } = render(
      <EntityRoutesSection
        view={{ kind: 'none' }}
        hypermediaFormat="hal"
        routesStale
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the static endpoints in one table, with queries first', () => {
    render(
      <EntityRoutesSection
        view={{
          kind: 'static',
          primary: request,
          secondaryReads: [detail, list],
        }}
        hypermediaFormat="hal"
      />,
    );
    const section = within(
      screen.getByRole('region', { name: '对象投影接口' }),
    );
    const table = within(section.getByRole('table'));
    expect(
      table.getAllByRole('columnheader').map((header) => header.textContent),
    ).toEqual(['方式', '路径', '角色 / 导出']);
    const rows = table.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('GET/list主查询 · 列表采购方未导出');
    expect(rows[2]).toHaveTextContent('GET/status详情 · 单条');
    expect(rows[3]).toHaveTextContent('POST/request创建 · 写入');
    expect(section.queryByRole('radiogroup')).toBeNull();
  });

  it('shows the HATEOAS pipeline, conditional transitions, and stale preview', () => {
    const onFocusAttribute = vi.fn();
    const onSelectNode = vi.fn();
    const onOpenDelivery = vi.fn();
    render(
      <EntityRoutesSection
        view={flowChain}
        hypermediaFormat="hal-forms"
        routesStale
        onFocusAttribute={onFocusAttribute}
        onSelectNode={onSelectNode}
        onOpenDelivery={onOpenDelivery}
      />,
    );
    const section = within(
      screen.getByRole('region', { name: '完成本业务所需接口' }),
    );
    for (const name of [/前置读取/, /核心提交/, /结果回查/]) {
      expect(section.getByRole('heading', { name })).toBeVisible();
    }
    for (const label of [
      'HAL-FORMS',
      'API 待刷新',
      'OUT · 被本步消费',
      'quote.unitPrice: 12',
      'IN · 路径定位',
      'IN · 调用方提交（_templates 声明）',
      '⚙ 服务端加工',
      'OUT · 响应 202',
      '202 异步受理',
      'OUT · 读模型字段',
      'ev:refund',
    ]) {
      expect(section.getByText(label)).toBeVisible();
    }
    expect(section.getByText(/target \+ 1 项必填声明/)).toBeVisible();
    expect(section.getByText(/202 响应头 Location/)).toBeVisible();
    expect(section.getByText(/超过截止时间/)).toBeVisible();
    expect(
      section.getByText(/另有 1 条可选查询端点/).closest('details'),
    ).not.toHaveAttribute('open');
    fireEvent.click(section.getByRole('button', { name: /quantity/ }));
    fireEvent.click(section.getByRole('button', { name: /amount/ }));
    expect(onFocusAttribute.mock.calls).toEqual([['quantity'], ['amount']]);
    fireEvent.click(
      section.getByRole('button', {
        name: /contractId.*agreement-1.*采购协议/,
      }),
    );
    expect(onSelectNode).toHaveBeenCalledExactlyOnceWith(agreement.entityRef);
    fireEvent.click(section.getByRole('button', { name: /契约详情/ }));
    expect(onOpenDelivery).toHaveBeenCalledOnce();
  });

  it('labels a breach rule as a transition to breached, not completed', () => {
    render(
      <EntityRoutesSection
        view={{
          ...flowChain,
          write: {
            ...flowChain.write,
            route: candidateRoute(reviewRoute('confirm', 'confirm')),
            transitions: [
              {
                ruleId: 'underpayment',
                requestLabel: '交付请求',
                expression: 'confirmation.paid < request.amount',
                nextState: 'breached',
              },
            ],
          },
        }}
        hypermediaFormat="hal"
      />,
    );
    expect(screen.getByText('判定《交付请求》违约：')).toBeVisible();
    expect(screen.getByText('open → breached')).toBeVisible();
    expect(
      screen.getByText('confirmation.paid < request.amount'),
    ).toBeVisible();
    expect(screen.queryByText('open → completed')).not.toBeInTheDocument();
  });

  it('switches the same stages to the actual request and response JSON', () => {
    render(
      <EntityRoutesSection view={flowChain} hypermediaFormat="hal-forms" />,
    );
    fireEvent.click(screen.getByRole('radio', { name: 'JSON' }));
    expect(screen.getByRole('radio', { name: 'JSON' })).toBeChecked();
    expect(
      screen.getByRole('region', { name: 'Response · 采购协议' }),
    ).toHaveTextContent('"_templates"');
    expect(
      screen.getByRole('region', { name: 'Request Body' }),
    ).toHaveTextContent('"quantity": 10');
    expect(
      screen.getByRole('region', { name: 'Response · 202' }),
    ).toHaveTextContent('"_links"');
    expect(
      screen.getByRole('region', { name: 'Response · 交付请求' }),
    ).toHaveTextContent('"status": "pending"');
    expect(screen.queryByText('⚙ 服务端加工')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: '结构' }));
    expect(screen.getByText('⚙ 服务端加工')).toBeVisible();
  });

  it('renders HAL links and explains missing primary samples', () => {
    render(
      <EntityRoutesSection
        view={{
          ...flowChain,
          write: {
            ...flowChain.write,
            requestExample: undefined,
            responseExample: undefined,
          },
        }}
        hypermediaFormat="hal"
      />,
    );
    expect(screen.getByText('HAL')).toBeVisible();
    expect(screen.getByText('↳ _links["ev:request"].href')).toBeVisible();
    fireEvent.click(screen.getByRole('radio', { name: 'JSON' }));
    expect(screen.getAllByText('暂无样例报文')).toHaveLength(2);
  });
});
