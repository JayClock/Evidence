import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  ContextDeliveryStatus,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';
import type { DeliveryHubController } from '../../state/useDeliveryHub';
import {
  flowReviewPreview,
  liveDeliveryPreview,
  reviewRoute,
} from '@evidence-poc/desktop-testing/liveDelivery';
import { DeliveryHub } from './DeliveryHub';

const openapi = {
  path: 'openapi.json',
  content: '{\n  "openapi": "3.1.0"\n}\n',
};
const topology = {
  path: 'topology.json',
  content: '{"name": "<script>literal text</script>"}',
};
const base = liveDeliveryPreview();
const sign = reviewRoute('agreement', 'sign', { summary: '签署采购协议' });
const ship = reviewRoute('ship', 'request', { summary: '发起发货' });
const analysis = {
  ...base,
  contractFlows: flowReviewPreview().contractFlows,
  preview: {
    ...base.preview,
    services: [
      {
        id: 'service.trade',
        name: '采购服务',
        kind: 'fulfillment',
        contextRef: 'context.trade',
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
  artifacts: [openapi, topology],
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
) => {
  const onClose = vi.fn();
  const view = render(
    <DeliveryHub
      hub={hub}
      initialStoryId={initialStoryId}
      sync={sync}
      projectName="商品采购"
      pendingPersistence={dirty}
      externalChange={externalChange}
      onClose={onClose}
      onRestoreFocus={() => undefined}
    />,
  );
  return { ...view, onClose };
};

afterEach(() => vi.unstubAllGlobals());

describe('DeliveryHub', () => {
  it('keeps a service jump inside its story and returns to all routes for an outside query', () => {
    const draft = flowReviewPreview();
    show(
      controller({
        analysis: {
          ...draft,
          preview: {
            ...draft.preview,
            services: [
              {
                ...analysis.preview.services[0]!,
                routes: draft.reviewRoutes.map((route) => route.id),
                routeCount: draft.reviewRoutes.length,
              },
            ],
          },
        },
      }),
      false,
      false,
      null,
      'denied',
    );
    const switcher = () =>
      within(screen.getByRole('group', { name: '审核业务流' }));
    expect(
      switcher().getByRole('button', { name: '退款时效已过', pressed: true }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /#4.*负向拒绝 · 409/ }));
    const jump = (target: RegExp) => {
      fireEvent.mouseDown(screen.getByRole('tab', { name: '服务边界' }), {
        button: 0,
      });
      fireEvent.click(screen.getByText(`${draft.reviewRoutes.length} 条接口`));
      fireEvent.click(screen.getByRole('button', { name: target }));
    };
    jump(/POST \/refund\s*发起退款/);
    expect(
      switcher().getByRole('button', { name: '退款时效已过', pressed: true }),
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: '发起退款' })).toBeVisible();
    expect(
      screen.getByRole('combobox', { name: '命名示例' }),
    ).toHaveTextContent('denied#1');
    jump(/GET \/product/);
    expect(
      switcher().getByRole('button', { name: '全量合同路由', pressed: true }),
    ).toBeVisible();
    expect(
      screen.getByRole('checkbox', { name: '显示 GET 查询' }),
    ).toBeChecked();
    expect(screen.getByRole('heading', { name: 'product' })).toBeVisible();
  });
  it('opens in the flow workspace and shows exact, copyable files in the artifacts view', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    show();
    expect(
      screen.getByRole('dialog', { name: '交付与导出中枢' }),
    ).toBeVisible();
    expect(
      screen.getByRole('tab', { name: '业务流审核', selected: true }),
    ).toBeVisible();
    expect(
      screen.getByRole('navigation', { name: '业务流骨架' }),
    ).toBeVisible();
    expect(
      within(screen.getByRole('region', { name: '采购合同' })).getByRole(
        'button',
        { name: /签署采购协议/ },
      ),
    ).toBeVisible();
    expect(screen.getByRole('region', { name: '契约边界审核' })).toBeVisible();
    expect(
      screen.getByRole('complementary', { name: '场景示例与变更' }),
    ).toBeVisible();
    expect(screen.queryByLabelText('openapi.json 文件内容')).toBeNull();
    expect(screen.queryByLabelText('交付导航')).toBeNull();
    fireEvent.mouseDown(
      screen.getByRole('tab', { name: '原始产物与变更日志' }),
      { button: 0 },
    );
    expect(
      screen.getByRole('button', { name: /OpenAPI 契约/ }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('openapi.json 文件内容').textContent).toBe(
      openapi.content,
    );
    fireEvent.click(screen.getByRole('button', { name: '复制代码' }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(openapi.content),
    );
    fireEvent.click(screen.getByRole('button', { name: /服务拓扑/ }));
    const code = screen.getByLabelText('topology.json 文件内容');
    expect(code.textContent).toBe(topology.content);
    expect(code.querySelector('script')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '复制代码' }));
    expect(writeText).toHaveBeenCalledWith(topology.content);
    expect(await screen.findByText('已复制文件内容')).toBeVisible();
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
      screen.getByRole('tab', { name: '业务流审核', selected: true }),
    ).toBeVisible();
    expect(
      within(screen.getByLabelText('契约边界审核')).getByRole('heading', {
        name: '发起发货',
      }),
    ).toBeVisible();
    fireEvent.mouseDown(
      screen.getByRole('tab', { name: '原始产物与变更日志' }),
      { button: 0 },
    );
    fireEvent.click(screen.getByRole('button', { name: '本次增量变更' }));
    expect(screen.getByText('无契约兼容性变更')).toBeInTheDocument();
    expect(screen.getByText(/保存不会重置差异/)).toBeInTheDocument();
  });

  it('shows partial automatic sync without a manual export action', () => {
    show(controller(), true, false, {
      kind: 'synced',
      directory: '/workspace/delivery',
      synced: 1,
      blocked: 1,
      contexts: [
        {
          contextId: 'context.arbitration',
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
    fireEvent.mouseDown(
      screen.getByRole('tab', { name: '原始产物与变更日志' }),
      { button: 0 },
    );
    expect(screen.getByRole('button', { name: '复制代码' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '本次增量变更' }));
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
    expect(screen.getByText('2 项')).toBeVisible();
    expect(screen.getByText(/检测到磁盘变更/)).toBeVisible();
  });

  it('shows preview errors and allows returning without exporting', async () => {
    const { onClose } = show(
      controller({ stale: true, error: '预览失败', analysis: null }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent('预览失败');
    fireEvent.click(screen.getByRole('button', { name: '返回工作台' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });
});
