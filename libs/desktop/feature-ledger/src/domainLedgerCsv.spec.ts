import { describe, expect, it, vi } from 'vitest';

import { downloadLedgerCsv, serializeLedgerCsv } from './domainLedgerCsv';
import type { LedgerEntityRow } from './entityLedgerProjection';

const row: LedgerEntityRow = {
  id: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
  name: 'Procurement Agreement',
  label: '采购, "协议"\n第二行',
  category: 'evidence',
  contextId: 'e0d0675e-06b3-5915-af89-0107287723fe',
  contextLabel: '采购',
  fieldCount: 2,
  derivedCount: 0,
  responsible: '',
  routes: [],
  invariants: [
    { id: 'rule.amount', label: '金额要求', expression: 'po.amount > 0' },
    {
      id: 'rule.status',
      label: '生效条件',
      expression: 'po.status == "active"',
    },
  ],
  gate: 'unchecked',
};

describe('ledger CSV export', () => {
  it('writes BOM, engineering columns, escaped labels and every invariant', () => {
    expect(serializeLedgerCsv([row])).toBe(
      '\uFEFF"实体标识 (ID)","中文名称 / 分类","所属上下文 (Context)","字段数","业务不变量 (CEL 规则)","门禁状态","英文名","责任方","派生字段数","关联接口"\r\n' +
        '"35f8cb1d-50ea-5a11-a3d0-20b967bfd12a","采购, ""协议""\n第二行 · Evidence","e0d0675e-06b3-5915-af89-0107287723fe","2","po.amount > 0\npo.status == ""active""","待检查","Procurement Agreement","","0",""\r\n',
    );
  });

  it.each([
    '=1+1',
    '  +1',
    '\tname',
    '\nname',
    '-7',
    '@test',
    '＝1',
    '　＋1',
    '－1',
    '＠test',
  ])('writes %j as literal spreadsheet text', (label) => {
    expect(serializeLedgerCsv([{ ...row, label, contextId: null }])).toContain(
      `"'${label} · Evidence",""`,
    );
  });

  it('preserves an unknown route projection in the existing route column', () => {
    expect(serializeLedgerCsv([{ ...row, routes: undefined }])).toMatch(
      /,"待确认"\r\n$/u,
    );
  });

  it('does not open a download for an empty selection and releases a failed download', () => {
    vi.useFakeTimers();
    const create = vi.fn(() => 'blob:ledger');
    const revoke = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {
        throw new Error('download blocked');
      });
    vi.stubGlobal(
      'URL',
      Object.assign(class extends URL {}, {
        createObjectURL: create,
        revokeObjectURL: revoke,
      }),
    );
    try {
      downloadLedgerCsv('采购', []);
      expect(create).not.toHaveBeenCalled();
      expect(click).not.toHaveBeenCalled();
      expect(() => downloadLedgerCsv('采购', [row])).toThrow(
        'download blocked',
      );
      expect(document.querySelector('a[download]')).toBeNull();
      vi.runAllTimers();
      expect(revoke).toHaveBeenCalledWith('blob:ledger');
    } finally {
      click.mockRestore();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it('downloads an attached Blob link with a safe filename and releases it after navigation starts', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-19T12:00:00Z'));
    const create = vi.fn(() => 'blob:ledger');
    const revoke = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.isConnected).toBe(true);
        expect(this.download).toBe('采购-合同-ledger-2026-11-19.csv');
        expect(this.href).toBe('blob:ledger');
      });
    vi.stubGlobal(
      'URL',
      Object.assign(class extends URL {}, {
        createObjectURL: create,
        revokeObjectURL: revoke,
      }),
    );
    try {
      downloadLedgerCsv('采购/合同', [row]);
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'text/csv;charset=utf-8' }),
      );
      expect(click).toHaveBeenCalledOnce();
      expect(document.querySelector('a[download]')).toBeNull();
      expect(revoke).not.toHaveBeenCalled();
      vi.runAllTimers();
      expect(revoke).toHaveBeenCalledWith('blob:ledger');
    } finally {
      click.mockRestore();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});
