import { fireEvent, render, screen } from '@testing-library/react';
import {
  installDesktopApi,
  projectSummary,
} from '@evidence/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { WorkbenchSaveStatus } from './WorkbenchSaveStatus';

const callbacks = () => ({
  workspace: {
    rootPath: projectSummary().rootPath,
    persistenceId: 'editor',
    persistenceRevision: 3,
    document: createDesktopFixture(),
  },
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

  it('names out-of-scope changes alongside the structural counts before discard', async () => {
    const actions = callbacks();
    const disk = createDesktopFixture();
    disk.manifest.name = '磁盘版本';
    disk.readme = '外部说明';
    const entity = disk.entities.at(0);
    if (!entity) throw Error('Missing entity');
    entity.label = '磁盘名称';
    installDesktopApi({
      openResult: {
        success: true,
        document: disk,
        project: projectSummary(),
        issues: [],
      },
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <WorkbenchSaveStatus
          {...actions}
          runtimeConnected
          persistence={{ kind: 'conflict', error: 'SOURCE_CHANGED' }}
          reloadError={null}
        />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '重新加载' }));
    expect(
      await screen.findByText(
        /对象、关系、规则和故事.*修改 1 项。模型资料、模型说明有差异/,
      ),
    ).toBeVisible();
    expect(actions.onReload).not.toHaveBeenCalled();
  });

  it('keeps the draft when inspection fails and confirms only the inspected version', async () => {
    const actions = callbacks();
    const api = installDesktopApi({
      openResult: {
        success: true,
        document: actions.workspace.document,
        project: projectSummary(),
        sourceDigest: 'checked',
        issues: [],
      },
    });
    const inspect = vi
      .spyOn(api.projects, 'inspectDisk')
      .mockResolvedValueOnce({ success: false, error: '源文件不可读' });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <WorkbenchSaveStatus
          {...actions}
          runtimeConnected
          persistence={{ kind: 'failed', error: 'disk error' }}
          reloadError={null}
        />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '重试保存' }));
    expect(actions.onRetryPersistence).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: '重新加载' }));
    expect(await screen.findByText(/源文件不可读/)).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '放弃修改并重新加载' }),
    ).toBeNull();
    expect(actions.onReload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '重新核对' }));
    expect(await screen.findByText('画布模型与磁盘内容一致。')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '放弃修改并重新加载' }));
    expect(inspect).toHaveBeenCalledTimes(2);
    expect(actions.onReload).toHaveBeenCalledExactlyOnceWith('checked');
    expect(api.calls.persistence).toEqual([]);
  });
});
