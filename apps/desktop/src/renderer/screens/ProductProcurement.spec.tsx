import { chooseOption } from '@evidence-poc/desktop-testing/select';
import path from 'node:path';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';

import { readModelDirectory } from '@evidence-poc/evidence-model-io';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';

import { EditorScreen } from './EditorScreen';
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
      '[data-edge-id="relation.delivery-request-precedes-confirmation"] [data-cardinality-end]';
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
    expect(container.querySelector('[data-api-route]')).toBeNull();
    fireEvent.keyDown(screen.getByRole('button', { name: '更多画布工具' }), {
      key: 'ArrowDown',
    });
    fireEvent.click(screen.getByRole('menuitem', { name: '显示关联接口' }));
    expect(container.querySelector('[data-api-route]')).toBeInTheDocument();
    chooseOption(screen.getByLabelText('密度'), '简化图');
    expect(container.querySelector('[data-api-route]')).toBeNull();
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
