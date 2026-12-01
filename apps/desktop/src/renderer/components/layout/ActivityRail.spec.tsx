import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ActivityRail } from './ActivityRail';

const closed = {
  diagnostics: false,
  flows: false,
  directory: false,
};

describe('ActivityRail', () => {
  it('groups drawers above the diagnostics panel', () => {
    render(<ActivityRail devMode pressed={closed} onSelect={vi.fn()} />);

    const rail = screen.getByRole('navigation', { name: '活动导轨' });
    expect(rail).toBeVisible();
    expect(
      within(rail).getByRole('group', { name: '左侧抽屉' }),
    ).toContainElement(screen.getByLabelText('业务要素目录'));
    expect(
      within(rail).getByRole('group', { name: '底部面板' }),
    ).toContainElement(screen.getByLabelText('模型合规检查'));
    expect(
      within(rail)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['业务要素目录', '业务流', '模型合规检查']);
  });

  it('marks diagnostics independently of the directory and reports its click', () => {
    const onSelect = vi.fn();

    render(
      <ActivityRail
        devMode
        pressed={{ ...closed, diagnostics: true, directory: true }}
        onSelect={onSelect}
      />,
    );

    expect(
      screen.getByRole('button', { name: '业务要素目录' }),
    ).toHaveAttribute('aria-pressed', 'true');
    const panel = screen.getByRole('button', { name: '模型合规检查' });
    expect(panel).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(panel);

    expect(onSelect).toHaveBeenCalledWith('diagnostics');
  });

  it('prints a blocking count instead of a bare dot', () => {
    render(
      <ActivityRail
        devMode
        pressed={closed}
        onSelect={vi.fn()}
        badges={{
          diagnostics: { count: 3, tone: 'error' },
        }}
      />,
    );

    expect(
      screen.getByRole('button', { name: '模型合规检查' }),
    ).toHaveTextContent('3');
  });
});
