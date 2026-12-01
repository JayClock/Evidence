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
    render(<ActivityRail pressed={closed} onSelect={vi.fn()} />);

    const rail = screen.getByRole('navigation', { name: '活动导轨' });
    expect(rail).toBeVisible();
    expect(
      within(rail).getByRole('group', { name: '左侧抽屉' }),
    ).toContainElement(screen.getByLabelText('实体目录'));
    expect(
      within(rail).getByRole('group', { name: '底部面板' }),
    ).toContainElement(screen.getByLabelText('门禁与诊断'));
    expect(
      within(rail)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['实体目录', '业务流', '门禁与诊断']);
  });

  it('marks diagnostics independently of the directory and reports its click', () => {
    const onSelect = vi.fn();

    render(
      <ActivityRail
        pressed={{ ...closed, diagnostics: true, directory: true }}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByRole('button', { name: '实体目录' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const panel = screen.getByRole('button', { name: '门禁与诊断' });
    expect(panel).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(panel);

    expect(onSelect).toHaveBeenCalledWith('diagnostics');
  });

  it('prints a blocking count instead of a bare dot', () => {
    render(
      <ActivityRail
        pressed={closed}
        onSelect={vi.fn()}
        badges={{
          diagnostics: { count: 3, tone: 'error' },
        }}
      />,
    );

    expect(
      screen.getByRole('button', { name: '门禁与诊断' }),
    ).toHaveTextContent('3');
  });
});
