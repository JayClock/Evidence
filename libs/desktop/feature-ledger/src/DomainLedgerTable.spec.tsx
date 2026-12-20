import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createDesktopFixture } from '@evidence/desktop-testing';
import { EntityLedgerSheet } from './EntityLedgerSheet';
import { DomainLedgerTable } from './DomainLedgerTable';
import { createDomainGraph, type DiagnosticIndex } from '@evidence/model-core';
import { useEntityLedger } from './useEntityLedger';

const model = createDesktopFixture();
model.rules.push({
  type: 'rule',
  id: 'rule.contract-date',
  label: '合同时间',
  description: '合同签署先于请求',
  kind: 'invariant',
  trigger: {
    event: 'on_emit',
    subjectRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
  },
  contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
  bindings: {
    contract: { ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a' },
    limit: { type: 'timestamp' },
  },
  expression: 'contract.signed_at < limit',
  resultType: 'bool',
});

const renderLedger = (diagnostics: DiagnosticIndex | null = null) => {
  const reveal = vi.fn();
  const Ledger = () => (
    <DomainLedgerTable
      ledger={useEntityLedger(createDomainGraph(model), diagnostics, true, [])}
      selectedNodeId="35f8cb1d-50ea-5a11-a3d0-20b967bfd12a"
      onRevealOnGraph={reveal}
    />
  );
  render(<Ledger />);
  return reveal;
};

const rowFor = (id: string) => {
  const row = document.querySelector<HTMLElement>(`[data-ledger-row="${id}"]`);
  if (row === null) throw new Error(`Missing row for ${id}`);
  return row;
};

describe('DomainLedgerTable', () => {
  // TanStack measures client dimensions after mounting; jsdom has no layout.
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(640);
  });
  afterEach(() => vi.restoreAllMocks());
  it('renders a semantic table with engineering columns, not field editor rows', () => {
    renderLedger();
    fireEvent.click(screen.getByRole('checkbox', { name: /显示技术列/ }));
    const table = screen.getByRole('table', { name: '业务总台账' });
    expect(table).toHaveAttribute('aria-rowcount', '9');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual([
      '业务名称 / 分类',
      '对象编号',
      '英文名',
      '所属上下文',
      '责任方',
      '关联接口',
      '派生字段数',
      '字段数',
      '业务规则',
      '检查结果',
      '操作',
    ]);
    const row = rowFor('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a');
    expect(row).toHaveAttribute('data-selected', 'true');
    expect(row).toHaveTextContent('采购协议');
    expect(row).toHaveTextContent('Procurement Contract');
    expect(
      within(row).getByTitle('e0d0675e-06b3-5915-af89-0107287723fe'),
    ).toHaveTextContent('商品采购');
    expect(row).toHaveTextContent('1 个字段');
    expect(within(row).getByText('合同时间')).toBeVisible();
    expect(
      within(row).getByTitle('合同时间：contract.signed_at < limit'),
    ).toBeVisible();
    expect(row).toHaveTextContent('待检查');
    expect(within(table).queryByRole('textbox')).toBeNull();
  });

  it('shows the business dictionary with diagnostics by default', () => {
    renderLedger();
    const table = screen.getByRole('table', { name: '业务总台账' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['业务名称 / 分类', '所属上下文', '责任方', '检查结果', '操作']);
    expect(table).not.toHaveTextContent(
      /Procurement Contract|evidence\.contract|contract.signed_at/,
    );
  });
  it('combines governance filters with search and explains an empty route view', () => {
    renderLedger();
    const search = screen.getByRole('searchbox', {
      name: '筛选业务对象',
    });
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    const chooseView = (name: string) =>
      fireEvent.mouseDown(screen.getByRole('tab', { name }), { button: 0 });
    chooseView('业务凭证 (3)');
    expect(screen.getAllByRole('rowheader')).toHaveLength(3);
    fireEvent.change(search, { target: { value: 'Procurement Contract' } });
    expect(screen.getAllByRole('rowheader')).toHaveLength(1);
    expect(rowFor('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a')).toBeVisible();
    fireEvent.change(search, { target: { value: '合同时间' } });
    expect(screen.getAllByRole('rowheader')).toHaveLength(1);
    fireEvent.change(search, { target: { value: 'SIGNED_AT <' } });
    expect(screen.getAllByRole('rowheader')).toHaveLength(1);
    expect(rowFor('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a')).toBeInTheDocument();
    chooseView('已绑定接口 (0)');
    expect(screen.getByText('未找到匹配的业务对象。')).toBeVisible();
    fireEvent.change(search, { target: { value: '' } });
    expect(screen.getByText('当前暂无已绑定接口的业务对象。')).toBeVisible();
    chooseView('全部对象 (8)');
    expect(screen.getAllByRole('rowheader')).toHaveLength(8);
  });

  it('exports filtered rows outside the virtual viewport with every CSV column', async () => {
    const document = createDesktopFixture();
    const template = document.entities.find(
      ({ category }) => category === 'participant',
    )!;
    document.entities.push(
      ...Array.from({ length: 64 }, (_, index) => ({
        ...template,
        id: `ledger-object-${index}`,
        key: `thing.ledger-${index}`,
        label: `导出测试 ${index}`,
      })),
    );
    const download = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    const blobs: Blob[] = [];
    vi.stubGlobal(
      'URL',
      Object.assign(class extends URL {}, {
        createObjectURL: (blob: Blob) => {
          blobs.push(blob);
          return 'blob:ledger-virtual';
        },
        revokeObjectURL: vi.fn(),
      }),
    );
    try {
      render(
        <EntityLedgerSheet
          open
          onClose={vi.fn()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          graph={createDomainGraph(document)}
          diagnostics={null}
          projectName="导出测试"
          selectedNodeId={null}
          onRevealOnGraph={vi.fn()}
        />,
      );
      fireEvent.change(screen.getByRole('searchbox'), {
        target: { value: '导出测试' },
      });
      const table = screen.getByRole('table');
      expect(table).toHaveAttribute('aria-rowcount', '65');
      expect(
        within(table).queryByRole('rowheader', { name: /导出测试 63/ }),
      ).toBeNull();
      const button = screen.getByRole('button', { name: '导出 CSV' });
      expect(button).toHaveAccessibleDescription(
        '64 行 · CSV 包含全部 10 列（含技术列）',
      );
      fireEvent.click(button);
      expect(download).toHaveBeenCalledOnce();
      const csv = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(blobs[0]!);
      });
      expect(csv).toContain('"关联接口"');
      expect(csv).toContain('"ledger-object-63"');
      expect(csv.trim().split('\r\n')).toHaveLength(65);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('renders current diagnostics and sends the entity ID to the graph', () => {
    const reveal = renderLedger(
      new Map([
        [
          '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          { severity: 'warn', issues: [] },
        ],
        [
          '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          { severity: 'block', issues: [] },
        ],
      ]),
    );
    const contract = rowFor('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a');
    expect(contract).toHaveTextContent('阻断');
    expect(rowFor('9f790b4d-f91f-59f1-afa0-5408679f49dd')).toHaveTextContent(
      '警告',
    );
    expect(screen.getAllByText('通过')).toHaveLength(6);
    fireEvent.click(
      within(contract).getByRole('button', { name: /在画布定位/ }),
    );
    expect(reveal).toHaveBeenCalledExactlyOnceWith(
      '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    );
  });

  it('keeps the focused action mounted and uses the latest callback after a projection refresh', () => {
    const props = {
      open: true,
      onClose: vi.fn(),
      onCloseAutoFocus: (event: Event) => event.preventDefault(),
      graph: createDomainGraph(model),
      diagnostics: null,
      projectName: '采购',
      selectedNodeId: null,
    };
    const first = vi.fn();
    const latest = vi.fn();
    const sheet = (onSelect: (id: string) => void) => (
      <EntityLedgerSheet
        {...props}
        onRevealOnGraph={vi.fn()}
        renderStoryAction={(id) => (
          <button type="button" onClick={() => onSelect(id)}>
            查看关联故事
          </button>
        )}
      />
    );
    const view = render(sheet(first));
    const id = '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a';
    const action = within(rowFor(id)).getByRole('button', {
      name: '查看关联故事',
    });
    action.focus();
    view.rerender(sheet(latest));
    expect(action).toHaveFocus();
    fireEvent.click(action);
    expect(latest).toHaveBeenCalledExactlyOnceWith(id);
    expect(first).not.toHaveBeenCalled();
  });

  it('preserves category, query and manual column choice while bindings refresh and the sheet reopens', () => {
    const route = {
      entityRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
      method: 'GET',
      path: '/contracts',
    };
    const graph = createDomainGraph(model);
    const props = {
      onClose: vi.fn(),
      onCloseAutoFocus: (event: Event) => event.preventDefault(),
      graph,
      diagnostics: null,
      projectName: '采购',
      selectedNodeId: null,
      onRevealOnGraph: vi.fn(),
    };
    const view = render(<EntityLedgerSheet {...props} open routes={[route]} />);
    fireEvent.mouseDown(screen.getByRole('tab', { name: '已绑定接口 (1)' }), {
      button: 0,
    });
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: '采购协议' },
    });
    fireEvent.click(screen.getByRole('checkbox', { name: '显示技术列' }));
    view.rerender(<EntityLedgerSheet {...props} open={false} />);
    view.rerender(
      <EntityLedgerSheet {...props} open returnRowId={route.entityRef} />,
    );
    expect(screen.getByRole('searchbox')).toHaveValue('采购协议');
    expect(screen.getByRole('checkbox', { name: '显示技术列' })).toBeChecked();
    expect(screen.getByRole('tab', { name: '已绑定接口 (—)' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByText('正在确认接口绑定，当前状态未知。')).toBeVisible();
    expect(screen.getByRole('button', { name: '导出 CSV' })).toBeDisabled();
    view.rerender(
      <EntityLedgerSheet
        {...props}
        open
        routes={[route]}
        returnRowId={route.entityRef}
      />,
    );
    expect(rowFor(route.entityRef)).toHaveFocus();
  });
});
