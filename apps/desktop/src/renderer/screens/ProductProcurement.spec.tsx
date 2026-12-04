import { buildDeliveryRoutes } from '@evidence-poc/evidence-api/delivery';
import path from 'node:path';

import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { readModelDirectory } from '@evidence-poc/evidence-model-io';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';

import { EditorScreen } from './EditorScreen';
import { livePreviewOf } from '../../main/deliveryProjection';
import {
  installDesktopApi,
  projectSummary,
} from '@evidence-poc/desktop-testing/desktopApi';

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
    expect(screen.getByText('基础检查通过')).toBeVisible();
    expect(screen.getByText(/^权责履约 \d+$/)).toBeInTheDocument();
  });

  it('shows the request window and reference cardinality when switching to standard density', async () => {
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
    fireEvent.click(screen.getByRole('button', { name: '画布工程透视' }));
    expect(container.querySelector(requestWindow)).toHaveAttribute(
      'data-start-attribute',
      'started_at',
    );
    expect(container.querySelectorAll(cardinalities)).toHaveLength(2);
    expect(screen.getByRole('button', { name: '工程图例' })).toBeVisible();
  });

  it('uses the live delivery projection for service boundaries, signing and compact route badges', async () => {
    const api = installDesktopApi({
      openResult: {
        success: true,
        project: projectSummary({ name: document.manifest.name }),
        document,
        issues: [],
      },
    });
    vi.spyOn(api.projects, 'deliveryLivePreview').mockImplementation(
      async (input) => ({
        success: true,
        analysis: await livePreviewOf(input, {
          schemaVersion: '1.0',
          selectedOptionalRouteIds: buildDeliveryRoutes(input.document).map(
            (route) => route.id,
          ),
        }),
      }),
    );
    const { container } = render(
      <EditorScreen rootPath="/models/product-procurement" />,
    );
    const toggle = await screen.findByRole('button', { name: '画布工程透视' });
    expect(container.querySelector('[data-architecture-routes]')).toBeNull();
    fireEvent.click(toggle);
    expect(
      container.querySelector('[data-architecture-edge="async_wait"]'),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        container.querySelector('[data-context-kind="channel"]'),
      ).toBeInTheDocument();
      expect(
        container.querySelector('[data-architecture-edge="sync_sign"]'),
      ).toBeInTheDocument();
      expect(
        container.querySelector('[data-architecture-routes="compact"]'),
      ).toHaveTextContent(/GET|POST/);
    });
    expect(
      container.querySelector('[data-evolution-tier="core_skeleton"]'),
    ).toBeInTheDocument();
    expect(container.querySelector('[data-architecture-routes]')).toBeVisible();
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('opens the inspector for a canvas node', async () => {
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
    const summary = within(screen.getByRole('region', { name: '对象摘要' }));
    expect(summary.getByText('合同')).toBeVisible();
    expect(summary.getByText('商品采购协议上下文')).toBeVisible();
    expect(summary.getByRole('textbox', { name: '业务名称' })).toHaveValue(
      '商品采购协议',
    );
    const tabs = within(screen.getByRole('tablist', { name: '对象详情分区' }));
    expect(tabs.getAllByRole('tab')).toHaveLength(2);
    expect(
      tabs.getByRole('tab', { name: '业务与权责', selected: true }),
    ).toBeVisible();
    expect(tabs.getByRole('tab', { name: '规则与字段' })).toBeVisible();
  });
});
