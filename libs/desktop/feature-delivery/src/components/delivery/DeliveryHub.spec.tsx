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
  ContextDeliveryStatus,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';
import type { DeliveryHubController } from '../../state/useDeliveryHub';
import {
  flowReviewPreview,
  homeRenovationReviewPreview,
  liveDeliveryPreview,
  reviewRoute,
} from '@evidence-poc/desktop-testing/liveDelivery';
import { DeliveryHub } from './DeliveryHub';

const base = liveDeliveryPreview();
const serviceId = 'service.procurement';
const sign = reviewRoute('agreement', 'sign', {
  summary: '签署采购协议',
  serviceId,
});
const ship = reviewRoute('ship', 'request', { summary: '发起发货', serviceId });
const analysis = {
  ...base,
  contractFlows: flowReviewPreview().contractFlows,
  preview: {
    ...base.preview,
    services: [
      {
        id: serviceId,
        name: '采购服务',
        kind: 'fulfillment',
        contextRef: '5dd237a9-522f-5abd-aa26-5faf5610fba9',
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
const show = (
  hub = controller(),
  dirty = false,
  externalChange = false,
  sync: ContextDeliveryStatus | null = null,
  initialStoryId?: string,
  acceptance?: AcceptanceSyncStatus,
) => {
  const onClose = vi.fn();
  const onFocusEntity = vi.fn();
  const view = render(
    <DeliveryHub
      hub={hub}
      initialStoryId={initialStoryId}
      sync={sync}
      acceptance={acceptance}
      onFocusEntity={onFocusEntity}
      projectName="商品采购"
      pendingPersistence={dirty}
      externalChange={externalChange}
      onClose={onClose}
      onRestoreFocus={() => undefined}
    />,
  );
  return { ...view, onClose, onFocusEntity };
};

afterEach(() => vi.unstubAllGlobals());

describe('DeliveryHub', () => {
  it('shows domain service purposes and jumps from a story to the matching domain operation', () => {
    show(
      controller({ analysis: homeRenovationReviewPreview() }),
      false,
      false,
      null,
      'custom-design',
    );
    expect(
      screen.getByRole('button', { name: '定制装修', pressed: true }),
    ).toBeVisible();
    fireEvent.mouseDown(screen.getByRole('tab', { name: '服务边界' }), {
      button: 0,
    });
    expect(screen.getByText('领域资源')).toBeVisible();
    expect(screen.queryByText('领域计算')).toBeNull();
    fireEvent.click(screen.getByText('1 条接口'));
    expect(
      screen.getByRole('button', { name: /提交房屋装修报价/ }),
    ).toHaveTextContent('锚定 · 房屋');
    fireEvent.click(screen.getByText('3 条接口'));
    expect(screen.getByRole('button', { name: /建档房屋/ })).toHaveTextContent(
      '建档',
    );
    const route = screen.getByRole('button', {
      name: /GET \/houses\/\{houseId\}/,
    });
    expect(route).toHaveTextContent('查询');
    fireEvent.click(route);
    expect(
      screen.getByRole('tab', { name: '接口审核', selected: true }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: '全量接口', pressed: true }),
    ).toBeVisible();
    const domain = within(screen.getByRole('region', { name: '房屋资料' }));
    const active = domain.getByRole('button', { name: /读取房屋详情/ });
    expect(active).toHaveAttribute('aria-current', 'true');
    expect(active).toHaveFocus();
    expect(screen.getByRole('heading', { name: '读取房屋详情' })).toBeVisible();
  });

  it('has two views and keeps full OpenAPI, session changes and acceptance in the toolbar', async () => {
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
    const { onFocusEntity, onClose } = show(
      controller({ analysis: current }),
      false,
      false,
      null,
      undefined,
      { kind: 'synced', flows: 2 },
    );
    const hub = screen.getByRole('dialog', { name: '交付与导出中枢' });
    const views = within(
      within(hub).getByRole('tablist', { name: '交付视图' }),
    );
    expect(views.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      '接口审核',
      '服务边界',
    ]);
    expect(
      views.getByRole('tab', { name: '接口审核', selected: true }),
    ).toBeVisible();
    expect(screen.getByRole('navigation', { name: '接口骨架' })).toBeVisible();
    expect(
      screen.queryByRole('tab', { name: '原始产物与变更日志' }),
    ).toBeNull();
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

    const trigger = screen.getByRole('button', {
      name: '会话破坏性变更 · 2 项',
    });
    fireEvent.click(trigger);
    const drawer = screen.getByRole('dialog', { name: '会话增量变更' });
    const changes = within(drawer);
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
    fireEvent.keyDown(drawer, { key: 'Escape' });
    await waitFor(() => expect(drawer).not.toBeInTheDocument());
    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() => expect(trigger).toHaveFocus());

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: '定位模型：ship' }));
    expect(onFocusEntity).toHaveBeenCalledWith('ship');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '会话增量变更' })).toBeNull(),
    );
  });

  it('navigates from service boundaries to a specific route and retains the full session diff', () => {
    show();
    expect(
      screen.getByText('尚无确认。').closest('details'),
    ).not.toHaveAttribute('open');
    fireEvent.mouseDown(screen.getByRole('tab', { name: '服务边界' }), {
      button: 0,
    });
    expect(screen.getByText('采购服务')).toBeVisible();
    expect(screen.getByText(/采购服务 → 结算服务.*异步结果/)).toBeVisible();
    expect(screen.getByText('尚无确认。')).toBeVisible();
    fireEvent.click(screen.getByText('2 条接口'));
    fireEvent.click(screen.getByRole('button', { name: /POST \/ship/ }));
    expect(
      screen.getByRole('tab', { name: '接口审核', selected: true }),
    ).toBeVisible();
    expect(
      within(screen.getByLabelText('契约边界审核')).getByRole('heading', {
        name: '发起发货',
      }),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: '会话破坏性变更 · 0 项' }),
    );
    expect(screen.getByText('无契约兼容性变更')).toBeVisible();
    expect(screen.getByText('基线取自打开编辑器时的模型。')).toBeVisible();
  });

  it('shows partial automatic sync without a manual export action', () => {
    show(controller(), true, false, {
      kind: 'synced',
      directory: '/workspace/delivery',
      synced: 1,
      blocked: 1,
      contexts: [
        {
          contextId: 'd70b315b-9ff9-589f-ad0c-ec71e93d3215',
          status: 'blocked',
          issues: ['规则未闭环'],
        },
      ],
    });
    expect(screen.getByText('画布预览 · 模型尚未写入磁盘')).toBeVisible();
    expect(
      screen.getByText('API 草稿自动同步：1 已同步，1 阻塞'),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: '导出当前草稿' })).toBeNull();
  });

  it('disables copy for stale snapshots', () => {
    show(controller({ stale: true, loading: true }));
    expect(screen.getByText(/上一次投影/)).toBeVisible();
    expect(screen.getByRole('button', { name: '复制 OpenAPI' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '会话破坏性变更 · —' }));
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
    expect(screen.getByText('1 项阻断')).toBeVisible();
    expect(
      screen.getByRole('button', { name: '会话破坏性变更 · 2 项' }),
    ).toBeVisible();
    expect(screen.getByText(/检测到磁盘变更/)).toBeVisible();
  });

  it('shows preview errors and allows returning without exporting', async () => {
    const { onClose } = show(
      controller({ stale: true, error: '预览失败', analysis: null }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent('预览失败');
    expect(screen.getByRole('button', { name: '复制 OpenAPI' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '返回工作台' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });
});
