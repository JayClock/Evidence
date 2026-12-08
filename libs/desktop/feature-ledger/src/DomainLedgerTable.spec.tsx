import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DiagnosticIndex } from '@evidence-poc/evidence-agent-sensors/browser';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import { DomainLedgerTable } from './DomainLedgerTable';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';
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
      ledger={useEntityLedger(createDomainGraph(model), diagnostics, true)}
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
      '条款依据',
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
    ).toEqual([
      '业务名称 / 分类',
      '所属上下文',
      '责任方',
      '条款依据',
      '检查结果',
      '操作',
    ]);
    expect(table).not.toHaveTextContent(
      /Procurement Contract|evidence\.contract|contract.signed_at/,
    );
  });
  it('combines governance filters with search and explains an empty route view', () => {
    renderLedger();
    const search = screen.getByRole('searchbox', {
      name: '筛选业务对象',
    });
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
    chooseView('待补齐来源 (8)');
    expect(rowFor('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a')).toBeVisible();
    chooseView('已绑定接口 (0)');
    expect(screen.getByText('未找到匹配的业务对象。')).toBeVisible();
    fireEvent.change(search, { target: { value: '' } });
    expect(screen.getByText('当前暂无已绑定接口的业务对象。')).toBeVisible();
    chooseView('全部对象 (8)');
    expect(screen.getAllByRole('rowheader')).toHaveLength(8);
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
});
