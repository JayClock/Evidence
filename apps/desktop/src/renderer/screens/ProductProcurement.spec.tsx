import path from 'node:path';
import { useState, type ComponentProps } from 'react';
import { chooseOption } from '@evidence/desktop-testing/select';
import { createModelSession } from '@evidence/model-session';

import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { assert, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  loadModel,
  bindStoryFlowsToRoutes,
  buildProjection,
  projectCandidateReviewRoutes,
} from '@evidence/api';
import { DeliverySheet } from '@evidence/desktop-feature-delivery';
import { liveDeliveryPreview } from '@evidence/desktop-testing/liveDelivery';
import { readModelDirectory } from '@evidence/model-io';
import type { DomainModelDocument } from '@evidence/schema';

import { procurementReviewRoot } from '../../../tests/fixtures/storyLensCutover';
import { EditorScreen } from './EditorScreen';
import {
  editorClientForTest,
  installDesktopApi,
  projectSummary,
} from '@evidence/desktop-testing/desktopApi';

const FIXTURE_ROOT = path.resolve(
  import.meta.dirname,
  // src/renderer/screens → workspace root
  '../../../../../libs/evidence-schema/tests/fixtures/product-procurement',
);

let document: DomainModelDocument;

beforeAll(async () => {
  const parsed = await readModelDirectory(FIXTURE_ROOT);

  document = parsed.document;
});

const contextCount = () =>
  document.entities.filter((entity) => entity.category === 'context').length;

describe('EditorScreen with product-procurement', () => {
  it('renders every modeled object and context of the fixture', async () => {
    installDesktopApi({
      openResult: {
        success: true,
        project: projectSummary({ name: document.manifest.name }),
        document,
        issues: [],
      },
    });

    const { container } = render(
      <EditorScreen rootPath="/models/product-procurement" />,
    );

    expect(await screen.findByText(document.manifest.name)).toBeInTheDocument();
    await waitFor(() =>
      expect(container.querySelectorAll('[data-context-id]')).toHaveLength(
        contextCount(),
      ),
    );
    expect(container.querySelectorAll('[data-node-id]')).toHaveLength(
      document.entities.length - contextCount(),
    );
    expect(screen.queryByText('已保存')).not.toBeInTheDocument();
  });

  it('shows the request window and reference cardinality while keeping the companion graph geometry', async () => {
    installDesktopApi({
      openResult: {
        success: true,
        project: projectSummary({ name: document.manifest.name }),
        document,
        issues: [],
      },
    });

    const { container } = render(
      <EditorScreen rootPath="/models/product-procurement" />,
    );

    await screen.findByText(document.manifest.name);

    await waitFor(() =>
      expect(container.querySelectorAll('[data-context-id]')).toHaveLength(
        contextCount(),
      ),
    );
    expect(
      container.querySelector('[data-canvas-mode="simplified"]'),
    ).toBeInTheDocument();
    const requestWindow =
      '[data-node-id="3010ffdf-64e4-54fa-92fc-6a66f945b326"] [data-node-shape="interval"]';
    const cardinalities =
      '[data-cardinality-edge="relation.delivery-request-precedes-confirmation"]';
    expect(container.querySelector(requestWindow)).toBeVisible();
    expect(container.querySelectorAll(cardinalities)).toHaveLength(0);
    expect(
      container.querySelectorAll('.react-flow__node[data-id]'),
    ).toHaveLength(document.entities.length);
    fireEvent.click(screen.getByRole('button', { name: '图例说明' }));
    expect(screen.getByText('跨上下文关联')).toBeVisible();
    fireEvent.click(screen.getByRole('radio', { name: '工程视角' }));
    expect(container.querySelector(requestWindow)).toHaveAttribute(
      'data-start-attribute',
      'started_at',
    );
    expect(container.querySelectorAll(cardinalities)).toHaveLength(0);
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(screen.getByRole('button', { name: '故事工具' })).toBeVisible();
  });

  it('shows selection actions for a canvas node without a drawer', async () => {
    installDesktopApi({
      openResult: {
        success: true,
        project: projectSummary({ name: document.manifest.name }),
        document,
        issues: [],
      },
    });

    const { container } = render(
      <EditorScreen rootPath="/models/product-procurement" />,
    );

    await screen.findByText(document.manifest.name);

    await waitFor(() =>
      expect(
        container.querySelector(
          '[data-node-id="25cc1ca8-aa76-5b05-9b4f-cc85b10747f4"]',
        ),
      ).not.toBeNull(),
    );
    const contract = container.querySelector(
      '[data-node-id="25cc1ca8-aa76-5b05-9b4f-cc85b10747f4"]',
    ) as HTMLElement;

    fireEvent.click(contract);
    fireEvent.keyDown(window, { key: 'D', shiftKey: true });
    const actions = within(screen.getByRole('group', { name: '对象操作' }));
    expect(actions.getByText('商品采购协议')).toBeVisible();
    expect(
      actions.getByRole('button', { name: '重命名对象名称' }),
    ).toBeEnabled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('DeliverySheet with the procurement review fixture', () => {
  async function procurementHub() {
    const { index, diagnostics } = await loadModel(
      path.join(procurementReviewRoot, '.evidence/model'),
    );
    assert(index, JSON.stringify(diagnostics));
    const { projection } = buildProjection({ index });
    const routes = projectCandidateReviewRoutes(index.graph, projection);
    const storyFlows = bindStoryFlowsToRoutes(index.document, routes).map(
      ({ steps, ...flow }) => ({
        ...flow,
        steps: steps.map(({ route, ...step }) => ({
          ...step,
          routeId: route?.id ?? null,
        })),
      }),
    );
    return {
      loading: false,
      stale: false,
      error: null,
      session: editorClientForTest(
        createModelSession({ document: index.document }),
      ),
      analysis: {
        ...liveDeliveryPreview(),
        openapi: projection.openapi,
        candidateRoutes: routes,
        reviewRoutes: routes,
        storyFlows,
      },
    };
  }

  it('uses the latest editor story on first open and preserves independent filters on reopen', async () => {
    const hub = await procurementHub();
    function Harness({
      open,
      initialStoryId,
    }: {
      open: boolean;
      initialStoryId: string | null;
    }) {
      const [tab, setTab] =
        useState<ComponentProps<typeof DeliverySheet>['tab']>('openapi');
      return (
        <DeliverySheet
          open={open}
          initialStoryId={initialStoryId}
          hub={hub}
          tab={tab}
          onTabChange={setTab}
          onOpenChange={vi.fn()}
          pendingPersistence={false}
          externalChange={false}
        />
      );
    }
    const sheet = (open: boolean, initialStoryId: string | null = null) => (
      <Harness open={open} initialStoryId={initialStoryId} />
    );
    const { rerender } = render(sheet(false));
    rerender(sheet(false, 'direct-order'));
    expect(screen.queryByRole('dialog', { name: '交付中心' })).toBeNull();

    rerender(sheet(true, 'direct-order'));
    const contractStory = () =>
      screen.getByRole('combobox', { name: '筛选故事' });
    const contractList = () => within(screen.getByLabelText('契约列表'));
    const acceptanceFlow = () =>
      screen.getByRole('combobox', { name: '验收流程' });
    const openTab = (name: string) =>
      fireEvent.mouseDown(screen.getByRole('tab', { name }), { button: 0 });
    expect(screen.getByRole('radio', { name: '按故事' })).toBeChecked();
    expect(contractStory()).toHaveTextContent(/^直接签约$/);
    expect(screen.getByRole('region', { name: '契约来源' })).toHaveTextContent(
      '订单总价 = 3 件 × ¥15.00 = ¥45.00',
    );
    expect(
      contractList().getByRole('button', { name: /direct-order#sign/ }),
    ).toBeVisible();
    expect(
      contractList().queryByRole('button', {
        name: /order-from-quotation#sign/,
      }),
    ).toBeNull();
    chooseOption(contractStory(), '经询价报价签约');

    openTab('Bruno 黑盒验收');
    expect(acceptanceFlow()).toHaveTextContent(/^直接签约$/);
    chooseOption(acceptanceFlow(), '全部流程');
    openTab('OpenAPI 3.1 契约');
    expect(contractStory()).toHaveTextContent(/^经询价报价签约$/);

    rerender(sheet(false, 'direct-order'));
    expect(screen.queryByRole('dialog', { name: '交付中心' })).toBeNull();
    rerender(sheet(true, 'direct-order'));
    expect(screen.getByRole('radio', { name: '按故事' })).toBeChecked();
    expect(contractStory()).toHaveTextContent(/^经询价报价签约$/);
    expect(
      contractList().getByRole('button', { name: /order-from-quotation#sign/ }),
    ).toBeVisible();
    expect(
      contractList().queryByRole('button', { name: /direct-order#sign/ }),
    ).toBeNull();
    openTab('Bruno 黑盒验收');
    expect(acceptanceFlow()).toHaveTextContent(/^全部流程$/);
  });

  it('uses both procurement payment instances and copies the full projected contract', async () => {
    const hub = await procurementHub();
    const { storyFlows, reviewRoutes: routes, openapi } = hub.analysis;
    const direct = storyFlows
      .find(({ storyId }) => storyId === 'direct-order')
      ?.steps.find(({ ref }) => ref === 'direct-order#pay');
    const quote = storyFlows
      .find(({ storyId }) => storyId === 'order-from-quotation')
      ?.steps.find(({ ref }) => ref === 'order-from-quotation#pay');
    assert(direct && quote, 'Expected both purchase payment steps');
    expect([direct.sequence, quote.sequence]).toEqual([3, 5]);
    expect(direct.routeId).toBeTruthy();
    expect(quote.routeId).toBe(direct.routeId);
    const route = routes.find(({ id }) => id === direct.routeId);
    assert(route, 'Expected the shared payment route');
    expect(route.method).toBe('POST');
    const operation = openapi.paths[route.path]?.post;
    const namedExamples = Object.values(
      operation?.responses?.[String(direct.expectedStatus)]?.content?.[
        'application/hal+json'
      ]?.examples ?? {},
    ).map((example) => {
      if (
        !example ||
        typeof example !== 'object' ||
        !('$ref' in example) ||
        typeof example.$ref !== 'string'
      )
        return example;
      const name = example.$ref.split('/').at(-1);
      return name && openapi.components.examples[name];
    });
    expect(namedExamples).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          summary: 'direct-order#pay',
          value: expect.objectContaining({ paid_minor: 4500 }),
        }),
        expect.objectContaining({
          summary: 'order-from-quotation#pay',
          value: expect.objectContaining({ paid_minor: 15000 }),
        }),
      ]),
    );
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    try {
      render(
        <DeliverySheet
          open
          tab="openapi"
          onOpenChange={vi.fn()}
          onTabChange={vi.fn()}
          hub={hub}
          pendingPersistence={false}
          externalChange={false}
          openTarget={{ routeId: route.id }}
        />,
      );
      expect(
        screen.getAllByRole('button', {
          name: `${route.method} ${route.path}`,
        }),
      ).toHaveLength(1);
      const calls = within(screen.getByRole('region', { name: '调用实例' }));
      fireEvent.click(calls.getByRole('button', { name: /direct-order#pay/ }));
      const summary = screen.getByLabelText('调用字段');
      expect(summary).toHaveTextContent('¥45.00');
      expect(summary).toHaveTextContent('direct-order-payment-trace');
      expect(screen.getByLabelText('请求体')).toHaveTextContent(
        'direct-order-payment-trace',
      );
      expect(screen.getByLabelText('HAL 响应体')).toHaveTextContent('4500');
      fireEvent.click(
        calls.getByRole('button', { name: /order-from-quotation#pay/ }),
      );
      expect(screen.getByLabelText('请求体')).toHaveTextContent(
        'order-from-quotation-payment-trace',
      );
      expect(screen.getByLabelText('HAL 响应体')).toHaveTextContent('15000');
      expect(summary).toHaveTextContent('¥150.00');
      expect(summary).toHaveTextContent('order-from-quotation-payment-trace');
      expect(summary).not.toHaveTextContent('direct-order-payment-trace');
      fireEvent.change(screen.getByRole('searchbox', { name: '搜索契约' }), {
        target: { value: 'POST paid_minor 渠道支付凭证编号' },
      });
      expect(screen.getByLabelText('HAL 响应体')).toHaveTextContent('15000');
      fireEvent.click(screen.getByRole('button', { name: '复制 OpenAPI' }));
      await waitFor(() =>
        expect(writeText).toHaveBeenCalledExactlyOnceWith(
          JSON.stringify(openapi, null, 2),
        ),
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
