import { chooseOption } from '@evidence-poc/desktop-testing/select';
import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  flowReviewPreview,
  multiContractReviewPreview,
  reviewRoute,
} from '@evidence-poc/desktop-testing/liveDelivery';
import { FlowReviewWorkspace } from './FlowReviewWorkspace';

function show(
  initial: string | null = null,
  stale = false,
  analysis = flowReviewPreview(),
) {
  const focus = vi.fn();
  function Workspace() {
    const [id, setId] = useState(initial);
    const [step, setStep] = useState<string>();
    const [story, setStory] = useState<string | null>(null);
    return (
      <FlowReviewWorkspace
        analysis={analysis}
        activeStoryId={story}
        onSelectStory={setStory}
        selectedRouteId={id}
        selectedStepRef={step}
        onSelectRoute={(id, ref) => {
          setId(id);
          setStep(ref);
        }}
        stale={stale}
        onFocusEntity={focus}
      />
    );
  }
  render(<Workspace />);
  return {
    focus,
    spine: within(screen.getByRole('navigation', { name: '业务流骨架' })),
    inspector: () =>
      within(screen.getByRole('region', { name: '契约边界审核' })),
    evidence: within(
      screen.getByRole('complementary', { name: '场景示例与变更' }),
    ),
  };
}
afterEach(() => vi.unstubAllGlobals());

it('follows each story visit to its own wire example, including equal step IDs in nested forks', () => {
  const { spine, inspector, evidence } = show();
  const stories = within(screen.getByRole('group', { name: '审核业务流' }));
  fireEvent.click(stories.getByRole('button', { name: '逾期退款' }));
  const late = within(spine.getByRole('list', { name: '逾期退款的 API 步骤' }));
  fireEvent.click(late.getByRole('button', { name: /#4/ }));
  expect(evidence.getByRole('combobox')).toHaveTextContent('late#3');
  expect(evidence.getByLabelText('HAL 响应体')).toHaveTextContent('30');
  fireEvent.click(
    within(inspector().getByRole('group', { name: '所属业务流' })).getByRole(
      'button',
      { name: /退款窗口已关闭 · 负向拒绝/ },
    ),
  );
  expect(
    stories.getByRole('button', { name: '退款窗口已关闭' }),
  ).toHaveAttribute('aria-pressed', 'true');
  const denied = within(
    spine.getByRole('list', { name: '退款窗口已关闭的 API 步骤' }),
  );
  expect(
    denied.getAllByRole('button').map((b) => b.textContent?.match(/#\d+/)?.[0]),
  ).toEqual(['#1', '#2', '#3', '#4', '#5']);
  expect(
    denied.getByRole('button', { name: /#4.*负向拒绝 · 409/ }),
  ).toHaveAttribute('aria-current', 'step');
  expect(evidence.getByRole('combobox')).toHaveTextContent(
    /负向拒绝 · 409 · denied#1/,
  );
  expect(evidence.getByRole('combobox')).toHaveTextContent('denied#1');
  expect(
    JSON.parse(evidence.getByLabelText('拒绝响应体').textContent!),
  ).toEqual({ error: 'REFUND_CLOSED' });
  expect(JSON.parse(evidence.getByLabelText('请求体').textContent!)).toEqual({
    days: 0,
  });
  fireEvent.click(denied.getByRole('button', { name: /#3.*继承步/ }));
  expect(evidence.getByRole('combobox')).toHaveTextContent('late#1');
  fireEvent.click(spine.getByRole('radio', { name: '仅看异常分支' }));
  expect(denied.getAllByRole('button')).toHaveLength(1);
  expect(evidence.getByRole('combobox')).toHaveTextContent('denied#1');
  fireEvent.click(spine.getByRole('radio', { name: '仅看阻断项' }));
  fireEvent.click(denied.getByRole('button', { name: /#5.*未绑定路由/ }));
  expect(
    screen.getByText('requires exactly one modeled POST route'),
  ).toBeVisible();
  expect(screen.queryByRole('region', { name: '契约边界审核' })).toBeNull();
});

it('reviews separate contract sections in business order and follows HAL links between them', () => {
  const preview = multiContractReviewPreview();
  const { spine, inspector } = show(null, false, {
    ...preview,
    contractFlows: [
      ...preview.contractFlows,
      {
        contextId: 'context.lease',
        contractRef: null,
        label: '租赁合同',
        isEntry: false,
        dependsOnContextIds: [],
        preContractContextIds: [],
      },
    ],
    reviewRoutes: [
      ...preview.reviewRoutes,
      reviewRoute('draft-quote', 'propose', {
        contextRef: 'context.unassigned',
        contractRef: null,
        summary: '提交待归属报价',
      }),
    ],
  });
  expect(
    spine
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent),
  ).toEqual(['采购合同', '支付服务合同', '租赁合同', '未归属合同的路由']);
  const trade = within(spine.getByRole('region', { name: '采购合同' }));
  const bank = within(spine.getByRole('region', { name: '支付服务合同' }));
  expect(trade.getByText('核心合同')).toBeVisible();
  expect(bank.getByText('支撑合同')).toBeVisible();
  expect(
    trade
      .getAllByRole('heading', { level: 4 })
      .map((heading) => heading.textContent),
  ).toEqual(['签约前征询与提案', '契约签署', '正常履约']);
  expect(
    bank
      .getAllByRole('heading', { level: 4 })
      .map((heading) => heading.textContent),
  ).toEqual(['契约签署', '正常履约']);
  expect(
    within(spine.getByRole('region', { name: '租赁合同' })).getByText(
      '并列合同',
    ),
  ).toBeVisible();
  expect(
    within(spine.getByRole('region', { name: '未归属合同的路由' })).getByRole(
      'button',
      { name: /提交待归属报价/ },
    ),
  ).toBeVisible();
  fireEvent.click(trade.getByRole('button', { name: /确认发货/ }));
  fireEvent.click(inspector().getByRole('button', { name: 'POST 发起转账' }));
  expect(bank.getByRole('button', { name: /发起转账/ })).toHaveAttribute(
    'aria-current',
    'true',
  );
  fireEvent.click(spine.getByRole('radio', { name: '仅看阻断项' }));
  expect(trade.getByRole('button', { name: /发起退款/ })).toBeVisible();
  expect(
    spine
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent),
  ).toEqual(['采购合同']);
});

it('follows remedies through contract ownership, examples, field changes and HAL transitions', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  const { spine, inspector, evidence, focus } = show();
  fireEvent.click(spine.getByRole('button', { name: /发起退款/ }));
  expect(inspector().getByText('逾期未发货')).toBeVisible();
  for (const group of ['调用方提交', '服务端派生', '服务端打点'])
    expect(inspector().getByRole('table', { name: group })).toBeVisible();
  expect(inspector().getByText('rule.amount')).toBeVisible();
  expect(inspector().getByText('days * 10')).toBeVisible();
  expect(inspector().getByText('role.bank')).toBeVisible();
  expect(inspector().getByText('202')).toBeVisible();
  expect(inspector().getByText('GET /refund')).toBeVisible();
  fireEvent.click(inspector().getByRole('button', { name: '定位到画布实体' }));
  expect(focus).toHaveBeenCalledWith('refund');
  chooseOption(evidence.getByRole('combobox', { name: '命名示例' }), /late#3/);
  expect(
    JSON.parse(evidence.getByLabelText('HAL 响应体').textContent!),
  ).toMatchObject({ amount: 30, _links: { self: { href: '/refund' } } });
  fireEvent.click(evidence.getByRole('button', { name: '复制请求体' }));
  expect(writeText).toHaveBeenCalledWith(JSON.stringify({ days: 3 }, null, 2));
  expect(await evidence.findByRole('status')).toHaveTextContent('已复制');
  fireEvent.mouseDown(evidence.getByRole('tab', { name: '本次变更与诊断' }));
  expect(evidence.getByText('ERR')).toBeVisible();
  expect(evidence.getByText('移除输入字段 amount')).toBeVisible();
  expect(evidence.getByText(/修复建议.*补充退款凭证/)).toBeVisible();
  fireEvent.click(
    inspector().getByRole('button', { name: 'POST 登记退款结果' }),
  );
  expect(
    inspector().getByRole('heading', { name: '登记退款结果' }),
  ).toBeVisible();
  expect(spine.getByRole('button', { name: /登记退款结果/ })).toHaveAttribute(
    'aria-current',
    'true',
  );
});

it('filters nested branches, changed operations and blockers while retaining the originating request', () => {
  const { spine, inspector } = show();
  fireEvent.click(spine.getByRole('radio', { name: '仅看异常分支' }));
  expect(spine.getByText('发起发货')).toBeVisible();
  expect(spine.queryByRole('button', { name: /发起付款/ })).toBeNull();
  fireEvent.click(spine.getByRole('button', { name: /登记仲裁移交/ }));
  expect(inspector().getByText('仲裁')).toBeVisible();
  expect(inspector().getByText('退款仍未到账')).toBeVisible();
  for (const filter of ['仅看本次变更', '仅看阻断项']) {
    fireEvent.click(spine.getByRole('radio', { name: filter }));
    expect(spine.queryByRole('button', { name: /登记仲裁移交/ })).toBeNull();
    expect(
      inspector().getByRole('heading', { name: '发起退款' }),
    ).toBeVisible();
  }
  fireEvent.click(
    inspector().getByRole('button', { name: 'POST 登记退款结果' }),
  );
  expect(
    spine.getByRole('radio', { name: '全部', checked: true }),
  ).toBeVisible();
  expect(
    inspector().getByRole('heading', { name: '登记退款结果' }),
  ).toBeVisible();
});

it('opens collapsed queries from either column and distinguishes read outputs from caller inputs', () => {
  const { spine, inspector } = show('ship');
  expect(spine.queryByRole('button', { name: /查询发货/ })).toBeNull();
  expect(
    spine.getByText('独立台账与参考查询（1）').closest('details'),
  ).not.toHaveAttribute('open');
  fireEvent.click(inspector().getByText('附属查询端点（1 GET）'));
  fireEvent.click(inspector().getByRole('button', { name: /查询发货/ }));
  expect(
    inspector().getByRole('table', { name: '输出字段' }),
  ).toHaveTextContent('days');
  expect(spine.getByRole('checkbox', { name: '显示 GET 查询' })).toBeChecked();
  fireEvent.click(spine.getByRole('checkbox', { name: '显示 GET 查询' }));
  expect(spine.queryByRole('button', { name: /查询发货/ })).toBeNull();
  fireEvent.click(inspector().getByRole('button', { name: /发起退款/ }));
  expect(inspector().getByRole('heading', { name: '发起退款' })).toBeVisible();
  fireEvent.click(spine.getByRole('checkbox', { name: '显示 GET 查询' }));
  expect(spine.getByRole('button', { name: /查询发货/ })).toBeVisible();
  fireEvent.click(spine.getByRole('button', { name: /商品台账/ }));
  expect(inspector().getByText(/商品台账/)).toBeVisible();
});

it('keeps the standalone query list collapsed when a draft contains only reads', () => {
  const analysis = flowReviewPreview();
  const { spine } = show(null, false, {
    ...analysis,
    reviewRoutes: analysis.reviewRoutes.filter((r) => r.purpose === 'read'),
  });
  expect(
    spine.getByText('独立台账与参考查询（2）').closest('details'),
  ).not.toHaveAttribute('open');
});

it('disables copying examples and canvas navigation while viewing a stale snapshot', () => {
  const { inspector, evidence } = show('refund', true);
  expect(
    inspector().getByRole('button', { name: '定位到画布实体' }),
  ).toBeDisabled();
  expect(evidence.getByRole('button', { name: '复制请求体' })).toBeDisabled();
  expect(
    evidence.getByRole('button', { name: '复制HAL 响应体' }),
  ).toBeDisabled();
});
