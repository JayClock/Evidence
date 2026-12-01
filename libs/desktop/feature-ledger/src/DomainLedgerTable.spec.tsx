import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DiagnosticIndex } from '@evidence-poc/desktop-feature-canvas';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import { DomainLedgerTable } from './DomainLedgerTable';
import { useEntityLedger } from './useEntityLedger';

const model = createDesktopFixture();
model.rules.push({
  type: 'rule',
  id: 'rule.contract-date',
  label: '合同时间',
  description: '合同签署先于请求',
  kind: 'invariant',
  contextRef: 'context.procurement',
  bindings: {
    contract: { ref: 'evidence.contract' },
    limit: { type: 'timestamp' },
  },
  expression: 'contract.signed_at < limit',
  resultType: 'bool',
});

const renderLedger = (
  diagnostics: DiagnosticIndex | null = null,
  devMode = true,
) => {
  const reveal = vi.fn();
  const Ledger = () => (
    <DomainLedgerTable
      devMode={devMode}
      ledger={useEntityLedger(model, diagnostics, true)}
      selectedNodeId="evidence.contract"
      onRevealOnGraph={reveal}
    />
  );
  render(<Ledger />);
  return reveal;
};

const rowFor = (id: string) => {
  const row = screen.getByRole('rowheader', { name: id }).closest('tr');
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
    const table = screen.getByRole('table', { name: '业务对象与检查结果' });
    expect(table).toHaveAttribute('aria-rowcount', '9');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual([
      '对象编号',
      '英文名',
      '业务名称 / 分类',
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
    const row = rowFor('evidence.contract');
    expect(row).toHaveAttribute('data-selected', 'true');
    expect(row).toHaveTextContent('采购协议');
    expect(row).toHaveTextContent('Procurement Contract');
    expect(within(row).getByTitle('context.procurement')).toHaveTextContent(
      '商品采购',
    );
    expect(row).toHaveTextContent('1 个字段');
    expect(within(row).getByText('合同时间')).toBeVisible();
    expect(
      within(row).getByTitle('合同时间：contract.signed_at < limit'),
    ).toBeVisible();
    expect(row).toHaveTextContent('待检查');
    expect(within(table).queryByRole('textbox')).toBeNull();
  });

  it('shows the business dictionary without identifiers, rule expressions or diagnostics', () => {
    renderLedger(null, false);
    const table = screen.getByRole('table', { name: '业务字典' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['业务名称 / 分类', '所属上下文', '责任方', '条款依据', '操作']);
    expect(table).not.toHaveTextContent(
      /Procurement Contract|evidence\.contract|contract.signed_at/,
    );
  });
  it('combines category counts and CEL filtering and explains the Thread empty state', () => {
    renderLedger();
    const search = screen.getByRole('searchbox', {
      name: '搜索业务对象或规则',
    });
    fireEvent.click(screen.getByRole('radio', { name: '凭证 (3)' }));
    expect(screen.getAllByRole('rowheader')).toHaveLength(3);
    fireEvent.change(search, { target: { value: 'Procurement Contract' } });
    expect(screen.getAllByRole('rowheader')).toHaveLength(1);
    expect(rowFor('evidence.contract')).toBeVisible();
    fireEvent.change(search, { target: { value: '合同时间' } });
    expect(screen.getAllByRole('rowheader')).toHaveLength(1);
    fireEvent.change(search, { target: { value: 'SIGNED_AT <' } });
    expect(screen.getAllByRole('rowheader')).toHaveLength(1);
    expect(rowFor('evidence.contract')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: '参与元素与角色 (5)' }));
    expect(screen.getByText('未找到匹配的业务对象或规则。')).toBeVisible();
    fireEvent.change(search, { target: { value: '' } });
    expect(screen.getAllByRole('rowheader')).toHaveLength(5);
    fireEvent.click(screen.getByRole('radio', { name: '履约线索 (0)' }));
    expect(screen.getByText('当前暂无独立的履约线索。')).toBeVisible();
    fireEvent.click(screen.getByRole('radio', { name: '全部要素 (8)' }));
    expect(screen.getAllByRole('rowheader')).toHaveLength(8);
  });

  it('renders current diagnostics and sends the entity ID to the graph', () => {
    const reveal = renderLedger(
      new Map([
        ['evidence.request', { severity: 'warn', issues: [] }],
        ['evidence.contract', { severity: 'block', issues: [] }],
      ]),
    );
    const contract = rowFor('evidence.contract');
    expect(contract).toHaveTextContent('阻断');
    expect(rowFor('evidence.request')).toHaveTextContent('警告');
    expect(screen.getAllByText('通过')).toHaveLength(6);
    fireEvent.click(
      within(contract).getByRole('button', { name: /在画布中定位/ }),
    );
    expect(reveal).toHaveBeenCalledExactlyOnceWith('evidence.contract');
  });
});
