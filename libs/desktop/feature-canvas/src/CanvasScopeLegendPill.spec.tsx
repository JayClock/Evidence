import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { createDesktopArchitectureFixture } from '@evidence-poc/desktop-testing';
import { DevOverlayProvider } from './DevOverlayContext';
import { CanvasScopeLegendPill } from './CanvasScopeLegendPill';
import { CATEGORY_TOKENS, FLOW_HIGHLIGHT_STYLES } from './colors';
import { pointOnRoute } from './edgeLabels';

describe('CanvasScopeLegendPill', () => {
  it('opens legend details on demand and excludes both surfaces from captures', () => {
    const { container } = render(<CanvasScopeLegendPill />);
    const trigger = screen.getByRole('button', { name: '图例说明' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    for (const key of ['evidence', 'participant', 'role'] as const) {
      const token = CATEGORY_TOKENS[key];
      expect(screen.getByText(token.label).firstChild).toHaveStyle({
        backgroundColor: token.stroke,
      });
    }
    fireEvent.click(trigger);
    const details = screen.getByRole('dialog', { name: '业务图例' });
    expect(within(details).getByText('扮演某角色')).toBeVisible();
    expect(details).toHaveAttribute('data-evidence-capture-hide');
    expect(container.firstChild).toHaveAttribute('data-evidence-capture-hide');
    fireEvent.keyDown(details, { key: 'Escape' });
    expect(details).not.toBeInTheDocument();
  });
  it('describes only what the compact board draws', () => {
    const { rerender } = render(
      <CanvasScopeLegendPill viewMode="simplified" />,
    );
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
      rerender(<CanvasScopeLegendPill viewMode={viewMode} />);
      expect(screen.getByText('扮演某角色')).toBeVisible();
      const standard = viewMode === 'standard';
      const pill = screen.getByRole('complementary', { name: '业务图例' });
      expect(pill).not.toHaveTextContent(/references|roleRefs|plays_role|基数/);
      expect(pill).toHaveClass(
        standard ? 'border-dev-border' : 'border-border',
      );
      for (const [category, token] of Object.entries(CATEGORY_TOKENS)) {
        const label =
          category === 'context' ? `${token.label}（业务上下文）` : token.label;
        const swatch = within(screen.getByRole('dialog')).getByText(
          label,
        ).previousElementSibling;
        expect(swatch).toHaveStyle({
          borderLeftColor: standard ? token.stroke : token.borderMuted,
          backgroundColor: standard
            ? 'var(--color-surface)'
            : token.businessFill,
        });
        if (standard) expect(swatch).toHaveClass('border-l-2');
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

  it('keeps the details accessible when the narrow pill omits its summary', () => {
    render(<CanvasScopeLegendPill compact />);
    expect(screen.queryByText('凭证')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '图例说明' }));
    expect(screen.getByText('凭证')).toBeVisible();
  });

  it('describes the three business flow colors and line patterns', () => {
    render(<CanvasScopeLegendPill />);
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
    expect(screen.queryByText(/业务反例|拒收场景|负向拒绝/)).toBeNull();
  });

  it('switches architecture legends and cycles the warning count in order', () => {
    const graph = createDomainGraph(createDesktopArchitectureFixture());
    const onFocusEdge = vi.fn();
    const legend = <CanvasScopeLegendPill onFocusEdge={onFocusEdge} />;
    const { rerender } = render(
      <DevOverlayProvider graph={graph} enabled>
        {legend}
      </DevOverlayProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '工程图例' }));
    for (const label of [
      '渠道上下文',
      '核心履约',
      '领域上下文',
      '能力支撑',
      '同步签约切换',
      '异步履约窗口',
    ])
      expect(screen.getByText(label)).toBeVisible();

    rerender(
      <DevOverlayProvider graph={graph} enabled>
        {legend}
      </DevOverlayProvider>,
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
      <DevOverlayProvider graph={graph} enabled suspended>
        {legend}
      </DevOverlayProvider>,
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
