import { fireEvent, render, screen } from '@testing-library/react';
import { installDesktopApi } from '@evidence/desktop-testing/desktopApi';
import { describe, expect, it, vi } from 'vitest';
import { WorkbenchSaveStatus } from './WorkbenchSaveStatus';

const callbacks = () => ({
  onReload: vi.fn(),
  onRetryPersistence: vi.fn(),
});

describe('WorkbenchSaveStatus', () => {
  it('keeps successful saves quiet', () => {
    render(
      <WorkbenchSaveStatus
        {...callbacks()}
        runtimeConnected
        persistence={{ kind: 'persisted' }}
        reloadError={null}
      />,
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('can retry a failed save or confirm a reload', () => {
    installDesktopApi();
    const actions = callbacks();
    render(
      <WorkbenchSaveStatus
        {...actions}
        runtimeConnected
        persistence={{ kind: 'failed', error: 'disk error' }}
        reloadError={null}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '重试保存' }));
    expect(actions.onRetryPersistence).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: '重新加载' }));
    fireEvent.click(screen.getByRole('button', { name: '放弃修改并重新加载' }));
    expect(actions.onReload).toHaveBeenCalledOnce();
  });
});
