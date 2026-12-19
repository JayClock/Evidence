import path from 'node:path';

import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';

import { readModelDirectory } from '@evidence/model-io';
import type { DomainModelDocument } from '@evidence/schema';

import { EditorScreen } from './EditorScreen';
import {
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
