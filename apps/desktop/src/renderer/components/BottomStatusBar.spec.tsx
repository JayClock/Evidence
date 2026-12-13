import { fireEvent, render, screen } from '@testing-library/react';
import { installDesktopApi } from '@evidence/desktop-testing/desktopApi';
import { describe, expect, it, vi } from 'vitest';
import { BottomStatusBar } from './BottomStatusBar';

const callbacks = () => ({
  onReload: vi.fn(),
  onRetryPersistence: vi.fn(),
});

describe('BottomStatusBar', () => {
  it('shows persistence, background hardening and MCP status', async () => {
    installDesktopApi();
    render(
      <BottomStatusBar
        {...callbacks()}
        persistence={{ kind: 'persisted' }}
        reloadError={null}
        hardeningActive
      />,
    );
    expect(screen.getByText('已保存')).toBeVisible();
    expect(screen.getByText('后台契约校验中…')).toBeVisible();
    expect(await screen.findByText('MCP 待命')).toBeVisible();
  });

  it('can retry a failed save or confirm a reload', () => {
    installDesktopApi();
    const actions = callbacks();
    render(
      <BottomStatusBar
        {...actions}
        persistence={{ kind: 'failed', error: 'disk error' }}
        reloadError={null}
        hardeningActive={false}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '重试保存' }));
    expect(actions.onRetryPersistence).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: '重新加载' }));
    fireEvent.click(screen.getByRole('button', { name: '放弃修改并重新加载' }));
    expect(actions.onReload).toHaveBeenCalledOnce();
  });
});
