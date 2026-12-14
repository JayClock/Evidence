import { synthesizeReadStories } from '@evidence/api/delivery';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import { createModelSession } from '@evidence/model-session';
import {
  createProcurementModel,
  createPaymentStory,
} from '@evidence/model-core/testing';
import { useState } from 'react';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
} from '@evidence/desktop-testing/liveDelivery';
import { DeliverySheet, type DeliverySheetProps } from './DeliverySheet';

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

const openStatus = () =>
  fireEvent.click(screen.getByRole('button', { name: /^交付状态，/ }));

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

it('opens the route review from the story browser and copies the ready contract command', async () => {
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
  fireEvent.click(screen.getByRole('button', { name: '审核接口' }));
  expect(
    screen.getByRole('tab', { name: '按接口浏览', selected: true }),
  ).toBeVisible();
  fireEvent.mouseDown(
    screen.getByRole('tab', { name: '异常校验 · 自动派生 1 · 规则反例 0' }),
    {
      button: 0,
    },
  );
  expect(
    screen.getByRole('region', { name: '自动派生校验清单' }),
  ).toHaveTextContent(forbiddenRoleDefense.title);
  fireEvent.click(screen.getByRole('button', { name: '返回故事与接口' }));
  expect(screen.getByRole('region', { name: '故事与接口' })).toBeVisible();
});
const show = (
  hub = controller(),
  dirty = false,
  externalChange = false,
  sync: DeliverySyncStatus | null = null,
  initialStoryId?: string,
  acceptance?: AcceptanceSyncStatus,
) => {
  const onJumpToAssumption = vi.fn();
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
      onJumpToAssumption={onJumpToAssumption}
    />,
  );
  return { ...view, onJumpToAssumption, onFocusEntity };
};

afterEach(() => vi.unstubAllGlobals());

describe('DeliverySheet', () => {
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

  it('shows domain service purposes and jumps from a story to the matching domain operation', () => {
    show(
      controller({ analysis: homeRenovationReviewPreview() }),
      false,
      false,
      null,
      'custom-design',
    );
    expect(screen.getByRole('region', { name: '故事与接口' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '上下文边界' }));
    expect(screen.getByText('领域资源')).toBeVisible();
    expect(screen.queryByText('领域计算')).toBeNull();
    fireEvent.click(screen.getByText('1 条接口'));
    expect(
      screen.getByRole('button', { name: /提交房屋装修报价/ }),
    ).toHaveTextContent('锚定 · 房屋');
    fireEvent.click(screen.getByText('2 条接口'));
    const route = screen.getByRole('button', {
      name: /GET \/houses\/\{houseId\}.*查询|查询.*GET \/houses\/\{houseId\}/,
    });
    expect(route).toHaveTextContent('查询');
    fireEvent.click(route);
    expect(
      screen.getByRole('tab', { name: 'OpenAPI 3.1 契约', selected: true }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'GET /houses/{houseId}' }),
    ).toBeVisible();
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
    const hub = screen.getByRole('dialog', { name: '交付' });
    const views = within(
      within(hub).getByRole('tablist', { name: '交付视图' }),
    );
    expect(views.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'OpenAPI 3.1 契约',
      'Bruno 黑盒验收',
    ]);
    expect(
      views.getByRole('tab', { name: 'OpenAPI 3.1 契约', selected: true }),
    ).toBeVisible();
    expect(
      screen.queryByRole('tab', { name: '原始产物与变更日志' }),
    ).toBeNull();
    openStatus();
    const acceptance = screen.getByText('本地验收用例：2 已同步');
    expect(acceptance).toBeVisible();
    fireEvent.click(acceptance);
    expect(screen.getByText('已生成 2 个业务流的本地验收用例。')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '复制 OpenAPI' }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        JSON.stringify(current.openapi, null, 2),
      ),
    );
    expect(await screen.findByText('已复制 OpenAPI')).toBeVisible();

    openStatus();
    fireEvent.click(screen.getByRole('button', { name: '会话增量变更' }));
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

  it('navigates from service boundaries to a specific route and retains the full session diff', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: '上下文边界' }));
    expect(screen.getByRole('heading', { name: '采购服务' })).toBeVisible();
    expect(screen.getByText(/采购服务 → 结算服务.*异步结果/)).toBeVisible();
    expect(screen.getByText('尚无确认。')).toBeVisible();
    fireEvent.click(screen.getByText('2 条接口'));
    fireEvent.click(
      screen.getByRole('button', { name: /POST \/ship.+|.+POST \/ship/ }),
    );
    expect(
      screen.getByRole('tab', { name: 'OpenAPI 3.1 契约', selected: true }),
    ).toBeVisible();
    expect(
      within(screen.getByLabelText('契约边界审核')).getByRole('heading', {
        name: '发起发货',
      }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '会话增量变更' }));
    expect(screen.getByText('无契约兼容性变更')).toBeVisible();
  });

  it('shows a blocked draft without a manual export action', () => {
    show(controller(), true, false, {
      kind: 'blocked',
      error: '规则未闭环',
    });
    expect(screen.getByText('模型尚未写入磁盘')).toBeVisible();
    openStatus();
    expect(screen.getByText('API 草稿自动同步受阻')).toBeVisible();
    expect(screen.queryByRole('button', { name: '导出当前草稿' })).toBeNull();
  });

  it('disables copy for stale snapshots', () => {
    show(controller({ stale: true, loading: true }));
    expect(screen.getByText(/上一次投影/)).toBeVisible();
    expect(screen.getByRole('button', { name: '复制 OpenAPI' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '会话增量变更' }));
    expect(
      screen.getByRole('button', { name: '复制 Markdown 变更日志' }),
    ).toBeDisabled();
    expect(screen.queryByText('无 API 阻断')).not.toBeInTheDocument();
  });

  it('shows live API blockers and breaking changes without treating them as production drift', () => {
    const hub = controller({
      analysis: {
        ...analysis,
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
    expect(screen.getByText('会话破坏性变更 · 2 项')).toBeVisible();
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
it('shows the first three delivery blockers and actions without opening status details', () => {
  const onOpenHealth = vi.fn();
  const onRepairBlockers = vi.fn();
  render(
    <DeliveryHarness
      hub={controller()}
      pendingPersistence={false}
      externalChange={false}
      blockers={[
        '路由被裁剪',
        '规则表达式有误',
        '交付校验尚未同步',
        '步骤缺少演练时间',
      ]}
      onOpenHealth={onOpenHealth}
      onRepairBlockers={onRepairBlockers}
    />,
  );
  const banner = within(screen.getByRole('region', { name: '交付阻断' }));
  expect(banner.getByText('4 项阻断交付')).toBeInTheDocument();
  expect(banner.getAllByRole('listitem')).toHaveLength(3);
  fireEvent.click(banner.getByRole('button', { name: '查看全部检查' }));
  fireEvent.click(banner.getByRole('button', { name: '让 AI 修复阻断项' }));
  expect(onOpenHealth).toHaveBeenCalledOnce();
  expect(onRepairBlockers).toHaveBeenCalledOnce();
});

it('opens a read story, previews its removal and commits only on confirmation', () => {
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
      session,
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
  expect(screen.getByText('下线接口 · 1')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '取消' }));
  expect(session.getDocument().readStories).toHaveLength(1);
  remove();
  fireEvent.click(screen.getByRole('button', { name: '确认删除' }));
  expect(session.getDocument().readStories).toEqual([]);
  expect(session.getDocument().stories).toEqual([source]);
  expect(session.undo()).toBe(true);
  expect(session.getDocument()).toEqual(model);
});

it('promotes a generated read when restricting a role and generates a 403 check', () => {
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
  show(
    controller({
      session,
      analysis: {
        ...analysis,
        reviewRoutes: [route],
        acceptanceFlows: [
          {
            id: read.id,
            steps: [
              {
                ref: read.id + '#check',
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
      },
    }),
    false,
    false,
    null,
    read.id,
  );
  fireEvent.click(screen.getByRole('button', { name: '查看 Bruno 验收步骤' }));
  expect(screen.getByText(`GET ${route.path}`)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '返回故事与接口' }));
  const roles = within(
    screen.getByRole('group', { name: '查阅角色 · AI 生成' }),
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
});
