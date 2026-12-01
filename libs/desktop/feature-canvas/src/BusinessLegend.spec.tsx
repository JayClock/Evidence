import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { createDesktopArchitectureFixture } from '@evidence-poc/desktop-testing';
import { ArchitectureOverlayProvider } from './ArchitectureOverlayContext';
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
    expect(screen.getByText('扮演某角色')).toBeVisible();
    expect(container.firstChild).toHaveAttribute('data-evidence-capture-hide');
    unmount();
    render(<BusinessLegend />);
    expect(screen.getByRole('button', { name: '图例说明' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: '图例说明' }));
    expect(screen.getByText('扮演某角色')).not.toBeVisible();
  });
  it('describes only what the compact board draws', () => {
    const { rerender } = render(<BusinessLegend viewMode="simplified" />);
    fireEvent.click(screen.getByRole('button', { name: '图例说明' }));

    for (const label of [
      '关联',
      '跨上下文关联',
      '发出引用',
      '收到引用',
      '扮演关系',
    ])
      expect(screen.getByText(label)).toBeVisible();
    expect(screen.queryByText(/有数量|无数量/)).toBeNull();

    for (const viewMode of ['simplified', 'standard'] as const) {
      rerender(<BusinessLegend viewMode={viewMode} />);
      expect(screen.getByText('扮演某角色')).toBeVisible();
      expect(
        screen.getByRole('complementary', { name: '业务图例' }),
      ).not.toHaveTextContent(/references|roleRefs|plays_role|基数/);
      for (const [category, token] of Object.entries(CATEGORY_TOKENS)) {
        const label =
          category === 'context' ? `${token.label}（业务上下文）` : token.label;
        expect(screen.getByText(label).previousElementSibling).toHaveStyle({
          borderColor: token.stroke,
          backgroundColor:
            viewMode === 'simplified' ? token.simplifiedFill : token.fill,
        });
      }
    }
    for (const label of [
      '关联（有数量）',
      '关联（无数量）',
      '跨上下文关联（有数量）',
    ]) {
      expect(screen.getByText(label)).toBeVisible();
    }
    expect(screen.queryByText('关联')).toBeNull();
  });

  it('moves above the composer in a narrow canvas', () => {
    const { container } = render(<BusinessLegend compact />);
    expect(container.firstChild).toHaveClass('top-[76px]', 'max-h-[35%]');
    expect(container.firstChild).not.toHaveClass('bottom-16');
  });

  it('describes the three business flow colors and line patterns', () => {
    render(<BusinessLegend />);
    fireEvent.click(screen.getByRole('button', { name: '图例说明' }));
    expect(screen.getByRole('heading', { name: '业务流高亮' })).toBeVisible();
    for (const [role, label, dash] of [
      ['primary', '主流程（钴蓝实线）', null],
      ['shared', '前置步骤（灰蓝实线）', null],
      ['breach', '违约处置（深朱橙虚线）', '8 4'],
    ] as const) {
      const sample = screen.getByText(label).previousElementSibling!;
      expect(sample).toBeVisible();
      expect(sample).toHaveAttribute('aria-hidden', 'true');
      expect(sample).toHaveStyle({ color: FLOW_HIGHLIGHT_STYLES[role] });
      expect(
        sample.querySelector('path')!.getAttribute('stroke-dasharray'),
      ).toBe(dash);
      expect(sample.textContent).toBe('');
    }
    expect(screen.queryByText(/负向拒绝/)).toBeNull();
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

  it('switches architecture legends and cycles the warning count in order', () => {
    const graph = createDomainGraph(createDesktopArchitectureFixture());
    const onFocusEdge = vi.fn();
    const legend = <BusinessLegend onFocusEdge={onFocusEdge} />;
    const { rerender } = render(
      <ArchitectureOverlayProvider graph={graph} mode="elasticity">
        {legend}
      </ArchitectureOverlayProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '弹性与服务图例' }));
    for (const label of [
      '渠道服务',
      '核心履约',
      '领域服务',
      '能力支撑',
      '同步签约切换',
      '异步履约窗口',
    ])
      expect(screen.getByText(label)).toBeVisible();

    rerender(
      <ArchitectureOverlayProvider graph={graph} mode="evolution">
        {legend}
      </ArchitectureOverlayProvider>,
    );
    for (const label of [
      '核心骨架',
      '策略独立演化',
      '高频变化边界',
      '已隔离 0',
    ])
      expect(screen.getByText(label)).toBeVisible();
    const count = screen.getByRole('button', {
      name: '未隔离直连 2，定位下一条',
    });
    for (const edge of [
      'relation.carrier-1',
      'relation.carrier-2',
      'relation.carrier-1',
    ]) {
      fireEvent.click(count);
      expect(onFocusEdge).toHaveBeenLastCalledWith(edge);
    }

    rerender(
      <ArchitectureOverlayProvider graph={graph} mode="evolution" suspended>
        {legend}
      </ArchitectureOverlayProvider>,
    );
    expect(
      screen.getByRole('complementary', { name: '业务图例' }),
    ).toBeVisible();
    expect(count).not.toBeInTheDocument();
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
