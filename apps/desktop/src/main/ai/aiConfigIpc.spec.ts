import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EVIDENCE_AI_CONFIG_IPC_CHANNELS as AI,
  type AiConfigStatus,
} from '@evidence-poc/desktop-contracts/aiConfig';
import { aiConfigStatus } from '@evidence-poc/desktop-testing/desktopApi';
import type { AiConfigService } from './aiConfigService';
import { registerAiConfigIpc } from './aiConfigIpc';

const electron = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => Promise<unknown>>(),
  send: vi.fn(),
}));
vi.mock('electron', () => ({
  ipcMain: {
    handle: (
      channel: string,
      handler: (...args: unknown[]) => Promise<unknown>,
    ) => electron.handlers.set(channel, handler),
    removeHandler: (channel: string) => electron.handlers.delete(channel),
  },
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

describe('AI configuration IPC', () => {
  it('publishes public status to live windows after resetting sessions', async () => {
    const selection = { providerId: 'local-gateway', modelId: 'route/flash' };
    const service = {
      getStatus: vi.fn(async () => status),
      selectModel: vi.fn(async () => undefined),
      testConnection: vi.fn(),
    } as unknown as AiConfigService;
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
      reload,
      getStatus: async () => status,
    } as unknown as AiConfigService;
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
      saveProviderKey,
      getStatus: async () => status,
    } as unknown as AiConfigService;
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

  it('does not forward raw SDK errors or reset sessions when selection fails', async () => {
    const service = {
      selectModel: async () => {
        throw new Error('private provider error');
      },
    } as unknown as AiConfigService;
    const reset = vi.fn();
    registerAiConfigIpc(service, reset);
    await expect(
      electron.handlers.get(AI.selectModel)?.({}, {}),
    ).rejects.toThrow('无法保存 Pi 模型选择');
    expect(reset).not.toHaveBeenCalled();
  });
});
