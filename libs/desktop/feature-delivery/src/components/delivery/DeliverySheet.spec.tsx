import { editorClientForTest } from '@evidence/desktop-testing/desktopApi';
import { synthesizeReadStories } from '@evidence/api/delivery';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import { createModelSession } from '@evidence/model-session';
import {
  createProcurementModel,
  createPaymentStory,
} from '@evidence/model-core/testing';
import { chooseOption } from '@evidence/desktop-testing/select';
import { StrictMode, useState } from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, assert, describe, expect, it, vi } from 'vitest';
import type {
  AcceptanceSyncStatus,
  DeliverySyncStatus,
  LiveDeliveryPreview,
} from '@evidence/desktop-contracts/delivery';
import type { DeliveryHubController } from '../../state/useDeliveryHub';
import {
  flowReviewPreview,
  homeRenovationReviewPreview,
  liveDeliveryPreview,
  reviewNetwork,
  reviewRoute,
  candidateRoute,
  forbiddenRoleDefense,
  reviewAcceptanceStep,
  reviewNegativeAcceptanceFlow,
} from '@evidence/desktop-testing/liveDelivery';
import {
  DeliverySheet,
  type DeliverySheetProps,
  type DeliveryConceptState,
} from './DeliverySheet';

const DeliveryHarness = (
  props: Omit<
    DeliverySheetProps,
    'open' | 'onOpenChange' | 'tab' | 'onTabChange'
  >,
) => {
  const [tab, setTab] = useState<DeliverySheetProps['tab']>('openapi');
  return (
    <DeliverySheet
      {...props}
      open
      onOpenChange={() => undefined}
      tab={tab}
      onTabChange={setTab}
    />
  );
};

const openDiff = () =>
  fireEvent.mouseDown(screen.getByRole('tab', { name: '会话变更' }), {
    button: 0,
  });
const openStatus = () =>
  fireEvent.click(screen.getByRole('button', { name: /^交付状态，/ }));
const switchContractMode = (name: string) =>
  fireEvent.click(screen.getByRole('radio', { name }));

const base = liveDeliveryPreview();
const contextRef = '5dd237a9-522f-5abd-aa26-5faf5610fba9';
const sign = reviewRoute('agreement', 'sign', {
  summary: '签署采购协议',
  contextRef,
});
const ship = reviewRoute('ship', 'request', {
  summary: '发起发货',
  contextRef,
});
const analysis = {
  ...base,
  contractFlows: flowReviewPreview().contractFlows,
  preview: {
    ...base.preview,
    contexts: [
      {
        id: contextRef,
        name: '采购服务',
        kind: 'fulfillment',
        notes: '采购履约边界',
        supplies: [],
        consumes: [],
        routePrefixes: ['/agreement', '/ship'],
        routes: [sign.id, ship.id],
        routeCount: 2,
      },
    ],
    links: [
      {
        id: 'link',
        from: '采购服务',
        to: '结算服务',
        kind: 'capability',
        mode: 'async',
        label: '接收结算结果',
        viaRef: 'receipt',
      },
    ],
    limitations: ['尚无确认。'],
  },
  reviewRoutes: [sign, ship],
  candidateRoutes: [candidateRoute(sign), candidateRoute(ship, false, true)],
} satisfies LiveDeliveryPreview;
const controller = (
  overrides: Partial<DeliveryHubController> = {},
): DeliveryHubController => ({
  loading: false,
  stale: false,
  error: null,
  analysis,

  ...overrides,
});

it('opens the selected published operation while preserving the workbench on failure', async () => {
  const openDocumentation = vi.fn(async () => {
    throw Error('已发布版本没有所选操作。');
  });
  const hub = controller({
    analysis: {
      ...analysis,
      openapi: {
        ...analysis.openapi,
        paths: {
          [ship.path]: {
            post: { operationId: ship.operationId, responses: {} },
          },
        },
      },
    },
  });
  const props = {
    hub,
    initialRouteId: ship.id,
    pendingPersistence: true,
    externalChange: false,
    openDocumentation,
  };
  const { rerender } = render(<DeliveryHarness {...props} />);
  const button = screen.getByRole('button', { name: '打开已发布 API 文档' });
  fireEvent.click(button);
  expect(openDocumentation).toHaveBeenCalledExactlyOnceWith({
    operationId: ship.operationId,
    method: 'POST',
    path: ship.path,
  });
  expect(await screen.findByText('已发布版本没有所选操作。')).toBeVisible();
  expect(screen.getByText('模型尚未写入磁盘 · 内存预览')).toBeVisible();
  expect(screen.getByText('发起发货', { selector: 'h2' })).toBeVisible();
  rerender(<DeliveryHarness {...props} hub={{ ...hub, stale: true }} />);
  expect(
    screen.queryByRole('button', { name: '打开已发布 API 文档' }),
  ).toBeNull();
});

it('browses exception evidence in OpenAPI and copies the ready contract command', async () => {
  const writeText = vi.fn(async () => undefined);
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
  const command =
    'uvx schemathesis run .evidence/delivery/release/openapi.json --url http://localhost:3000';
  show(
    controller({
      analysis: {
        ...analysis,
        preview: {
          ...analysis.preview,
          negativeDefenses: { ship: [forbiddenRoleDefense] },
          fuzzReadiness: {
            ready: true,
            errorSchemaDeclared: true,
            badRequestDeclared: true,
            recommendedCommand: command,
          },
        },
      },
    }),
  );
  openStatus();
  const status = within(
    screen.getByRole('group', { name: '接口异常校验状态' }),
  );
  expect(status.getByText('自动派生校验 · 1')).toBeVisible();
  expect(status.getByText('模糊测试就绪')).toBeVisible();
  fireEvent.click(status.getByRole('button', { name: '复制模糊测试命令' }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(command));
  fireEvent.keyDown(screen.getByRole('dialog', { name: '交付状态' }), {
    key: 'Escape',
  });
  switchContractMode('异常校验');
  const browser = within(screen.getByRole('region', { name: '故事与接口' }));
  expect(
    browser.getByRole('button', {
      name: new RegExp(forbiddenRoleDefense.title),
      pressed: true,
    }),
  ).toBeVisible();
  expect(browser.getByText(/缺少|仅供查看/)).toBeVisible();
  expect(
    screen.getByRole('tab', { name: 'OpenAPI 3.1 契约', selected: true }),
  ).toBeVisible();
});
const show = (
  hub = controller(),
  dirty = false,
  externalChange = false,
  sync: DeliverySyncStatus | null = null,
  initialStoryId?: string,
  acceptance?: AcceptanceSyncStatus,
) => {
  const onJumpToFrontier = vi.fn();
  const onFocusEntity = vi.fn();
  const view = render(
    <DeliveryHarness
      hub={hub}
      initialStoryId={initialStoryId}
      sync={sync}
      acceptance={acceptance}
      onFocusEntity={onFocusEntity}
      pendingPersistence={dirty}
      externalChange={externalChange}
      onJumpToFrontier={onJumpToFrontier}
    />,
  );
  return { ...view, onJumpToFrontier, onFocusEntity };
};

afterEach(() => vi.unstubAllGlobals());

describe('DeliverySheet', () => {
  it('ignores delayed close autofocus from a superseded content node', () => {
    vi.useFakeTimers();
    try {
      const onCloseAutoFocus = vi.fn();
      const sheet = (open: boolean) => (
        <DeliverySheet
          open={open}
          onOpenChange={vi.fn()}
          onCloseAutoFocus={onCloseAutoFocus}
          tab="openapi"
          onTabChange={vi.fn()}
          hub={controller()}
          pendingPersistence={false}
          externalChange={false}
        />
      );
      const { rerender } = render(sheet(true));
      const first = screen.getByRole('dialog');
      rerender(sheet(false));
      rerender(sheet(true));
      const next = screen.getByRole('dialog');
      expect(next).not.toBe(first);
      act(() => vi.runOnlyPendingTimers());
      expect(onCloseAutoFocus).not.toHaveBeenCalled();
      expect(next).toContainElement(document.activeElement as HTMLElement);
      rerender(sheet(false));
      act(() => vi.runOnlyPendingTimers());
      expect(onCloseAutoFocus).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it('distinguishes published development scenarios and gaps from service acceptance', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    show(controller(), false, false, {
      kind: 'synced',
      directory: 'release',
      issues: [],
      development: {
        types: ['typescript'],
        mock: ['http', 'msw'],
        flows: ['direct-order', 'order-from-quotation'],
        unsupported: [
          {
            flowId: 'external-payment',
            occurrenceId: 'external-payment#callback',
            reason: '缺少外部服务响应',
          },
        ],
        stale: false,
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /开发产物/ }));
    const products = within(screen.getByRole('dialog', { name: '开发产物' }));
    expect(products.getByText('types/api.d.ts')).toBeVisible();
    expect(products.getByText('mock/msw/handlers.ts')).toBeVisible();
    expect(products.getByText('mock/scenarios.json')).toBeVisible();
    expect(products.getByText(/可回放流程 · 2/)).toBeVisible();
    expect(products.getByText(/无法回放的步骤 · 1/)).toBeVisible();
    expect(products.getByText(/external-payment#callback/)).toBeVisible();
    expect(products.getByText('缺少外部服务响应')).toBeVisible();
    expect(products.getByText(/不计入服务验收/)).toBeVisible();
    const selected = within(
      products.getByRole('group', { name: 'order-from-quotation' }),
    );
    fireEvent.click(selected.getByRole('button', { name: '复制启动命令' }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        'evidence mock --workspace . --flow order-from-quotation --port 4010',
      ),
    );
    expect(products.queryByText(/--flow external-payment/)).toBeNull();
  });

  it.each([
    { error: '清单无法读取' },
    {
      types: [],
      mock: ['http'],
      flows: ['direct-order'],
      unsupported: [],
      stale: true,
    },
  ])(
    'withholds replay commands for unavailable publications %j',
    (development) => {
      show(controller(), false, false, {
        kind: 'synced',
        directory: 'release',
        issues: [],
        development,
      });
      fireEvent.click(screen.getByRole('button', { name: /开发产物/ }));
      const products = within(screen.getByRole('dialog', { name: '开发产物' }));
      expect(products.getByText('evidence export --workspace .')).toBeVisible();
      expect(products.queryByText(/evidence mock/)).toBeNull();
      expect(products.queryByRole('button', { name: /启动命令/ })).toBeNull();
    },
  );

  it('lists MSW-only flows without advertising the HTTP service', () => {
    show(controller(), false, false, {
      kind: 'synced',
      directory: 'release',
      issues: [],
      development: {
        types: [],
        mock: ['msw'],
        flows: ['direct-order'],
        unsupported: [],
        stale: false,
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /开发产物/ }));
    const products = within(screen.getByRole('dialog', { name: '开发产物' }));
    expect(products.getByText('mock/msw/handlers.ts')).toBeVisible();
    expect(products.getByText('direct-order')).toBeVisible();
    expect(products.queryByText(/evidence mock|HTTP Mock|api.d.ts/)).toBeNull();
  });

  it('shows types without advertising unselected mock targets', () => {
    show(controller(), false, false, {
      kind: 'synced',
      directory: 'release',
      issues: [],
      development: {
        types: ['typescript'],
        mock: [],
        flows: [],
        unsupported: [],
        stale: false,
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /开发产物/ }));
    const products = within(screen.getByRole('dialog', { name: '开发产物' }));
    expect(products.getByText('types/api.d.ts')).toBeVisible();
    expect(products.queryByText(/mock\/|可回放流程/)).toBeNull();
  });

  it('jumps from a connectivity finding to the engineering canvas', () => {
    const network = reviewNetwork([sign, ship]);
    const { onFocusEntity } = show(
      controller({
        analysis: {
          ...analysis,
          preview: {
            ...analysis.preview,
            network: {
              ...network,
              nodes: network.nodes.map((node) => ({
                ...node,
                reachable: node.id !== ship.id,
              })),
            },
          },
        },
      }),
    );
    openStatus();
    expect(screen.getByText('可达 1/2')).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: '不可达 1，在主画布定位' }),
    );
    expect(onFocusEntity).toHaveBeenCalledWith(ship.entityRef, 'engineering');
  });

  it('opens a domain route from the OpenAPI tab', () => {
    show(
      controller({ analysis: homeRenovationReviewPreview() }),
      false,
      false,
      null,
      'custom-design',
    );
    expect(screen.getByRole('region', { name: '故事与接口' })).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: 'GET /houses/{houseId}' }),
    );
    expect(screen.getByRole('heading', { name: '读取房屋详情' })).toBeVisible();
  });

  it('keeps OpenAPI, session changes and acceptance available in place', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const current = {
      ...analysis,
      diff: {
        ...analysis.diff!,
        hasBreakingChanges: true,
        changes: [
          {
            id: 'api-path-removed-without-deprecation',
            operation: 'POST',
            path: '/old-registration',
            text: '旧建档入口已删除',
            level: 3,
          },
          {
            id: 'endpoint-added',
            operation: 'get',
            path: '/new',
            text: '新增查询',
            level: 1,
          },
          {
            id: 'request-property-became-required',
            operation: 'post',
            path: '/ship',
            text: '交付日期调整为必填',
            level: 3,
          },
        ],
      },
      apiSummary: { ...analysis.apiSummary, breakingChangeCount: 2 },
      issues: [
        {
          issueId: 'unowned',
          code: 'API_BASELINE_INVALID',
          source: 'audit_api',
          severity: 'warn',
          message: '缺少关联对象',
        },
      ],
    } satisfies LiveDeliveryPreview;
    const { onFocusEntity } = show(
      controller({ analysis: current }),
      false,
      false,
      null,
      undefined,
      { kind: 'synced', flows: 2 },
    );
    const hub = screen.getByRole('dialog', { name: '交付中心' });
    const views = within(
      within(hub).getByRole('tablist', { name: '交付视图' }),
    );
    expect(views.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'OpenAPI 3.1 契约',
      '会话变更',
      'Bruno 黑盒验收',
    ]);
    expect(
      views.getByRole('tab', { name: 'OpenAPI 3.1 契约', selected: true }),
    ).toBeVisible();
    expect(
      screen.queryByRole('tab', { name: '原始产物与变更日志' }),
    ).toBeNull();
    openStatus();
    const acceptance = screen.getByText('验收准备 · 2 个流程已同步');
    expect(acceptance).toBeVisible();
    fireEvent.click(acceptance);
    expect(
      screen.getByText('已为 2 个业务流程生成本地验收用例。'),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '复制 OpenAPI' }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        JSON.stringify(current.openapi, null, 2),
      ),
    );
    expect(await screen.findByText('已复制 OpenAPI')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '查看 JSON' }));
    const json = screen.getByRole('dialog', { name: '完整 OpenAPI JSON' });
    expect(json.querySelector('code')?.textContent).toBe(
      JSON.stringify(current.openapi, null, 2),
    );
    fireEvent.keyDown(json, { key: 'Escape' });
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: '完整 OpenAPI JSON' }),
      ).toBeNull(),
    );
    openDiff();
    const changes = within(
      screen.getByRole('region', { name: 'API 增量变更' }),
    );
    expect(changes.getByText('已删除 1')).toBeVisible();
    expect(changes.getByText('POST /old-registration')).toBeVisible();
    expect(changes.getByText('新增 1')).toBeVisible();
    expect(changes.getByText('变更 1')).toBeVisible();
    expect(changes.getByText('无归属诊断 · 1 项')).toBeVisible();
    expect(changes.getByText(/缺少关联对象/)).toBeVisible();
    fireEvent.click(
      changes.getByRole('button', { name: '复制 Markdown 变更日志' }),
    );
    await waitFor(() =>
      expect(writeText).toHaveBeenLastCalledWith(current.changeLog),
    );
    fireEvent.click(screen.getByRole('button', { name: '定位模型：ship' }));
    expect(onFocusEntity).toHaveBeenCalledWith('ship');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '会话增量变更' })).toBeNull(),
    );
  });

  it('filters OpenAPI routes by context without changing tabs', () => {
    const other = {
      ...ship,
      id: 'billing',
      path: '/billing',
      contextRef: 'billing',
    };
    show(
      controller({
        analysis: {
          ...analysis,
          reviewRoutes: [...analysis.reviewRoutes, other],
          preview: {
            ...analysis.preview,
            contexts: [
              ...analysis.preview.contexts,
              {
                ...analysis.preview.contexts[0]!,
                id: 'billing',
                name: '结算服务',
              },
            ],
          },
        },
      }),
    );
    chooseOption(
      screen.getByRole('combobox', { name: '上下文边界' }),
      '结算服务',
    );
    expect(
      screen.getByRole('tab', { name: 'OpenAPI 3.1 契约', selected: true }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'POST /billing' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'POST /ship' })).toBeNull();
    openDiff();
    expect(screen.getByText('无契约兼容性变更')).toBeVisible();
  });

  it('shows the newly chosen flow when a prior flow search does not match it', () => {
    show(controller({ analysis: flowReviewPreview() }));
    switchContractMode('按故事');
    const filter = screen.getByRole('combobox', { name: '筛选故事' });
    chooseOption(filter, '采购履约');
    const query = screen.getByRole('searchbox', { name: '搜索契约' });
    fireEvent.change(query, { target: { value: '采购履约' } });
    const list = within(screen.getByLabelText('契约列表'));
    expect(list.queryByRole('button', { name: /late#1/ })).toBeNull();
    const branch = flowReviewPreview().storyFlows.find(
      ({ storyId }) => storyId === 'late',
    )!;
    chooseOption(filter, branch.title);
    expect(query).toHaveValue('');
    expect(list.getByRole('button', { name: /late#1/ })).toBeVisible();
  });

  it('shows a blocked draft without a manual export action', () => {
    show(controller(), true, false, {
      kind: 'blocked',
      error: '规则未闭环',
    });
    expect(screen.getByText('模型尚未写入磁盘 · 内存预览')).toBeVisible();
    openStatus();
    expect(screen.getByText('契约生成 · 受阻')).toBeVisible();
    expect(screen.queryByRole('button', { name: '导出当前草稿' })).toBeNull();
  });

  it('disables copy for stale snapshots', () => {
    show(controller({ stale: true, loading: true }));
    expect(screen.getByText(/上一次投影/)).toBeVisible();
    expect(screen.getByRole('button', { name: '复制 OpenAPI' })).toBeDisabled();
    openDiff();
    expect(
      screen.getByRole('button', { name: '复制 Markdown 变更日志' }),
    ).toBeDisabled();
    expect(screen.queryByText('无 API 阻断')).not.toBeInTheDocument();
  });

  it('keeps independent contract searches and clears details when the result is empty', () => {
    show(controller({ analysis: flowReviewPreview() }));
    const search = () => screen.getByRole('searchbox', { name: '搜索契约' });
    switchContractMode('按故事');
    fireEvent.change(search(), { target: { value: '不存在的字段' } });
    expect(screen.queryByRole('region', { name: '契约边界审核' })).toBeNull();
    expect(screen.getByRole('button', { name: '清除筛选' })).toBeVisible();
    switchContractMode('按接口');
    expect(search()).toHaveValue('');
    expect(screen.getByRole('region', { name: '契约边界审核' })).toBeVisible();
    switchContractMode('按故事');
    expect(search()).toHaveValue('不存在的字段');
    fireEvent.click(screen.getByRole('button', { name: '清除筛选' }));
    expect(search()).toHaveValue('');
    expect(
      screen.getByRole('tab', { name: 'OpenAPI 3.1 契约' }),
    ).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps a missing requested instance from falling back to a different call', () => {
    const preview = flowReviewPreview();
    render(
      <DeliveryHarness
        hub={controller({ analysis: preview })}
        pendingPersistence={false}
        externalChange={false}
        openTarget={{
          storyId: 'late',
          routeId: 'refund',
          stepRef: 'late#removed',
        }}
      />,
    );
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText('指定的契约目标已失效。')).toBeVisible();
    expect(dialog.queryByRole('region', { name: '契约边界审核' })).toBeNull();
  });

  it('marks an in-flight previous projection stale and reports clipboard failure', async () => {
    const writeText = vi.fn(async () => {
      throw new Error('permission denied');
    });
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const harness = (hub: DeliveryHubController) => (
      <DeliveryHarness
        hub={hub}
        pendingPersistence={false}
        externalChange={false}
      />
    );
    const { rerender } = render(harness(controller({ loading: true })));
    expect(screen.getByText(/上一次投影/)).toBeVisible();
    expect(screen.getByRole('button', { name: '复制 OpenAPI' })).toBeDisabled();
    expect(screen.getByRole('heading', { name: '签署采购协议' })).toBeVisible();
    rerender(harness(controller()));
    fireEvent.click(screen.getByRole('button', { name: '复制 OpenAPI' }));
    expect(
      await screen.findByText('复制失败：permission denied'),
    ).toBeVisible();
    expect(screen.queryByText('已复制 OpenAPI')).toBeNull();
    openDiff();
    expect(screen.queryByRole('button', { name: '查看 JSON' })).toBeNull();
    expect(screen.queryByRole('button', { name: '复制 OpenAPI' })).toBeNull();
  });

  it('shows live API blockers and breaking changes without treating them as production drift', () => {
    const hub = controller({
      analysis: {
        ...analysis,
        diff: { ...analysis.diff!, hasBreakingChanges: true },
        apiSummary: {
          ...analysis.apiSummary,
          hasBaseline: true,
          breakingChangeCount: 2,
        },
        issues: [
          {
            issueId: 'api-invalid',
            source: 'audit_api',
            severity: 'block',
            code: 'API_INVALID',
            message: 'Cannot project',
          },
        ],
      },
    });
    show(hub, false, true);
    openStatus();
    expect(screen.getByText('1 项阻断')).toBeVisible();
    expect(screen.getByText('契约变更风险 · 2 项破坏性变更')).toBeVisible();
    expect(screen.getByText(/检测到磁盘变更/)).toBeVisible();
  });

  it('shows preview errors in the delivery workspace', () => {
    show(controller({ stale: true, error: '预览失败', analysis: null }));
    expect(screen.getByRole('alert')).toHaveTextContent('预览失败');
    expect(screen.getByRole('button', { name: '复制 OpenAPI' })).toBeDisabled();
  });
});

it('shows story provenance and offers generation only for gaps', () => {
  const gap = candidateRoute(reviewRoute('detail', 'read'), false);
  show(controller({ analysis: { ...analysis, uncoveredCapabilities: [gap] } }));
  expect(screen.getByText('查阅故事')).toBeVisible();
  expect(screen.getByText('缺口雷达')).toBeVisible();
  expect(screen.getByRole('button', { name: 'POST /agreement' })).toBeVisible();
  expect(screen.queryByRole('checkbox')).toBeNull();
});
it('expands all delivery blockers and dispatches preflight actions', () => {
  const onCheck = vi.fn();
  const onHealthAction = vi.fn();
  const onRepairBlockers = vi.fn();
  const cut = {
    id: 'cut',
    label: '路由被裁剪',
    blocking: true,
    routeIds: ['upstream'],
  };
  const step = {
    id: 'step',
    label: '步骤缺少演练时间',
    blocking: true,
    story: { sequence: 2 },
  };
  render(
    <DeliveryHarness
      hub={controller()}
      pendingPersistence={false}
      externalChange={false}
      findings={[cut, step]}
      onCheck={onCheck}
      onHealthAction={onHealthAction}
      canLocate={(item) => !!item.story}
      canRestore
      onRepairBlockers={onRepairBlockers}
    />,
  );
  const preflight = within(screen.getByRole('region', { name: '交付前检查' }));
  expect(preflight.getByText('2 项阻断交付')).toBeVisible();
  expect(preflight.queryByRole('list')).toBeNull();
  fireEvent.click(
    preflight.getByRole('button', { name: '交付前检查', expanded: false }),
  );
  expect(preflight.getAllByRole('listitem')).toHaveLength(2);
  fireEvent.click(preflight.getByRole('button', { name: '定位第 2 步' }));
  expect(onHealthAction).toHaveBeenCalledWith('locate', step);
  fireEvent.click(preflight.getByRole('button', { name: '恢复上游路由' }));
  expect(onHealthAction).toHaveBeenCalledWith('restore', cut);
  fireEvent.click(preflight.getByRole('button', { name: '重新检查' }));
  expect(onCheck).toHaveBeenCalledOnce();
  fireEvent.click(
    preflight.getByRole('button', { name: '一键 AI 修复全部阻断' }),
  );
  expect(onRepairBlockers).toHaveBeenCalledOnce();
});

it('opens a read story, previews its removal and commits only on confirmation', async () => {
  const model = createProcurementModel();
  const source = createPaymentStory();
  model.stories.push(source);
  const id = 'read.payment';
  model.readStories.push({
    type: 'read_story',
    id,
    title: '付款记录',
    origin: 'authored',
    primaryContextRef: source.primaryContextRef,
    prerequisites: [{ storyId: source.id }],
    steps: [
      {
        id: 'read',
        sequence: 1,
        actorRef: source.steps[0]!.actorRef,
        targetEntityRef: source.steps[1]!.workObjectRef,
        readKind: 'canonical_detail',
      },
    ],
  });
  const session = createModelSession({ document: model });
  const route = { ...ship, method: 'GET' as const, activatedByStories: [id] };
  show(
    controller({
      session: editorClientForTest(session),
      analysis: { ...analysis, reviewRoutes: [sign, route] },
    }),
    false,
    false,
    null,
    id,
  );
  expect(
    screen.getByRole('button', { name: '付款记录', pressed: true }),
  ).toBeVisible();
  expect(
    screen.queryByRole('button', { name: `${sign.method} ${sign.path}` }),
  ).toBeNull();
  const remove = () =>
    fireEvent.click(screen.getByRole('button', { name: '删除故事 付款记录' }));
  remove();
  expect(await screen.findByText('下线接口 · 1')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '取消' }));
  expect(session.getDocument().readStories).toHaveLength(1);
  remove();
  const confirm = await screen.findByRole('button', { name: '确认删除' });
  await act(async () => {
    fireEvent.click(confirm);
  });
  expect(session.getDocument().readStories).toEqual([]);
  expect(session.getDocument().stories).toEqual([source]);
  expect(session.undo()).toBe(true);
  expect(session.getDocument()).toEqual(model);
});

it('opens a story-scoped read with multiple locations and promotes it when restricting a role', () => {
  const document = createProcurementModel();
  const source = createPaymentStory();
  document.stories.push(source);
  document.relationships.push({
    type: 'relationship',
    id: 'relation.sales-plays-seller',
    kind: 'plays_role',
    sourceRef: document.entities.find((e) => e.key === 'party.seller-sales')!
      .id,
    targetRef: source.steps[1]!.actorRef,
    label: '经办卖方角色',
  });
  document.readStories = synthesizeReadStories(document);
  const read = document.readStories[0]!;
  const detail = read.steps.find((s) => s.readKind === 'canonical_detail')!;
  const checks = read.steps.filter(
    (s) =>
      s.readKind === detail.readKind &&
      s.targetEntityRef === detail.targetEntityRef,
  );
  expect(checks).toHaveLength(2);
  const session = createModelSession({ document });
  const route = reviewRoute(`route.read.${detail.targetEntityRef}`, 'read', {
    activatedByStories: [read.id],
  });
  const readBindings = checks.map((step) => ({
    ref: read.id + '#' + step.id,
    storyId: read.id,
    stepId: step.id,
    routeId: route.id,
    contextRef: source.primaryContextRef,
    allowedPartyRoleRefs: checks.map((c) => c.actorRef),
  }));
  const preview: LiveDeliveryPreview = {
    ...analysis,
    readBindings,
    reviewRoutes: [route],
    acceptanceFlows: [
      {
        id: read.id,
        steps: [
          {
            ref: readBindings[0]!.ref,
            method: 'GET',
            path: route.path,
            status: 200,
            navigation: { kind: 'entry', path: route.path },
            inputs: {},
            assertions: {},
            captures: {},
          },
        ],
      },
    ],
  };
  const showRead = (target: DeliverySheetProps['openTarget'] = {}) => (
    <DeliveryHarness
      hub={controller({
        session: editorClientForTest(session),
        analysis: preview,
      })}
      initialStoryId={read.id}
      openTarget={{ storyId: read.id, ...target }}
      pendingPersistence={false}
      externalChange={false}
    />
  );
  const { rerender } = render(showRead());
  fireEvent.click(screen.getByRole('button', { name: '查看 Bruno 验收步骤' }));
  expect(screen.getByText(`GET ${route.path}`)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '返回故事与接口' }));
  const roles = within(
    screen.getByRole('group', { name: '查阅权限 · AI 生成' }),
  );
  const label = document.entities.find((e) => e.id === detail.actorRef)!.label;
  fireEvent.click(roles.getByRole('checkbox', { name: label }));
  const edited = session.getDocument();
  const updated = edited.readStories[0]!;
  expect(updated.origin).toBe('authored');
  expect(
    updated.steps.find((s) => s.id === checks[1]!.id)?.deniedActorRefs,
  ).toEqual([detail.actorRef]);
  expect(
    projectAcceptanceTests(edited).flows.some(
      (f) =>
        f.parentFlowId === updated.id &&
        f.steps.at(-1)?.status === 403 &&
        f.steps.at(-1)?.actingRoleRef === detail.actorRef,
    ),
  ).toBe(true);
  expect(session.undo()).toBe(true);
  expect(session.getDocument()).toEqual(document);

  rerender(showRead({ routeId: route.id, stepRef: readBindings[1]!.ref }));
  expect(
    screen.getByRole('button', { name: '查看 Bruno 验收步骤' }),
  ).toBeVisible();
  rerender(showRead({ routeId: route.id }));
  expect(
    screen.getByText('指定的契约目标有多个匹配项，请重新选择。'),
  ).toBeVisible();
  expect(
    screen.queryByRole('button', { name: '查看 Bruno 验收步骤' }),
  ).toBeNull();
});

it('opens and refocuses preflight without losing the previous artifact', () => {
  const props = {
    open: true,
    tab: 'bruno' as const,
    hub: controller(),
    pendingPersistence: false,
    externalChange: false,
    onOpenChange: vi.fn(),
    onTabChange: vi.fn(),
    stories: [
      {
        id: 'one',
        title: '采购',
        total: 3,
        exampleReady: 3,
        routeCount: 3,
        compiled: 1,
        blocked: true,
      },
    ],
  };
  const { rerender } = render(<DeliverySheet {...props} checkRequest={1} />);
  const check = screen.getByRole('button', { name: '交付前检查' });
  expect(check).toHaveFocus();
  expect(
    screen.getByRole('tab', { name: 'Bruno 黑盒验收', selected: true }),
  ).toBeVisible();
  expect(
    screen.getByRole('tabpanel', { name: 'Bruno 黑盒验收' }),
  ).toBeVisible();
  const recheck = screen.getByRole('button', { name: '重新检查' });
  recheck.focus();
  rerender(<DeliverySheet {...props} checkRequest={1} checkCurrent={false} />);
  expect(recheck).toHaveFocus();
  expect(screen.getByText('演练示例 3 / 3 步')).toBeVisible();
  expect(screen.getByText('可联调前缀 1 / 3 步')).toBeVisible();
  const clickArtifact = () => {
    const tab = screen.getByRole('tab', { name: 'Bruno 黑盒验收' });
    fireEvent.mouseDown(tab, { button: 0 });
    fireEvent.mouseUp(tab, { button: 0 });
    fireEvent.click(tab);
    expect(check).toHaveAttribute('aria-expanded', 'false');
  };
  clickArtifact();
  expect(
    screen.getByRole('tab', { name: 'Bruno 黑盒验收', selected: true }),
  ).toBeVisible();
  props.onTabChange.mockClear();
  rerender(<DeliverySheet {...props} checkRequest={2} checkCurrent={false} />);
  expect(check).toHaveFocus();
  expect(screen.getByText('模型待检查')).toBeVisible();
  expect(props.onTabChange).not.toHaveBeenCalled();
  clickArtifact();
  expect(
    screen.getByRole('tab', { name: 'Bruno 黑盒验收', selected: true }),
  ).toBeVisible();
});

it('opens a requested route while the contract is already open', () => {
  const props = {
    open: true,
    tab: 'openapi' as const,
    hub: controller(),
    pendingPersistence: false,
    externalChange: false,
    onOpenChange: vi.fn(),
    onTabChange: vi.fn(),
  };
  const { rerender } = render(<DeliverySheet {...props} />);
  chooseOption(
    screen.getByRole('combobox', { name: '上下文边界' }),
    '采购服务',
  );
  rerender(<DeliverySheet {...props} openTarget={{ routeId: ship.id }} />);
  expect(
    screen.getByRole('button', { name: 'POST /ship', pressed: true }),
  ).toHaveFocus();
  expect(screen.getByRole('heading', { name: '发起发货' })).toBeVisible();
});

it('opens the exact contract field and restores the originating call, filters and focus', () => {
  const document = createProcurementModel();
  const entityId = document.entities.find(
    ({ key }) => key === 'contract.procurement',
  )!.id;
  const flowPreview = flowReviewPreview();
  const binding = flowPreview.storyFlows.find(
    ({ storyId }) => storyId === 'late',
  )!;
  const quantity = {
    name: 'quantity',
    label: '采购数量',
    valueType: 'int',
    reason: 'caller' as const,
    required: true,
    meaning: '协议约定的采购数量',
  };
  const agreement = {
    ...flowPreview.reviewRoutes.find(({ id }) => id === 'agreement')!,
    entityRef: entityId,
    fields: [quantity, { ...quantity, name: 'transport_only' }],
    rules: [document.rules[0]!],
  };
  const preview = {
    ...flowPreview,
    reviewRoutes: [
      agreement,
      ...flowPreview.reviewRoutes.filter(({ id }) => id !== agreement.id),
    ],
    storyFlows: [
      {
        ...binding,
        steps: binding.steps.map((step) =>
          step.routeId === agreement.id
            ? { ...step, workObjectRef: entityId, workObjectLabel: '采购合同' }
            : step,
        ),
      },
    ],
  };
  const props = {
    tab: 'openapi' as const,
    hub: controller({
      analysis: preview,
      session: editorClientForTest(createModelSession({ document })),
    }),
    pendingPersistence: false,
    externalChange: false,
    onOpenChange: vi.fn(),
    onTabChange: vi.fn(),
    onDebugStep: vi.fn(),
    onViewConcept: vi.fn(),
    onCaptureConceptState: vi.fn<(state: DeliveryConceptState) => void>(),
  };
  const openTarget = {
    storyId: 'late',
    stepRef: 'purchase#sign',
    sequence: 1,
    routeId: agreement.id,
    requestId: 1,
    concept: { entityId, attribute: 'quantity', revision: preview.revision },
  };
  const { rerender } = render(
    <DeliverySheet {...props} open openTarget={openTarget} />,
  );
  const search = () => screen.getByRole('searchbox', { name: '搜索契约' });
  expect(
    screen.getByRole('button', { name: '词典：quantity' }).closest('td'),
  ).toHaveFocus();
  expect(
    screen.queryByRole('button', { name: '词典：transport_only' }),
  ).toBeNull();
  fireEvent.change(search(), { target: { value: 'quantity' } });
  fireEvent.mouseDown(screen.getByRole('tab', { name: '本次变更与诊断' }), {
    button: 0,
  });
  const rules = () => screen.getByText('关联规则（1）').closest('details')!;
  fireEvent.click(rules().querySelector('summary')!);
  expect(rules()).toHaveAttribute('open');
  const scroll = screen
    .getByRole('dialog')
    .querySelector<HTMLDivElement>('[data-delivery-scroll]')!;
  scroll.scrollTop = 83;
  scroll.scrollLeft = 7;
  fireEvent.scroll(scroll);
  fireEvent.click(screen.getByRole('button', { name: '词典：quantity' }));
  expect(props.onViewConcept).toHaveBeenCalledExactlyOnceWith(
    entityId,
    'quantity',
    {
      flowId: 'late',
      stepKey: 'purchase#sign',
      storyId: 'purchase',
      authorStepRef: 'purchase#sign',
      sourceKind: 'fork_prefix',
      snapshot: {
        modelId: preview.preview.modelId,
        modelDigest: preview.modelDigest,
      },
    },
  );
  const state = props.onCaptureConceptState.mock.calls[0]![0];
  rerender(<div />);
  rerender(
    <StrictMode>
      <DeliverySheet
        {...props}
        open
        restoreConceptState={{
          requestId: 2,
          state: { ...state, checksExpanded: true },
        }}
      />
    </StrictMode>,
  );
  expect(search()).toHaveValue('quantity');
  expect(rules()).toHaveAttribute('open');
  expect(
    screen.getByRole('tab', { name: '本次变更与诊断', selected: true }),
  ).toBeVisible();
  expect(screen.getByRole('button', { name: '词典：quantity' })).toHaveFocus();
  const returnedScroll = screen
    .getByRole('dialog')
    .querySelector('[data-delivery-scroll]');
  expect(returnedScroll).toHaveProperty('scrollTop', 83);
  expect(returnedScroll).toHaveProperty('scrollLeft', 7);
  rerender(
    <DeliverySheet
      {...props}
      open
      openTarget={{
        ...openTarget,
        requestId: 3,
        concept: { ...openTarget.concept, attribute: 'transport_only' },
      }}
    />,
  );
  expect(search()).toHaveFocus();
  expect(screen.getByText('指定的契约字段或对象已失效。')).toBeVisible();
  rerender(
    <DeliverySheet
      {...props}
      open
      openTarget={{
        ...openTarget,
        requestId: 4,
        concept: { ...openTarget.concept, revision: preview.revision - 1 },
      }}
    />,
  );
  expect(search()).toHaveFocus();
  expect(screen.getByText('指定的契约目标已失效。')).toBeVisible();
  expect(screen.queryByRole('button', { name: '词典：quantity' })).toBeNull();
  rerender(<DeliverySheet {...props} open externalChange />);
  expect(screen.queryByRole('button', { name: '词典：quantity' })).toBeNull();
  expect(props.onDebugStep).not.toHaveBeenCalled();
});

function previewWithRefundAcceptance() {
  const preview = flowReviewPreview();
  const refund = preview.reviewRoutes.find(({ id }) => id === 'refund');
  assert(refund, 'Expected a projected refund route');
  const counterexample = preview.preview.negativeDefenses.refund?.[0];
  assert(counterexample, 'Expected a refund counterexample');
  const sourceFlow = {
    id: 'late',
    steps: [reviewAcceptanceStep(preview, 'late', 'late#1', refund.id, 202)],
  };
  const analysis = { ...preview, acceptanceFlows: [sourceFlow] };
  return {
    ...analysis,
    acceptanceFlows: [
      sourceFlow,
      reviewNegativeAcceptanceFlow(analysis, counterexample),
    ],
  } satisfies LiveDeliveryPreview;
}

it('returns to the selected OpenAPI case and closes the execution path when loading, dirty or conflicted', () => {
  const preview = previewWithRefundAcceptance();
  const debug = vi.fn();
  const onTabChange = vi.fn();
  const entry = preview.preview.negativeDefenses.refund?.[0];
  assert(entry, 'Expected a refund counterexample');
  const openTarget = {
    routeId: 'refund',
    caseId: entry.id,
  };
  const harness = (
    open: boolean,
    loading = false,
    dirty = false,
    conflict = false,
  ) => (
    <DeliverySheet
      open={open}
      tab="openapi"
      onTabChange={onTabChange}
      onOpenChange={vi.fn()}
      hub={controller({ analysis: preview, loading })}
      pendingPersistence={dirty}
      externalChange={conflict}
      onDebugStep={debug}
      openTarget={openTarget}
    />
  );
  const { rerender } = render(harness(true));
  expect(screen.getByRole('radio', { name: '异常校验' })).toBeChecked();
  fireEvent.change(screen.getByRole('searchbox', { name: '搜索契约' }), {
    target: { value: 'REFUND_CLOSED' },
  });
  expect(debug).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '打开联调' }));
  expect(debug).toHaveBeenCalledExactlyOnceWith(
    'late',
    {
      mode: 'negative',
      stepRef: 'late#1',
      sequence: 3,
      routeId: 'refund',
      caseId: openTarget.caseId,
    },
    'openapi',
  );
  rerender(harness(false));
  rerender(harness(true, true));
  expect(screen.getByRole('searchbox', { name: '搜索契约' })).toHaveValue(
    'REFUND_CLOSED',
  );
  expect(
    screen.getByRole('button', {
      name: /规则反例.*退款时效已过/,
      pressed: true,
    }),
  ).toBeVisible();
  expect(screen.getByRole('button', { name: '复制请求体' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '打开联调' })).toBeDisabled();
  rerender(harness(true, false, true));
  expect(screen.getByRole('button', { name: '打开联调' })).toBeDisabled();
  rerender(harness(true, false, false, true));
  expect(screen.getByRole('button', { name: '打开联调' })).toBeDisabled();
  expect(onTabChange).not.toHaveBeenCalled();
  expect(debug).toHaveBeenCalledOnce();
});

it('asks for a new case if the requested OpenAPI counterexample disappeared', () => {
  const analysis = previewWithRefundAcceptance();
  const debug = vi.fn();
  render(
    <DeliveryHarness
      hub={controller({ analysis })}
      pendingPersistence={false}
      externalChange={false}
      onDebugStep={debug}
      openTarget={{ routeId: 'refund', caseId: 'removed' }}
    />,
  );
  expect(screen.getByText('所选验收用例已失效，请重新选择。')).toBeVisible();
  expect(screen.queryByRole('button', { name: '打开联调' })).toBeNull();
  expect(screen.queryByLabelText('预期 ProblemDetails')).toBeNull();
});

it('opens from the current journey step and preserves a selected case on tool return', () => {
  const source = previewWithRefundAcceptance();
  const hub = controller({
    analysis: {
      ...source,
      storyFlows: source.storyFlows.map((flow) =>
        flow.storyId === 'late' ? { ...flow, journey: true } : flow,
      ),
    },
  });
  const show = (
    open: boolean,
    initialStepRef: string,
    preserveSelectionOnOpen = false,
  ) => (
    <DeliverySheet
      open={open}
      tab="bruno"
      hub={hub}
      onOpenChange={vi.fn()}
      onTabChange={vi.fn()}
      pendingPersistence={false}
      externalChange={false}
      initialStoryId="late"
      initialStepRef={initialStepRef}
      preserveSelectionOnOpen={preserveSelectionOnOpen}
    />
  );
  const list = () => within(screen.getByRole('list', { name: '验收用例' }));
  const { rerender } = render(show(false, 'late#1'));
  rerender(show(true, 'late#1'));
  expect(
    list().getByRole('button', { name: /正向 · 第 3 步/, pressed: true }),
  ).toBeVisible();
  const negative = { name: /规则反例.*退款时效已过/ };
  fireEvent.click(list().getByRole('button', negative));
  rerender(show(false, 'late#3'));
  rerender(show(true, 'late#3', true));
  expect(
    list().getByRole('button', { ...negative, pressed: true }),
  ).toBeVisible();
  rerender(show(false, 'late#3'));
  rerender(show(true, 'late#3'));
  expect(
    list().getByRole('button', { name: /正向 · 第 4 步/, pressed: true }),
  ).toBeVisible();
});

it('returns to the same Bruno filter and exact negative case after handoff', () => {
  const analysis = previewWithRefundAcceptance();
  const hub = controller({ analysis });
  const debug = vi.fn();
  const show = (open: boolean) => (
    <DeliverySheet
      open={open}
      tab="bruno"
      hub={hub}
      onOpenChange={vi.fn()}
      onTabChange={vi.fn()}
      pendingPersistence={false}
      externalChange={false}
      onDebugStep={debug}
    />
  );
  const { rerender } = render(show(true));
  fireEvent.click(screen.getByRole('radio', { name: '异常分支' }));
  fireEvent.click(screen.getByRole('radio', { name: '反例 · 1' }));
  const negative = { name: /规则反例.*退款时效已过/ };
  const cases = () => within(screen.getByRole('list', { name: '验收用例' }));
  fireEvent.click(cases().getByRole('button', negative));
  fireEvent.click(screen.getByRole('button', { name: '查看详情' }));
  expect(debug).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '打开联调' }));
  const entry = analysis.preview.negativeDefenses.refund?.[0];
  assert(entry, 'Expected a refund counterexample');
  expect(debug).toHaveBeenCalledWith(
    'late',
    {
      mode: 'negative',
      stepRef: 'late#1',
      sequence: 3,
      routeId: 'refund',
      caseId: entry.id,
    },
    'bruno',
  );
  const scroll = () => {
    const root = screen
      .getByRole('dialog')
      .querySelector<HTMLDivElement>('[data-delivery-scroll]');
    assert(root, 'Expected the delivery scroll container');
    return root;
  };
  scroll().scrollTop = 125;
  fireEvent.scroll(scroll());
  rerender(show(false));
  rerender(show(true));
  expect(screen.getByRole('radio', { name: '异常分支' })).toBeChecked();
  expect(screen.getByRole('radio', { name: '反例 · 1' })).toBeChecked();
  expect(screen.getByRole('button', { name: '收起详情' })).toBeVisible();
  expect(cases().getByRole('button', negative)).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(scroll().scrollTop).toBe(125);
  expect(debug).toHaveBeenCalledOnce();
});
