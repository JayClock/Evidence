import { chooseOption } from '@evidence/desktop-testing/select';
import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  columnSubscriptionReviewPreview,
  flowReviewPreview,
  forbiddenRoleDefense,
  homeRenovationReviewPreview,
  multiContractReviewPreview,
  reviewRoute,
  reviewAcceptanceStep,
} from '@evidence/desktop-testing/liveDelivery';
import type { FlowFilter } from '../../model/filterFlowSpine';
import { FlowReviewWorkspace } from './FlowReviewWorkspace';

function show(
  initial: string | null = null,
  stale = false,
  analysis = flowReviewPreview(),
  canFocus = true,
) {
  const focus = vi.fn();
  function Workspace() {
    const [id, setId] = useState(initial);
    const [step, setStep] = useState<string>();
    const [story, setStory] = useState<string | null>(null);
    const [focusSelectedRoute, setFocusSelectedRoute] = useState(false);
    const [filter, setFilter] = useState<FlowFilter>('all');
    const [mode, setMode] = useState('routes');
    const [negative, setNegative] = useState<string>();
    const [reads, setReads] = useState<boolean>();
    return (
      <FlowReviewWorkspace
        analysis={analysis}
        filter={filter}
        onFilter={setFilter}
        mode={mode}
        onMode={setMode}
        selectedNegativeId={negative}
        onSelectNegative={setNegative}
        showReads={reads}
        onShowReads={setReads}
        activeStoryId={story}
        onSelectStory={setStory}
        selectedRouteId={id}
        selectedStepRef={step}
        onReturnToStories={() => setStory(null)}
        focusSelectedRoute={focusSelectedRoute}
        onSelectRoute={(id, ref, focus = false) => {
          setId(id);
          setStep(ref);
          setFocusSelectedRoute(focus);
        }}
        stale={stale}
        onFocusEntity={canFocus ? focus : undefined}
      />
    );
  }
  render(<Workspace />);
  return {
    focus,
    spine: within(screen.getByRole('navigation', { name: '接口骨架' })),
    inspector: () =>
      within(screen.getByRole('region', { name: '契约边界审核' })),
    evidence: within(
      screen.getByRole('complementary', { name: '场景示例与变更' }),
    ),
  };
}
afterEach(() => vi.unstubAllGlobals());

it('does not substitute another occurrence or a positive intent for an invalid explicit selection', () => {
  const analysis = flowReviewPreview();
  const onDebugStep = vi.fn();
  const step = reviewAcceptanceStep(analysis, 'late', 'late#1', 'refund', 202);
  const projected = {
    ...analysis,
    acceptanceFlows: [{ id: 'late', steps: [step] }],
  };
  const show = (stepRef: string, caseId?: string) => (
    <FlowReviewWorkspace
      analysis={projected}
      filter="all"
      onFilter={vi.fn()}
      mode="routes"
      onMode={vi.fn()}
      selectedNegativeId={caseId}
      onSelectNegative={vi.fn()}
      onShowReads={vi.fn()}
      activeStoryId="late"
      onSelectStory={vi.fn()}
      selectedRouteId="refund"
      selectedStepRef={stepRef}
      onReturnToStories={vi.fn()}
      onSelectRoute={vi.fn()}
      stale={false}
      onDebugStep={onDebugStep}
    />
  );
  const { rerender } = render(show('late#1', 'removed-case'));
  expect(screen.getByText('所选验收用例已失效，请重新选择。')).toBeVisible();
  expect(
    screen.queryByRole('complementary', { name: '场景示例与变更' }),
  ).toBeNull();
  const debug = () => screen.queryByRole('button', { name: /联调|复测反例/ });
  expect(debug()).toBeNull();
  rerender(show('late#deleted'));
  expect(debug()).toBeNull();
  rerender(show('late#1'));
  fireEvent.click(debug()!);
  expect(onDebugStep).toHaveBeenCalledExactlyOnceWith('late', {
    mode: 'positive',
    stepRef: 'late#1',
    sequence: 3,
    routeId: 'refund',
  });
});

it('disables ambiguous timeline references while keeping the other call to the same route', () => {
  const analysis = flowReviewPreview();
  const [purchase, late] = analysis.storyFlows;
  const repeated = late!.steps.find(({ ref }) => ref === 'late#3')!;
  show(null, false, {
    ...analysis,
    storyFlows: [
      purchase!,
      { ...late!, steps: [...late!.steps, { ...repeated, sequence: 5 }] },
    ],
  });
  fireEvent.click(screen.getByRole('button', { name: '逾期退款' }));
  const steps = within(
    screen.getByRole('list', { name: '逾期退款的 API 步骤' }),
  );
  expect(steps.getByRole('button', { name: /^#3/ })).toBeEnabled();
  for (const number of [4, 5]) {
    expect(
      steps.getByRole('button', {
        name: new RegExp(`^#${number}.*步骤引用存在多个匹配项`),
      }),
    ).toBeDisabled();
  }
});

it('hides entity navigation for a selected route without a focus callback', () => {
  const { inspector } = show('refund', false, flowReviewPreview(), false);
  expect(
    inspector().queryByRole('button', { name: '定位到画布实体' }),
  ).toBeNull();
});

it('shows only authored stories in the story bar and previews derived checks by route', () => {
  const analysis = flowReviewPreview();
  const { inspector, evidence } = show('refund', false, {
    ...analysis,
    preview: {
      ...analysis.preview,
      negativeDefenses: {
        refund: [
          forbiddenRoleDefense,
          ...(analysis.preview.negativeDefenses.refund ?? []),
        ],
      },
    },
  });
  const stories = within(screen.getByRole('group', { name: '审核业务流' }));
  expect(stories.queryByText(forbiddenRoleDefense.title)).toBeNull();
  const authored = inspector().getByRole('button', {
    name: /规则反例 退款时效已过 REFUND_CLOSED/,
  });
  fireEvent.click(authored);
  expect(evidence.getByText('rule.refund-window')).toBeVisible();
  expect(evidence.getByLabelText('预期 ProblemDetails')).toHaveTextContent(
    'REFUND_CLOSED',
  );

  const derived = screen.getByRole('tab', {
    name: '异常校验 · 自动派生 1 · 规则反例 1',
  });
  const focus = { name: '定位到画布实体' };
  expect(inspector().getByRole('button', focus)).toBeEnabled();
  fireEvent.mouseDown(derived, { button: 0 });
  expect(screen.queryByRole('button', focus)).toBeNull();
  expect(derived).toHaveAttribute('aria-selected', 'true');
  expect(
    screen.getByRole('navigation', { name: '含自动派生校验的接口' }),
  ).toHaveTextContent('POST /refund');
  expect(
    screen.getByRole('region', { name: '自动派生校验清单' }),
  ).toHaveTextContent('403 · 权限拒绝');
  const details = within(
    screen.getByRole('complementary', { name: '场景示例与变更' }),
  );
  expect(details.getByText('访客')).toBeVisible();
  expect(details.getByText('2 步')).toBeVisible();
  fireEvent.click(details.getByText('查看前置步骤'));
  expect(details.getByText('POST /agreement')).toBeVisible();
  expect(details.getByLabelText('请求体')).toHaveTextContent('"days": 3');
  expect(details.getByLabelText('预期 ProblemDetails')).toHaveTextContent(
    'role.forbidden',
  );
});

it('requires reselection when a chosen derived check is removed even with another case available', () => {
  const analysis = flowReviewPreview();
  const other = {
    ...forbiddenRoleDefense,
    id: 'another',
    title: '另一条校验',
    actingRoleLabel: '其他访客',
  };
  const view = (cases: (typeof forbiddenRoleDefense)[]) => (
    <FlowReviewWorkspace
      analysis={{
        ...analysis,
        preview: { ...analysis.preview, negativeDefenses: { ship: cases } },
      }}
      filter="all"
      onFilter={vi.fn()}
      mode="derived"
      onMode={vi.fn()}
      onSelectNegative={vi.fn()}
      onShowReads={vi.fn()}
      activeStoryId={null}
      onSelectStory={vi.fn()}
      selectedRouteId="ship"
      selectedStepRef={undefined}
      onReturnToStories={vi.fn()}
      onSelectRoute={vi.fn()}
      stale={false}
    />
  );
  const { rerender } = render(view([other, forbiddenRoleDefense]));
  const list = () =>
    within(screen.getByRole('region', { name: '自动派生校验清单' }));
  fireEvent.click(list().getByRole('button', { name: /无权角色尝试调用/ }));
  expect(screen.getByText('访客')).toBeVisible();
  rerender(view([other]));
  expect(screen.getByText('所选验收用例已失效，请重新选择。')).toBeVisible();
  expect(screen.queryByLabelText('预期 ProblemDetails')).toBeNull();
  fireEvent.click(list().getByRole('button', { name: /另一条校验/ }));
  expect(screen.getByText('其他访客')).toBeVisible();
});

it('reviews repeated journey calls by act and updates evidence without changing the route', () => {
  const analysis = flowReviewPreview();
  const [purchase, refund] = analysis.storyFlows;
  const [sign, ship] = purchase!.steps;
  const aliasSteps = (alias: string, offset: number) =>
    purchase!.steps.map((step) => ({
      ...step,
      ref: `${alias}#${step.stepId}`,
      prerequisiteAlias: alias,
      sequence: offset + step.sequence,
      origin: 'prerequisite' as const,
    }));
  const journey = {
    ...purchase!,
    journey: true as const,
    storyId: 'checkout',
    title: '采购与退款旅程',
    steps: [
      ...aliasSteps('sub1', 0),
      { ...refund!.steps.at(-1)!, sequence: 3 },
      ...aliasSteps('sub2', 3),
    ],
  };
  const { spine, inspector, evidence } = show(null, false, {
    ...analysis,
    storyFlows: [...analysis.storyFlows, journey],
    reviewRoutes: analysis.reviewRoutes.map((route) =>
      route.id === ship!.routeId
        ? {
            ...route,
            examples: ['sub1', 'sub2'].map((alias) => ({
              flowId: journey.storyId,
              occurrenceId: `${alias}#${ship!.stepId}`,
              storyId: purchase!.storyId,
              stepId: ship!.stepId,
              storyKind: purchase!.kind,
              expectedStatus: ship!.expectedStatus,
              value: {},
              responseBody: {},
              label: `${journey.storyId}/${alias}#${ship!.stepId}`,
              description: `${alias} 的发货示例`,
            })),
          }
        : route,
    ),
  });
  const switcher = within(screen.getByRole('group', { name: '审核业务流' }));
  expect(
    spine.getByRole('heading', { name: '自动推导流程 · API 骨架' }),
  ).toBeVisible();
  expect(spine.queryByRole('heading', { name: /^第 \d+ 幕/ })).toBeNull();
  expect(
    switcher
      .getAllByRole('group')
      .map((group) => group.getAttribute('aria-label')),
  ).toEqual(['端到端旅程', '业务故事']);
  fireEvent.click(
    within(switcher.getByRole('group', { name: '端到端旅程' })).getByRole(
      'button',
      { name: /旅程.*采购与退款旅程/ },
    ),
  );
  const steps = within(
    spine.getByRole('list', { name: '采购与退款旅程的 API 步骤' }),
  );
  expect(
    steps.getAllByRole('heading').map((heading) => heading.textContent),
  ).toEqual([
    expect.stringMatching(/第 1 幕.*采购履约 · sub1/),
    expect.stringMatching(/第 2 幕.*逾期退款/),
    expect.stringMatching(/第 3 幕.*采购履约 · sub2/),
  ]);
  expect(steps.getAllByRole('button')).toHaveLength(5);
  expect(steps.getByRole('button', { name: /^#1/ })).toHaveTextContent(
    sign!.workObjectLabel,
  );
  const [first, second] = steps.getAllByRole('button', { name: /POST \/ship/ });
  fireEvent.click(first!);
  expect(first).toHaveAttribute('aria-current', 'step');
  expect(evidence.getByRole('region', { name: '业务依据' })).toHaveTextContent(
    /第 2 步.*sub1/,
  );
  expect(evidence.getByText('sub1 的发货示例')).toBeVisible();
  fireEvent.click(second!);
  expect(first).not.toHaveAttribute('aria-current');
  expect(second).toHaveAttribute('aria-current', 'step');
  expect(inspector().getByRole('heading', { name: '发起发货' })).toBeVisible();
  expect(evidence.getByRole('region', { name: '业务依据' })).toHaveTextContent(
    /第 5 步.*sub2/,
  );
  expect(evidence.getByText('sub2 的发货示例')).toBeVisible();
});

it('nests three domain levels, exposes read-only roots and shows their aggregate breadcrumbs', () => {
  const { spine, inspector } = show(
    null,
    false,
    columnSubscriptionReviewPreview(),
  );
  const domain = within(spine.getByRole('region', { name: '领域资源' }));
  expect(domain.queryByRole('heading', { name: '专栏出版' })).toBeNull();
  const publisher = domain
    .getByRole('button', { name: /^发布者.*独立根/ })
    .closest('li')!;
  const column = within(publisher)
    .getByRole('button', { name: /^专栏.*只读支撑契约/ })
    .closest('li')!;
  const chapter = within(column).getByRole('button', { name: /^章节/ });
  const topic = domain.getByRole('button', { name: /^专题/ });
  expect(topic).toBeVisible();
  expect(publisher).not.toContainElement(topic);
  expect(topic).toHaveTextContent('关联 · 发布者');
  expect(
    screen.getByRole('checkbox', { name: '显示 GET 查询' }),
  ).not.toBeChecked();
  expect(
    within(column).getByRole('button', { name: /GET.*\/columns$/ }),
  ).toBeVisible();
  fireEvent.click(chapter);
  expect(inspector().getByText('领域资源只读契约')).toBeVisible();
  expect(
    inspector().getByRole('navigation', { name: '聚合路径' }),
  ).toHaveTextContent('发布者 / 专栏 / 章节');
  fireEvent.click(topic);
  expect(topic).toHaveAttribute('aria-current', 'true');
  expect(
    screen.getByRole('checkbox', { name: '显示 GET 查询' }),
  ).not.toBeChecked();
});

it('isolates interface filters and jumps from the anchored RFP to the canonical domain GET', () => {
  const { spine, inspector } = show(null, false, homeRenovationReviewPreview());
  expect(screen.getByRole('button', { name: '返回故事与接口' })).toBeVisible();
  fireEvent.click(screen.getByRole('radio', { name: '领域资源' }));
  expect(spine.getByRole('region', { name: '领域资源' })).toBeVisible();
  expect(spine.queryByRole('region', { name: '业务履约' })).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: '契约与履约' }));
  expect(spine.queryByRole('region', { name: '领域资源' })).toBeNull();
  const channel = spine.getByRole('button', { name: /发起设计需求/ });
  expect(channel).toHaveTextContent('锚定 · 房屋');
  fireEvent.click(channel);
  expect(inspector().getByText('签约前征询与提案')).toBeVisible();
  expect(inspector().getByText('锚定对象：房屋')).toBeVisible();
  fireEvent.click(
    inspector().getByRole('button', { name: '查看领域对象详情' }),
  );
  expect(
    screen.getByRole('radio', { name: '全部', checked: true }),
  ).toBeVisible();
  expect(
    spine.getByRole('button', { name: /GET \/houses\/\{houseId\}/ }),
  ).toHaveAttribute('aria-current', 'true');
  expect(inspector().getByText('领域资源只读契约')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '定制装修' }));
  expect(screen.queryByRole('radio', { name: '契约与履约' })).toBeNull();
  const story = within(
    spine.getByRole('list', { name: '定制装修的 API 步骤' }),
  );
  expect(
    story.getAllByRole('button').map((button) => button.textContent),
  ).toEqual([
    expect.stringContaining('#1发起设计需求'),
    expect.stringContaining('#2提交方案'),
    expect.stringContaining('#3签订装修合同'),
    expect.stringContaining('#4发起装修交付'),
  ]);
});

it('shows a standalone Proposal anchor and jumps to its domain detail', () => {
  const { spine, inspector } = show(null, false, homeRenovationReviewPreview());
  const proposal = spine.getByRole('button', { name: /提交房屋装修报价/ });
  expect(proposal).toHaveTextContent('锚定 · 房屋');
  fireEvent.click(proposal);
  expect(inspector().getByText('锚定对象：房屋')).toBeVisible();

  fireEvent.click(
    inspector().getByRole('button', { name: '查看领域对象详情' }),
  );
  expect(inspector().getByText('GET /houses/{houseId}')).toBeVisible();
  expect(
    spine.getByRole('button', { name: /GET \/houses\/\{houseId\}/ }),
  ).toHaveAttribute('aria-current', 'true');
});

it('follows each successful visit to its own wire example and lists the counterexample on the route', () => {
  const { spine, inspector, evidence } = show();
  const stories = within(screen.getByRole('group', { name: '审核业务流' }));
  fireEvent.click(stories.getByRole('button', { name: '逾期退款' }));
  const late = within(spine.getByRole('list', { name: '逾期退款的 API 步骤' }));
  fireEvent.click(late.getByRole('button', { name: /#4/ }));
  expect(evidence.getByRole('combobox')).toHaveTextContent('late#3');
  expect(evidence.getByLabelText('HAL 响应体')).toHaveTextContent('30');
  expect(stories.queryByRole('button', { name: '退款时效已过' })).toBeNull();
  expect(
    inspector().getByRole('button', { name: /规则反例 退款时效已过/ }),
  ).toBeVisible();
});

it('reviews contracts in one business timeline and follows HAL links across contracts', () => {
  const preview = multiContractReviewPreview();
  const { spine, inspector } = show(null, false, {
    ...preview,
    reviewRoutes: [
      ...preview.reviewRoutes,
      reviewRoute('draft-quote', 'propose', {
        contextRef: '31d092fb-2fab-56e0-afe3-1db56080ce2d',
        contractRef: null,
        summary: '提交待归属报价',
      }),
    ],
  });
  const business = within(spine.getByRole('region', { name: '业务履约' }));
  expect(
    business
      .getAllByRole('heading', { level: 4 })
      .map((heading) => heading.textContent),
  ).toEqual(['签约前', '契约签署', '正常履约']);
  expect(business.queryByRole('heading', { name: '采购合同' })).toBeNull();
  expect(
    within(business.getByRole('region', { name: '签约前' })).getByRole(
      'button',
      { name: /提交待归属报价/ },
    ),
  ).toBeVisible();
  fireEvent.click(business.getByRole('button', { name: /确认发货/ }));
  fireEvent.click(inspector().getByRole('button', { name: 'POST 发起转账' }));
  const transfer = business.getByRole('button', { name: /发起转账/ });
  expect(transfer).toHaveAttribute('aria-current', 'true');
  expect(transfer).toHaveTextContent('支付服务合同');
  fireEvent.click(screen.getByRole('radio', { name: '阻断项' }));
  expect(business.getByRole('button', { name: /发起退款/ })).toBeVisible();
  expect(
    business
      .getAllByRole('heading', { level: 4 })
      .map((heading) => heading.textContent),
  ).toEqual(['正常履约']);
});

it('separates the confirmation and breach slots and jumps to the first shared terminal', () => {
  const preview = multiContractReviewPreview();
  const terminal = preview.reviewRoutes.find(({ id }) => id === 'dispute')!;
  const refund = preview.reviewRoutes.find(({ id }) => id === 'refund')!;
  const bank = preview.contractFlows[1]!;
  const alternate = reviewRoute('alternate', 'compensate', {
    contextRef: bank.contextId,
    contractRef: bank.contractRef,
    breachBranch: {
      kind: 'breach_compensation',
      breachedRequestRef: 'refund',
      relationshipRef: 'rule.alternate',
    },
  });
  const { spine, inspector } = show(null, false, {
    ...preview,
    reviewRoutes: [
      ...preview.reviewRoutes.filter(({ id }) => id !== refund.id),
      { ...refund, contextRef: bank.contextId },
      alternate,
      {
        ...terminal,
        id: 'dispute-from-transfer',
        path: '/transfer/handoffs/dispute',
        breachBranch: {
          ...terminal.breachBranch!,
          breachedRequestRef: 'bank-transfer',
          relationshipRef: 'rule.transfer',
        },
      },
    ],
  });
  const ship = within(
    spine.getByRole('button', { name: /发起发货/ }).closest('li')!,
  );
  const confirmation = within(
    ship.getByRole('region', { name: '正常闭环确认' }),
  );
  expect(confirmation.getByRole('button', { name: /确认发货/ })).toBeVisible();
  expect(confirmation.queryByRole('button', { name: /退款/ })).toBeNull();
  const chain = within(ship.getByRole('region', { name: '异常处置链' }));
  expect(chain.getByText('跨合同 · 支付服务合同')).toBeVisible();
  expect(chain.getByText('规则 rule.alternate →')).toBeVisible();
  expect(
    within(chain.getByRole('region', { name: '本级止损闭环' })).getByRole(
      'button',
      { name: /登记退款结果/ },
    ),
  ).toBeVisible();
  const card = chain.getByRole('button', { name: /争议升级 · 终局/ });
  expect(spine.getAllByRole('button', { name: /争议升级 · 终局/ })).toEqual([
    card,
  ]);
  fireEvent.click(spine.getByRole('button', { name: /审阅此入口/ }));
  expect(
    inspector().getByText('POST /transfer/handoffs/dispute'),
  ).toBeVisible();
  const jump = spine.getByRole('button', { name: /转入共享终局.*一键定位/ });
  fireEvent.click(jump);
  expect(card).toHaveAttribute('aria-current', 'true');
  expect(card).toHaveFocus();
  jump.focus();
  fireEvent.click(jump);
  expect(card).toHaveFocus();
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
  expect(inspector().getByText('ship')).toBeVisible();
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

it('filters flat branches, changed operations and blockers while retaining the originating request', () => {
  const { spine, inspector } = show();
  fireEvent.click(screen.getByRole('radio', { name: '异常分支' }));
  expect(spine.getByText('发起发货')).toBeVisible();
  expect(spine.queryByRole('button', { name: /发起付款/ })).toBeNull();
  fireEvent.click(spine.getByRole('button', { name: /登记仲裁移交/ }));
  expect(inspector().getByText('仲裁')).toBeVisible();
  expect(inspector().getByText('退款仍未到账')).toBeVisible();
  for (const filter of ['本次变更', '阻断项']) {
    fireEvent.click(screen.getByRole('radio', { name: filter }));
    expect(spine.queryByRole('button', { name: /登记仲裁移交/ })).toBeNull();
    expect(
      inspector().getByRole('heading', { name: '发起退款' }),
    ).toBeVisible();
  }
  fireEvent.click(
    inspector().getByRole('button', { name: 'POST 登记退款结果' }),
  );
  expect(
    screen.getByRole('radio', { name: '全部', checked: true }),
  ).toBeVisible();
  expect(
    inspector().getByRole('heading', { name: '登记退款结果' }),
  ).toBeVisible();
});

it('opens collapsed queries from either column and distinguishes read outputs from caller inputs', () => {
  const { spine, inspector } = show('ship');
  expect(spine.queryByRole('button', { name: /查询发货/ })).toBeNull();
  expect(
    spine.getByText('独立凭证查询（1）').closest('details'),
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
    spine.getByText('独立凭证查询（1）').closest('details'),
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
