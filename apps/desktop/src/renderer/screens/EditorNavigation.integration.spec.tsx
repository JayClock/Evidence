import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { EditorScreen } from './EditorScreen';
import {
  closeWorkbenchDialog,
  readyCanvas,
  readyProject,
  selectWorkbenchTab,
} from '../../../tests/editorScreenFixture';

describe('EditorScreen stage navigation', () => {
  // The ledger is virtualised; jsdom reports a zero-height viewport and would
  // render none of its rows.
  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      value: 640,
    });
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      value: 1200,
    });
  });

  afterAll(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
    Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
  });

  it('opens the engineering ledger above the same canvas', async () => {
    const api = readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    const viewport = container.querySelector('[data-region="canvas-viewport"]');
    fireEvent.click(screen.getByRole('radio', { name: '工程视角' }));
    selectWorkbenchTab('健康 & 台账');
    fireEvent.click(screen.getByRole('button', { name: '打开总台账' }));
    expect(await screen.findByLabelText('业务总台账')).toBeVisible();
    expect(
      screen.getByRole('tab', { name: '全部对象 (8)', selected: true }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: '导出 CSV' })).toBeEnabled();
    expect(container.querySelector('[data-region="canvas-viewport"]')).toBe(
      viewport,
    );
    closeWorkbenchDialog('实体总台账');
    expect(screen.queryByLabelText('业务总台账')).toBeNull();
    expect(await readyCanvas()).toBeVisible();
    expect(api.calls.persistence).toHaveLength(0);
  });

  it('resets the zoom with Cmd+0 and fits the model with Shift+1', async () => {
    readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    // React Flow keeps the pan/zoom transform on its viewport element.
    const world = () =>
      container.querySelector('.react-flow__viewport') as HTMLElement;

    fireEvent.keyDown(window, { key: '0', metaKey: true });
    await waitFor(() => expect(world().style.transform).toContain('scale(1)'));

    const reset = world().style.transform;
    fireEvent.keyDown(window, { code: 'Digit1', shiftKey: true });
    await waitFor(() => expect(world().style.transform).not.toBe(reset));
  });

  it('removes the outline and split controls and their old shortcuts', async () => {
    readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();

    expect(screen.queryByRole('button', { name: '业务结构' })).toBeNull();
    expect(screen.queryByRole('button', { name: /分屏/ })).toBeNull();
    fireEvent.keyDown(window, { key: 'b', metaKey: true });
    fireEvent.keyDown(window, { key: 'f', metaKey: true });
    fireEvent.keyDown(window, { key: 'v' });
    for (const code of ['Digit3', 'Digit4', 'Digit5']) {
      fireEvent.keyDown(window, { code, altKey: true });
    }

    expect(screen.queryByLabelText('搜索业务对象')).toBeNull();
    expect(screen.queryByRole('dialog', { name: '快速命令' })).toBeNull();
    expect(screen.queryByLabelText('业务总台账')).toBeNull();
    expect(screen.queryByLabelText('副视口')).toBeNull();
    expect(
      container.querySelectorAll('[data-region="canvas-viewport"]'),
    ).toHaveLength(1);
  });

  it('opens diagnostics in the context panel and toggles flow navigation with Mod+B', async () => {
    readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: '2', metaKey: true });
    const context = screen.getByRole('complementary', { name: '上下文面板' });
    expect(context).toContainElement(
      await screen.findByLabelText('模型检查结果'),
    );
    fireEvent.keyDown(window, { key: 'b', metaKey: true });
    expect(screen.queryByRole('complementary', { name: '业务流' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '展开流程导航' }));
    expect(screen.getByRole('complementary', { name: '业务流' })).toBeVisible();
  });

  it('exports just the filtered ledger rows through the engineering toolbar', async () => {
    readyProject();
    render(<EditorScreen rootPath="/models/procurement" />);
    await readyCanvas();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    const exportButton = screen.getByRole('button', { name: '导出 CSV' });
    const search = screen.getByRole('searchbox', {
      name: '筛选业务对象',
    });
    fireEvent.change(search, { target: { value: 'non-existing-entity' } });
    expect(exportButton).toBeDisabled();
    fireEvent.change(search, {
      target: { value: '9f790b4d-f91f-59f1-afa0-5408679f49dd' },
    });

    const blobs: Blob[] = [];
    const createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return 'blob:ledger-test';
    });
    vi.stubGlobal(
      'URL',
      Object.assign(class extends URL {}, {
        createObjectURL,
        revokeObjectURL: vi.fn(),
      }),
    );
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    try {
      fireEvent.click(exportButton);
      expect(click).toHaveBeenCalledOnce();
      const [blob] = blobs;
      if (blob === undefined) throw new Error('Missing CSV Blob');
      const csv = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(blob);
      });
      expect(csv).toContain('"9f790b4d-f91f-59f1-afa0-5408679f49dd"');
      expect(csv).not.toContain('"35f8cb1d-50ea-5a11-a3d0-20b967bfd12a"');
      expect(csv.trim().split('\r\n')).toHaveLength(2);
    } finally {
      click.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('walks from a ledger row back to the same object on the canvas', async () => {
    readyProject();
    const { container } = render(
      <EditorScreen rootPath="/models/procurement" />,
    );
    await readyCanvas();
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    await screen.findByLabelText('业务总台账');

    fireEvent.click(screen.getByLabelText('在画布定位 采购协议'));

    await waitFor(() =>
      expect(
        container.querySelector('[data-region="canvas-viewport"]'),
      ).not.toBeNull(),
    );
    expect(screen.queryByRole('dialog', { name: '实体总台账' })).toBeNull();
    expect(screen.getByRole('button', { name: /^采购协议（/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});
