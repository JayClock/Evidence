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
    expect(screen.getByText('静态检查通过')).toBeInTheDocument();
    expect(screen.getByText(/^权责履约 \d+$/)).toBeInTheDocument();
  });

  it('opens the real model in simplified mode and reveals timelines when switching to standard', async () => {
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
    expect(
      container.querySelectorAll('[data-fulfillment-group]').length,
    ).toBeGreaterThan(0);
    expect(container.querySelector('[data-timeline]')).toBeNull();
    expect(
      container.querySelectorAll('.react-flow__node[data-id]'),
    ).toHaveLength(document.entities.length);
    fireEvent.click(screen.getByRole('button', { name: '图例说明' }));
    expect(screen.getByText('简化模式仅显示名称与责任角色角标')).toBeVisible();
    fireEvent.change(
      screen.getByRole('option', { name: '标准图' }).closest('select')!,
      { target: { value: 'standard' } },
    );
    expect(container.querySelector('[data-timeline]')).toBeInTheDocument();
    for (const node of container.querySelectorAll(
      '[data-category="evidence"][data-node-shape="interval"]',
    )) {
      expect(node.querySelector('[data-node-shape="interval"]')).not.toBeNull();
    }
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
