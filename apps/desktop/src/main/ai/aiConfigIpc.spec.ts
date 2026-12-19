import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EVIDENCE_AI_CONFIG_IPC_CHANNELS as AI,
  type AcpInstallProgress,
  type AiConfigStatus,
} from '@evidence/desktop-contracts/aiConfig';
import { aiConfigStatus } from '@evidence/desktop-testing/desktopApi';
import type { AiConfiguration } from '@evidence/desktop-native/ai';
import { registerAiConfigIpc } from './aiConfigIpc';

const electron = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => Promise<unknown>>(),
  send: vi.fn(),
  openExternal: vi.fn(async () => undefined),
}));
vi.mock('electron', () => ({
  ipcMain: {
    handle: (
      channel: string,
      handler: (...args: unknown[]) => Promise<unknown>,
    ) => electron.handlers.set(channel, handler),
    removeHandler: (channel: string) => electron.handlers.delete(channel),
  },
  shell: { openExternal: electron.openExternal },
  BrowserWindow: {
    getAllWindows: () => [
      { isDestroyed: () => false, webContents: { send: electron.send } },
      { isDestroyed: () => true },
    ],
  },
}));
afterEach(() => {
  electron.handlers.clear();
  vi.clearAllMocks();
});
const status: AiConfigStatus = aiConfigStatus();
const events = {
  onRegistryUpdated: () => () => undefined,
  onInstallProgress: () => () => undefined,
};

describe('AI configuration IPC', () => {
  it('publishes public status to live windows after resetting sessions', async () => {
    const selection = { providerId: 'local-gateway', modelId: 'route/flash' };
    const service = {
      ...events,
      getStatus: vi.fn(async () => status),
      selectModel: vi.fn(async () => undefined),
      testConnection: vi.fn(),
    } as unknown as AiConfiguration;
    let finish: () => void = () => undefined;
    const reset = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const ipc = registerAiConfigIpc(service, reset);
    const select = electron.handlers.get(AI.selectModel)?.({}, selection);
    await vi.waitFor(() => expect(reset).toHaveBeenCalledOnce());
    expect(service.selectModel).toHaveBeenCalledWith(selection);
    expect(electron.send).not.toHaveBeenCalled();
    finish();
    await expect(select).resolves.toEqual(status);
    expect(electron.send).toHaveBeenCalledExactlyOnceWith(AI.changed, status);
    ipc.dispose();
    expect(electron.handlers.size).toBe(0);
  });

  it('reloads Pi configuration and updates all live windows', async () => {
    const reload = vi.fn(async () => undefined);
    const service = {
      ...events,
      reload,
      getStatus: async () => status,
    } as unknown as AiConfiguration;
    const reset = vi.fn(async () => expect(reload).toHaveBeenCalledOnce());
    registerAiConfigIpc(service, reset);
    await expect(electron.handlers.get(AI.reload)?.({})).resolves.toEqual(
      status,
    );
    expect(reset).toHaveBeenCalledOnce();
    expect(electron.send).toHaveBeenCalledExactlyOnceWith(AI.changed, status);
  });

  it('publishes credential status and does not put form secrets on events', async () => {
    const saveProviderKey = vi.fn(async () => undefined);
    const service = {
      ...events,
      saveProviderKey,
      getStatus: async () => status,
    } as unknown as AiConfiguration;
    registerAiConfigIpc(
      service,
      vi.fn(async () => undefined),
    );
    const request = { providerId: 'openai', apiKey: 'draft-key' };
    await expect(
      electron.handlers.get(AI.saveProviderKey)?.({}, request),
    ).resolves.toEqual(status);
    expect(saveProviderKey).toHaveBeenCalledWith(request);
    expect(electron.send).toHaveBeenCalledWith(AI.changed, status);
  });

  it('broadcasts registry updates and install progress, and releases listeners on dispose', async () => {
    let publishRegistry = () => undefined as void;
    let publishProgress = (_value: AcpInstallProgress) => undefined as void;
    const stopRegistry = vi.fn();
    const stopProgress = vi.fn();
    const progress: AcpInstallProgress = {
      agentId: 'example-acp',
      phase: 'downloading',
      receivedBytes: 12,
    };
    const service = {
      getStatus: async () => status,
      onRegistryUpdated(listener: () => void) {
        publishRegistry = listener;
        return stopRegistry;
      },
      onInstallProgress(listener: (value: AcpInstallProgress) => void) {
        publishProgress = listener;
        return stopProgress;
      },
      refreshRegistry: async () => publishRegistry(),
      installAgent: async () => publishProgress(progress),
      uninstallAgent: vi.fn(async () => undefined),
    } as unknown as AiConfiguration;
    const reset = vi.fn(async () => undefined);
    const ipc = registerAiConfigIpc(service, reset);
    await expect(
      electron.handlers.get(AI.refreshRegistry)?.({}),
    ).resolves.toEqual(status);
    expect(electron.send).toHaveBeenCalledWith(AI.changed, status);
    await expect(
      electron.handlers.get(AI.installAgent)?.({}, progress.agentId),
    ).resolves.toEqual(status);
    expect(electron.send).toHaveBeenCalledWith(AI.installProgress, progress);
    await electron.handlers.get(AI.uninstallAgent)?.({}, progress.agentId);
    expect(service.uninstallAgent).toHaveBeenCalledWith(progress.agentId);
    expect(reset).not.toHaveBeenCalled();
    ipc.dispose();
    ipc.dispose();
    expect(electron.handlers.size).toBe(0);
    expect(stopRegistry).toHaveBeenCalledOnce();
    expect(stopProgress).toHaveBeenCalledOnce();
  });

  it('stops the active agent before uninstall and only then rewarms its replacement', async () => {
    const id = 'example-acp';
    const activeStatus = { ...status, activeAgentId: id };
    const order: string[] = [];
    let current = activeStatus;
    const service = {
      ...events,
      getStatus: async () => current,
      uninstallAgent: async () => {
        order.push('uninstall');
        current = status;
      },
    } as unknown as AiConfiguration;
    registerAiConfigIpc(service, async (options) => {
      order.push(
        options?.rewarm === false ? 'stop' : `warm ${current.activeAgentId}`,
      );
    });
    await expect(
      electron.handlers.get(AI.uninstallAgent)?.({}, id),
    ).resolves.toEqual(status);
    expect(order).toEqual([
      'stop',
      'uninstall',
      `warm ${status.activeAgentId}`,
    ]);
  });

  it('opens only HTTPS repository URLs looked up in the registry', async () => {
    const repositoryFor = vi
      .fn()
      .mockResolvedValueOnce('https://example.test/repo')
      .mockResolvedValueOnce('file:///repo');
    registerAiConfigIpc(
      { ...events, repositoryFor } as unknown as AiConfiguration,
      vi.fn(),
    );
    const open = electron.handlers.get(AI.openAgentRepository);
    await open?.({}, 'example-acp');
    await expect(open?.({}, 'example-acp')).rejects.toThrow('无法打开');
    expect(electron.openExternal).toHaveBeenCalledExactlyOnceWith(
      'https://example.test/repo',
    );
  });

  it('does not forward raw SDK errors or reset sessions when selection fails', async () => {
    const service = {
      ...events,
      selectModel: async () => {
        throw new Error('private provider error');
      },
    } as unknown as AiConfiguration;
    const reset = vi.fn();
    registerAiConfigIpc(service, reset);
    await expect(
      electron.handlers.get(AI.selectModel)?.({}, {}),
    ).rejects.toThrow('无法保存模型选择');
    expect(reset).not.toHaveBeenCalled();
  });
});
