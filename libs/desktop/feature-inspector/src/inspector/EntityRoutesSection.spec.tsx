import {
  candidateRoute,
  forbiddenRoleDefense,
  reviewRoute,
  reviewNetworkEdge,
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
const internalNote = {
  name: 'internalNote',
  label: '内部备注',
  meaning: '记录本次交付的补充说明。',
};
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
          ...reviewNetworkEdge('status', 'refund', 'ev:refund', 'POST', {
            kind: 'breach_compensation',
            relationshipRef: 'rel.breach',
            breachedRequestRef: 'request',
            condition: '超过截止时间',
          }),
          href: '/refund',
        },
      ],
      sampleJson: { status: 'pending', _links: { self: { href: '/status' } } },
    },
  ],
  extraWrites: [],
  extraReads: [list],
} satisfies EntityApiView;

describe('EntityRoutesSection', () => {
  it('discloses route checks and their read-only evidence', () => {
    render(
      <EntityRoutesSection
        view={flowChain}
        hypermediaFormat="hal"
        negativeChecks={[
          {
            route: request,
            cases: [{ ...forbiddenRoleDefense, origin: 'derived' }],
          },
        ]}
      />,
    );
    const summary = screen.getByText('接口异常校验（业务反例 0 · 自动派生 1）');
    expect(summary.parentElement).not.toHaveAttribute('open');
    fireEvent.click(summary);
    expect(summary.parentElement).toHaveAttribute('open');
    expect(screen.getByText('403 · 权限拒绝')).toBeVisible();
    fireEvent.click(
      screen.getByText(forbiddenRoleDefense.title, {
        selector: 'summary span span',
      }),
    );
    expect(screen.getByLabelText('预期 ErrorResponse')).toHaveTextContent(
      'role.forbidden',
    );
  });

  it('renders nothing when the entity has no endpoints', () => {
    const { container } = render(
      <EntityRoutesSection
        negativeChecks={[]}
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
        negativeChecks={[]}
        view={{
          kind: 'static',
          primary: request,
          secondaryWrites: [],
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
    const onSelectNode = vi.fn();
    const onOpenDelivery = vi.fn();
    render(
      <EntityRoutesSection
        negativeChecks={[]}
        view={flowChain}
        hypermediaFormat="hal-forms"
        routesStale
        onSelectNode={onSelectNode}
        onOpenDelivery={onOpenDelivery}
      />,
    );
    const section = within(
      screen.getByRole('region', { name: '完成本业务所需接口' }),
    );
    const table = within(section.getByRole('table', { name: '接口调用链' }));
    expect(
      table.getAllByRole('columnheader').map((header) => header.textContent),
    ).toEqual(['归属', '字段 / 入口', '样例值 / 规则']);
    for (const name of [/前置读取/, /核心提交/, /结果回查/]) {
      expect(table.getByRole('heading', { name })).toBeVisible();
    }
    for (const label of [
      'API 待刷新',
      '上游输出',
      '写入入口',
      '路径定位',
      '提交',
      '派生',
      '202 异步受理',
      '读模型',
      'ev:refund',
    ]) {
      expect(section.getByText(label)).toBeVisible();
    }
    expect(table.getByRole('row', { name: /上游输出/ })).toHaveTextContent(
      'quote.unitPrice',
    );
    expect(table.getByRole('row', { name: /派生.*amount/ })).toHaveTextContent(
      'CEL: quote.unitPrice * request.quantity',
    );
    expect(table.getByRole('row', { name: /路径定位/ })).toHaveTextContent(
      '"agreement-1"',
    );
    expect(section.getByText(/target \+ 1 项必填声明/)).toBeVisible();
    expect(section.getByText(/202 响应头 Location/)).toBeVisible();
    expect(section.getByText(/超过截止时间/)).toBeVisible();
    const additionalReads = section.getByText(/另有 1 条可选查询端点/);
    const disclosure = additionalReads.closest('details');
    if (!disclosure)
      throw new Error('Expected an optional endpoint disclosure');
    expect(disclosure).not.toHaveAttribute('open');
    fireEvent.click(additionalReads);
    expect(within(disclosure).getByText('/list')).toBeVisible();
    expect(table.queryByRole('button', { name: /quantity|amount/ })).toBeNull();
    fireEvent.click(table.getByRole('button', { name: '采购协议 ↗' }));
    fireEvent.click(
      table.getByRole('button', {
        name: '{contractId} · 采购协议',
      }),
    );
    expect(onSelectNode.mock.calls).toEqual([
      [agreement.entityRef],
      [agreement.entityRef],
    ]);
    fireEvent.click(section.getByRole('button', { name: /契约详情/ }));
    expect(onOpenDelivery).toHaveBeenCalledOnce();
  });

  it('labels a breach rule as a transition to breached, not completed', () => {
    render(
      <EntityRoutesSection
        negativeChecks={[]}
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
    expect(screen.getByText('判定《交付请求》违约')).toBeVisible();
    expect(screen.getByText('open → breached')).toBeVisible();
    expect(
      screen.getByText('confirmation.paid < request.amount'),
    ).toBeVisible();
    expect(screen.queryByText('open → completed')).not.toBeInTheDocument();
  });

  it('switches the same stages to the actual request and response JSON', () => {
    render(
      <EntityRoutesSection
        negativeChecks={[]}
        view={flowChain}
        hypermediaFormat="hal-forms"
      />,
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
    expect(screen.getByRole('heading', { name: /核心提交/ })).toBeVisible();
    expect(screen.getByText(/202 响应头 Location/)).toBeVisible();
    expect(screen.queryByText('派生')).toBeNull();
    expect(screen.queryByText('路径定位')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: '表格' }));
    expect(screen.getByText('派生')).toBeVisible();
  });

  it('discloses all read model fields after the first-row preview', () => {
    const [read] = flowChain.postReads;
    if (!read) throw new Error('Expected a result endpoint');
    render(
      <EntityRoutesSection
        negativeChecks={[]}
        view={{
          ...flowChain,
          postReads: [
            {
              ...read,
              outputSummary: [
                ...read.outputSummary,
                chip('id', 1),
                chip('updatedAt', '2026-12-01'),
                chip('owner', 'buyer'),
              ],
            },
          ],
        }}
        hypermediaFormat="hal"
      />,
    );
    const toggle = screen.getByRole('button', { name: '展开全部 4 个字段' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getAllByText('读模型')).toHaveLength(1);
    expect(screen.getByText('ev:refund')).toBeVisible();
    fireEvent.click(toggle);
    expect(screen.getAllByText('读模型')).toHaveLength(4);
    fireEvent.click(screen.getByRole('button', { name: '收起读模型字段' }));
    expect(screen.getAllByText('读模型')).toHaveLength(1);
  });

  it('shows unprojected model fields and reveals a diagnostic selection from JSON', () => {
    const props = {
      view: flowChain,
      negativeChecks: [],
      hypermediaFormat: 'hal' as const,
      entityAttributes: [
        internalNote,
        { name: 'amount', label: '金额', meaning: '已投影字段' },
      ],
    };
    const { rerender } = render(<EntityRoutesSection {...props} />);
    const toggle = screen.getByRole('button', {
      name: '另有 1 个未投影模型字段',
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(internalNote.meaning)).toBeNull();
    fireEvent.click(toggle);
    expect(screen.getByText(internalNote.meaning)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '收起未投影模型字段' }));
    fireEvent.click(screen.getByRole('radio', { name: 'JSON' }));

    rerender(
      <EntityRoutesSection {...props} selectedAttribute={internalNote.name} />,
    );
    expect(screen.getByRole('radio', { name: '表格' })).toBeChecked();
    expect(
      screen.getByRole('button', { name: '收起未投影模型字段' }),
    ).toHaveAttribute('aria-expanded', 'true');
    const row = screen.getByRole('row', { name: /未投影.*internalNote/ });
    expect(row).toHaveAttribute('data-attribute-name', internalNote.name);
    expect(row).toHaveAttribute('aria-current', 'true');
    expect(row).toHaveClass('bg-accent');

    rerender(<EntityRoutesSection {...props} selectedAttribute="quantity" />);
    expect(screen.getByRole('row', { name: /提交.*quantity/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(screen.queryByText(internalNote.meaning)).toBeNull();
  });

  it('renders HAL links and explains missing primary samples', () => {
    render(
      <EntityRoutesSection
        negativeChecks={[]}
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
    expect(
      screen
        .getByRole('region', { name: '完成本业务所需接口' })
        .querySelector('header'),
    ).toHaveTextContent('HAL');
    expect(screen.getByText('↳ _links["ev:request"].href')).toBeVisible();
    fireEvent.click(screen.getByRole('radio', { name: 'JSON' }));
    expect(screen.getAllByText('暂无样例报文')).toHaveLength(2);
  });
});
