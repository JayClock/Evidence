import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BusinessLegend } from './BusinessLegend';
import { CATEGORY_TOKENS, FLOW_HIGHLIGHT_STYLES } from './colors';
import { pointOnRoute } from './edgeLabels';

describe('BusinessLegend', () => {
  beforeEach(() => localStorage.clear());
  it('explains actual shapes and edges, remembers expansion, and is excluded from captures', () => {
    const { container, unmount } = render(
      <BusinessLegend viewMode="standard" />,
    );
    expect(screen.getByRole('button', { name: '图例说明' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    fireEvent.click(screen.getByRole('button', { name: '图例说明' }));
    expect(screen.getByRole('button', { name: '图例说明' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByText('扮演 plays_role（无基数）')).toBeVisible();
    expect(screen.getByText('引用 references')).toBeVisible();
    expect(screen.queryByText(/法定/)).toBeNull();
    expect(screen.getByText('1..N 表示引用两端的基数')).toBeVisible();
    expect(container.firstChild).toHaveAttribute('data-evidence-capture-hide');
    unmount();
    render(<BusinessLegend />);
    expect(screen.getByRole('button', { name: '图例说明' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: '图例说明' }));
    expect(screen.getByText('扮演 plays_role（无基数）')).not.toBeVisible();
  });
  it('describes only what the compact board draws', () => {
    const { rerender } = render(<BusinessLegend viewMode="simplified" />);
    fireEvent.click(screen.getByRole('button', { name: '图例说明' }));

    expect(screen.getByText('简化模式仅显示名称与责任角色角标')).toBeVisible();
    expect(screen.queryByText('1..N 表示引用两端的基数')).toBeNull();
    for (const label of ['签约方 roleRefs', '发出引用', '收到引用', '扮演关系'])
      expect(screen.getByText(label)).toBeVisible();

    for (const viewMode of ['simplified', 'standard'] as const) {
      rerender(<BusinessLegend viewMode={viewMode} />);
      for (const [category, token] of Object.entries(CATEGORY_TOKENS)) {
        const label =
          category === 'context' ? `${token.label}（容器）` : token.label;
        expect(screen.getByText(label).previousElementSibling).toHaveStyle({
          borderColor: token.stroke,
          backgroundColor:
            viewMode === 'simplified' ? token.simplifiedFill : token.fill,
        });
      }
    }
  });

  it('moves above the composer in a narrow canvas', () => {
    const { container } = render(<BusinessLegend compact />);
    expect(container.firstChild).toHaveClass('top-[76px]', 'max-h-[35%]');
    expect(container.firstChild).not.toHaveClass('bottom-16');
  });

  it('describes each flow color, line pattern and rejection mark', () => {
    render(<BusinessLegend />);
    fireEvent.click(screen.getByRole('button', { name: '图例说明' }));
    expect(screen.getByRole('heading', { name: '业务流高亮' })).toBeVisible();
    for (const [role, label, dash] of [
      ['primary', '正常主流程（钴蓝实线）', null],
      ['shared', '共享前置段（灰蓝实线）', null],
      ['breach', '违约分支（深朱橙长虚线）', '8 4'],
      ['negative', '负向拒绝（警示红短虚线 + ✕）', '4 4'],
    ] as const) {
      const sample = screen.getByText(label).previousElementSibling!;
      expect(sample).toBeVisible();
      expect(sample).toHaveAttribute('aria-hidden', 'true');
      expect(sample).toHaveStyle({ color: FLOW_HIGHLIGHT_STYLES[role] });
      expect(
        sample.querySelector('path')!.getAttribute('stroke-dasharray'),
      ).toBe(dash);
      expect(sample.textContent).toBe(role === 'negative' ? '✕' : '');
    }
  });

  it('works when preference storage is unavailable', () => {
    const read = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('denied');
      });
    const write = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('denied');
      });
    render(<BusinessLegend />);
    fireEvent.click(screen.getByRole('button', { name: '图例说明' }));
    expect(screen.getByRole('button', { name: '图例说明' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    read.mockRestore();
    write.mockRestore();
  });
});

describe('routed labels', () => {
  it('keeps the label on an asymmetric multi-segment route', () => {
    expect(
      pointOnRoute(
        [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
          { x: 100, y: 20 },
        ],
        0.5,
      ),
    ).toEqual({ x: 60, y: 0 });
    expect(
      pointOnRoute(
        [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
        ],
        0.5,
      ),
    ).toEqual({ x: 0, y: 0 });
    expect(pointOnRoute([], 0.5)).toEqual({ x: 0, y: 0 });
  });
});
