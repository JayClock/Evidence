import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { createDomainGraph, type DiagnosticIndex } from '@evidence/model-core';

import {
  filterEntityLedger,
  projectObjectRows,
  type LedgerRoute,
} from './entityLedgerProjection';
import {
  indexGlossaryOccurrences,
  indexGlossaryRoutes,
  projectGlossary,
} from './glossaryProjection';
import { ObjectListView } from './ObjectListView';

const contractId = '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a';
const contextId = 'e0d0675e-06b3-5915-af89-0107287723fe';
const paymentId = '9f790b4d-f91f-59f1-afa0-5408679f49dd';
const model = createDesktopFixture();
model.rules.push({
  type: 'rule',
  id: 'rule.contract-date',
  label: '合同时间',
  description: '合同签署先于请求',
  kind: 'invariant',
  trigger: { event: 'on_emit', subjectRef: contractId },
  contextRef: contextId,
  bindings: {
    contract: { ref: contractId },
    limit: { type: 'timestamp' },
  },
  expression: 'contract.signed_at < limit',
  resultType: 'bool',
});
const graph = createDomainGraph(model);
const glossary = projectGlossary(graph);
const stories = indexGlossaryOccurrences(graph, []);

function projectRows(
  diagnostics: DiagnosticIndex | null = null,
  routes: readonly LedgerRoute[] = [],
) {
  return projectObjectRows(
    graph,
    diagnostics,
    glossary.objects,
    stories,
    indexGlossaryRoutes(routes),
  );
}

const rows = projectRows();
const baseProps = {
  rows,
  projectName: '采购/协议',
  showTechnical: false,
  bindingsKnown: true,
};
const contract = rows.find(({ id }) => id === contractId)!;
const manyRows = Array.from({ length: 65 }, (_, index) => ({
  ...contract,
  id: `object-${index}`,
  label: `导出对象 ${index}`,
  searchTerms: [index === 0 ? '排除对象' : '导出对象'],
}));

const originalScrollTo = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  'scrollTo',
);

function rowFor(id: string) {
  const row = document.querySelector<HTMLElement>(
    `[data-glossary-row="${id}"]`,
  );
  if (!row) throw new Error(`Missing row for ${id}`);
  return row;
}

function readBlob(blob: Blob) {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

describe('ObjectListView', () => {
  beforeEach(() => {
    // jsdom has no layout. Use a short viewport so the later rows are virtualized.
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(220);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(220);
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(
      2504,
    );
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value(this: HTMLElement, { top, left }: ScrollToOptions) {
        const unchanged =
          (top === undefined || top === this.scrollTop) &&
          (left === undefined || left === this.scrollLeft);
        if (unchanged) return;
        if (top !== undefined) this.scrollTop = top;
        if (left !== undefined) this.scrollLeft = left;
        queueMicrotask(() => this.dispatchEvent(new Event('scroll')));
      },
    });
  });

  afterEach(() => {
    if (originalScrollTo) {
      Object.defineProperty(
        HTMLElement.prototype,
        'scrollTo',
        originalScrollTo,
      );
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo');
    }
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('opens the business term from a row and exposes engineering columns only when enabled', () => {
    const onSelect = vi.fn();
    const actions = { onSelect, onRevealOnGraph: vi.fn() };
    const view = render(
      <ObjectListView {...baseProps} {...actions} selectedRowId={contractId} />,
    );
    const table = screen.getByRole('table', { name: '业务对象列表' });
    const columnHeaders = () =>
      within(table)
        .getAllByRole('columnheader')
        .map(({ textContent }) => textContent);
    expect(table).toHaveAttribute('aria-rowcount', '9');
    expect(columnHeaders()).toEqual([
      '业务名称 / 分类',
      '业务边界',
      '责任方',
      '检查结果',
      '操作',
    ]);
    expect(table).not.toHaveTextContent(
      /Procurement Contract|contract.signed_at/,
    );
    expect(rowFor(contractId)).toHaveAttribute('data-selected', 'true');
    fireEvent.click(
      within(rowFor(contractId)).getByRole('button', { name: '采购协议' }),
    );
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(contractId);

    view.rerender(<ObjectListView {...baseProps} {...actions} showTechnical />);
    expect(columnHeaders()).toEqual([
      '业务名称 / 分类',
      '对象编号',
      '英文名',
      '业务边界',
      '责任方',
      '关联接口',
      '派生字段数',
      '字段数',
      '业务不变量',
      '检查结果',
      '操作',
    ]);
    const row = within(rowFor(contractId));
    expect(row.getByText('Procurement Contract')).toBeVisible();
    expect(row.getByTitle(contextId)).toHaveTextContent('商品采购');
    expect(row.getByText('1 个字段')).toBeVisible();
    expect(row.getByText('待检查')).toBeVisible();
    expect(row.getByText('未绑定')).toBeVisible();
    fireEvent.click(row.getByRole('button', { name: /合同时间，业务不变量/ }));
    expect(
      within(
        screen.getByRole('dialog', { name: '业务不变量 采购协议' }),
      ).getByText('contract.signed_at < limit'),
    ).toBeVisible();
  });

  it('exposes all bound routes through a named details control', () => {
    const boundRows = projectRows(null, [
      {
        entityRef: contractId,
        method: 'GET',
        path: '/contracts/{contract_id}/records',
      },
      { entityRef: contractId, method: 'POST', path: '/contracts' },
    ]);
    render(
      <ObjectListView
        {...baseProps}
        rows={boundRows}
        showTechnical
        onSelect={vi.fn()}
        onRevealOnGraph={vi.fn()}
      />,
    );
    const trigger = within(rowFor(contractId)).getByRole('button', {
      name: /关联接口 采购协议（2 项）/,
    });
    fireEvent.click(trigger);
    const routes = within(
      screen.getByRole('dialog', { name: '关联接口 采购协议' }),
    );
    expect(
      routes.getAllByRole('listitem').map(({ textContent }) => textContent),
    ).toEqual(['GET /contracts/{contract_id}/records', 'POST /contracts']);
  });

  it('renders current diagnostics and locates the stable entity ID', () => {
    const onRevealOnGraph = vi.fn();
    const checkedRows = projectRows(
      new Map([
        [paymentId, { severity: 'warn', issues: [] }],
        [contractId, { severity: 'block', issues: [] }],
      ]),
    );
    render(
      <ObjectListView
        {...baseProps}
        rows={checkedRows}
        onSelect={vi.fn()}
        onRevealOnGraph={onRevealOnGraph}
      />,
    );
    expect(rowFor(contractId)).toHaveTextContent('阻断');
    expect(rowFor(paymentId)).toHaveTextContent('警告');
    expect(screen.getAllByText('通过')).toHaveLength(6);
    fireEvent.click(
      within(rowFor(contractId)).getByRole('button', {
        name: '在画布定位 采购协议',
      }),
    );
    expect(onRevealOnGraph).toHaveBeenCalledExactlyOnceWith(contractId);
  });

  it('keeps the focused story action mounted with the latest callback when rows refresh', () => {
    const first = vi.fn();
    const latest = vi.fn();
    const props = { ...baseProps, onSelect: vi.fn(), onRevealOnGraph: vi.fn() };
    const view = render(
      <ObjectListView
        {...props}
        renderStoryAction={(id) => (
          <button type="button" onClick={() => first(id)}>
            查看故事
          </button>
        )}
      />,
    );
    const action = within(rowFor(contractId)).getByRole('button', {
      name: '查看故事',
    });
    action.focus();
    view.rerender(
      <ObjectListView
        {...props}
        showTechnical
        rows={projectRows()}
        renderStoryAction={(id) => (
          <button type="button" onClick={() => latest(id)}>
            查看故事
          </button>
        )}
      />,
    );
    expect(action).toHaveFocus();
    fireEvent.click(action);
    expect(latest).toHaveBeenCalledExactlyOnceWith(contractId);
    expect(first).not.toHaveBeenCalled();
  });

  it('restores the virtual return row and horizontal position after leaving for the canvas', async () => {
    const onRevealOnGraph = vi.fn();
    const onScrollPositionChange = vi.fn();
    const props = {
      ...baseProps,
      rows: manyRows,
      showTechnical: true,
      onSelect: vi.fn(),
      onRevealOnGraph,
      onScrollPositionChange,
    };
    const list = render(<ObjectListView {...props} />);
    const scroller = screen.getByRole('region', { name: '业务对象列表' });
    expect(
      within(scroller).queryByRole('rowheader', { name: /导出对象 64/ }),
    ).toBeNull();
    scroller.scrollTo({ top: 2280, left: 180 });
    const last = await within(scroller).findByRole('rowheader', {
      name: /导出对象 64/,
    });
    fireEvent.click(
      within(last.closest('tr')!).getByRole('button', {
        name: '在画布定位 导出对象 64',
      }),
    );
    expect(onRevealOnGraph).toHaveBeenCalledExactlyOnceWith('object-64');
    expect(onScrollPositionChange).toHaveBeenLastCalledWith({
      top: 2280,
      left: 180,
    });
    list.unmount();

    render(
      <ObjectListView
        {...props}
        focusedRowId="object-64"
        scrollPosition={{ top: 2280, left: 180 }}
      />,
    );
    await waitFor(() => expect(rowFor('object-64')).toHaveFocus());
    expect(rowFor('object-64')).toHaveAttribute('aria-rowindex', '66');
    const restored = screen.getByRole('region', { name: '业务对象列表' });
    expect(restored.scrollTop).toBe(2284);
    expect(restored.scrollLeft).toBe(180);
  });

  it('scrolls to the return row when it is outside the stored viewport', async () => {
    render(
      <ObjectListView
        {...baseProps}
        rows={manyRows}
        focusedRowId="object-64"
        scrollPosition={{ top: 38, left: 0 }}
        onSelect={vi.fn()}
        onRevealOnGraph={vi.fn()}
      />,
    );
    await waitFor(() => expect(rowFor('object-64')).toHaveFocus());
    expect(screen.getByRole('region', { name: '业务对象列表' }).scrollTop).toBe(
      2284,
    );
  });

  it('waits for pending bindings before reporting a missing return row', () => {
    const onMissingFocusedRow = vi.fn();
    const props = {
      ...baseProps,
      onSelect: vi.fn(),
      onRevealOnGraph: vi.fn(),
      onMissingFocusedRow,
      focusedRowId: contractId,
      rows: [],
    };
    const view = render(
      <ObjectListView {...props} bindingsKnown={false} emptyMessage={null} />,
    );
    expect(screen.getByRole('button', { name: '导出 CSV' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(
      '正在确认接口绑定，当前状态未知。',
    );
    expect(screen.queryByText(/未找到匹配/)).toBeNull();
    expect(onMissingFocusedRow).not.toHaveBeenCalled();

    view.rerender(
      <ObjectListView
        {...props}
        emptyMessage="当前暂无已绑定接口的业务对象。"
      />,
    );
    expect(screen.getByText('当前暂无已绑定接口的业务对象。')).toBeVisible();
    expect(
      screen.getByText('原对象已移除或不在当前筛选结果中。'),
    ).toBeVisible();
    expect(onMissingFocusedRow).toHaveBeenCalledOnce();
  });

  it('exports all filtered rows with hidden engineering columns after scrolling to the last row', async () => {
    const filtered = filterEntityLedger(manyRows, 'evidence', '导出对象');
    const create = vi.fn((_blob: Blob) => 'blob:object-list');
    const revoke = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.download).toBe('采购-协议-ledger-2026-11-19.csv');
      });
    vi.stubGlobal(
      'URL',
      Object.assign(class extends URL {}, {
        createObjectURL: create,
        revokeObjectURL: revoke,
      }),
    );
    render(
      <ObjectListView
        {...baseProps}
        rows={filtered}
        onSelect={vi.fn()}
        onRevealOnGraph={vi.fn()}
      />,
    );
    const table = screen.getByRole('table', { name: '业务对象列表' });
    screen
      .getByRole('region', { name: '业务对象列表' })
      .scrollTo({ top: 2246 });
    await within(table).findByRole('rowheader', { name: /导出对象 64/ });
    expect(
      within(table).queryByRole('button', { name: '导出对象 1' }),
    ).toBeNull();
    expect(
      within(table).queryByRole('columnheader', { name: '关联接口' }),
    ).toBeNull();
    const button = screen.getByRole('button', { name: '导出 CSV' });
    expect(button).toHaveAccessibleDescription(
      '64 行 · CSV 包含全部 10 列（含技术列）',
    );

    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date('2026-11-19T12:00:00Z'));
    fireEvent.click(button);
    expect(click).toHaveBeenCalledOnce();
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:object-list');
    vi.useRealTimers();

    const blob = create.mock.calls[0][0];
    const bytes = new Uint8Array(await readBlob(blob));
    expect([...bytes.slice(0, 3)]).toEqual([239, 187, 191]);
    const csv = new TextDecoder().decode(bytes);
    expect(csv.trim().split('\r\n')).toHaveLength(65);
    expect(csv).not.toContain('"object-0"');
    expect(csv).toContain('"object-1"');
    expect(csv).toContain('"object-64"');
    expect(csv).toContain('"关联接口"');
  });

  it('blocks an empty export and reports a failed download without discarding filtered rows', () => {
    const create = vi.fn(() => {
      throw new Error('Failed to create object URL');
    });
    vi.stubGlobal(
      'URL',
      Object.assign(class extends URL {}, { createObjectURL: create }),
    );
    const props = { ...baseProps, onSelect: vi.fn(), onRevealOnGraph: vi.fn() };
    const view = render(<ObjectListView {...props} rows={[]} />);
    const button = screen.getByRole('button', { name: '导出 CSV' });
    fireEvent.click(button);
    expect(button).toBeDisabled();
    expect(create).not.toHaveBeenCalled();

    const filtered = filterEntityLedger(rows, 'evidence', 'SIGNED_AT <');
    view.rerender(<ObjectListView {...props} rows={filtered} />);
    fireEvent.click(button);
    expect(screen.getByText('无法导出业务对象 CSV，请重试。')).toBeVisible();
    expect(rowFor(contractId)).toBeVisible();
    expect(screen.getAllByRole('rowheader')).toHaveLength(1);
  });
});
