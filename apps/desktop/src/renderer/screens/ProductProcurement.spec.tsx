import { chooseOption } from '@evidence-poc/desktop-testing/select';
import path from 'node:path';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
    expect(screen.getByText('基础检查通过')).toBeInTheDocument();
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
      '[data-node-id="request.delivery"] [data-node-shape="interval"]';
    const cardinalities =
      '[data-cardinality-edge="relation.delivery-request-precedes-confirmation"]';
    expect(container.querySelector(requestWindow)).toBeNull();
    expect(container.querySelectorAll(cardinalities)).toHaveLength(0);
    expect(
      container.querySelectorAll('.react-flow__node[data-id]'),
    ).toHaveLength(document.entities.length);
    fireEvent.click(screen.getByRole('button', { name: '图例说明' }));
    expect(screen.getByText('跨上下文关联')).toBeVisible();
    chooseOption(screen.getByLabelText('密度'), '标准图');
    expect(container.querySelector(requestWindow)).toHaveAttribute(
      'data-start-attribute',
      'started_at',
    );
    expect(container.querySelectorAll(cardinalities)).toHaveLength(2);
    expect(screen.getByText('跨上下文关联（有数量）')).toBeVisible();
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
        analysis: await livePreviewOf(input),
      }),
    );
    const { container } = render(
      <EditorScreen rootPath="/models/product-procurement" />,
    );
    const layers = await screen.findByRole('combobox', { name: '图层' });
    const geometry = () =>
      [
        ...container.querySelectorAll<HTMLElement>(
          '.react-flow__node[data-id]',
        ),
      ].map((node) => [
        node.getAttribute('data-id'),
        node.style.transform,
        node.style.width,
        node.style.height,
      ]);
    const original = geometry();
    const route = container
      .querySelector(
        '[data-edge-line="relation.delivery-request-precedes-confirmation"]',
      )
      ?.getAttribute('points');
    expect(original.length).toBe(document.entities.length);
    expect(container.querySelector('[data-architecture-routes]')).toBeNull();
    chooseOption(layers, '弹性与服务');
    expect(
      container.querySelector('[data-architecture-edge="async_wait"]'),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        container.querySelector('[data-service-kind="channel"]'),
      ).toBeInTheDocument();
      expect(
        container.querySelector('[data-architecture-edge="sync_sign"]'),
      ).toBeInTheDocument();
      expect(
        container.querySelector('[data-architecture-routes="compact"]'),
      ).toHaveTextContent(/GET|POST/);
    });
    expect(geometry()).toEqual(original);
    expect(
      container.querySelector(
        '[data-edge-line="relation.delivery-request-precedes-confirmation"]',
      ),
    ).toHaveAttribute('points', route);
    chooseOption(layers, '变化与演化');
    expect(
      container.querySelector('[data-evolution-tier="core_skeleton"]'),
    ).toBeInTheDocument();
    expect(container.querySelector('[data-architecture-routes]')).toBeNull();
    expect(geometry()).toEqual(original);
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
          '[data-node-id="contract.product-procurement"]',
        ),
      ).not.toBeNull(),
    );
    const contract = container.querySelector(
      '[data-node-id="contract.product-procurement"]',
    ) as HTMLElement;

    fireEvent.click(contract);

    expect(
      screen.getAllByText('contract.product-procurement').length,
    ).toBeGreaterThan(0);
    expect(screen.getByText('责任锚定')).toBeInTheDocument();
  });
});
