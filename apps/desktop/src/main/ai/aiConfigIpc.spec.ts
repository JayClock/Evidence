import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EVIDENCE_AI_CONFIG_IPC_CHANNELS as AI,
  type AiConfigStatus,
} from '@evidence/desktop-contracts/aiConfig';
import { aiConfigStatus } from '@evidence/desktop-testing/desktopApi';
import type { AiConfiguration } from '@evidence/desktop-native/ai';
import { registerAiConfigIpc } from './aiConfigIpc';

const electron = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => Promise<unknown>>(),
  send: vi.fn(),
  openExternal: vi.fn(async (_url: string) => undefined),
}));
vi.mock('electron', () => ({
  shell: { openExternal: electron.openExternal },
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
  vi.unstubAllGlobals();
});
const status: AiConfigStatus = aiConfigStatus();

function loginWindow() {
  vi.stubGlobal('MAIN_WINDOW_VITE_DEV_SERVER_URL', undefined);
  const mainFrame = { url: 'evidence://app/index.html#/dashboard' };
  const sender = Object.assign(new EventEmitter(), {
    mainFrame,
    send: vi.fn(),
    isDestroyed: () => false,
  });
  return { sender, senderFrame: mainFrame };
}
const invoke = async (channel: string, ...args: unknown[]) => {
  const handle = electron.handlers.get(channel);
  if (!handle) throw Error('Missing handler');
  return handle(...args);
};

describe('subscription authorization', () => {
  it('opens only the provider page and accepts a one-shot callback from its owning app frame', async () => {
    const owner = loginWindow(),
      other = loginWindow();
    const entered = vi.fn();
    const logoutSubscription = vi.fn();
    const reset = vi.fn();
    const url = 'https://auth.openai.com/api/accounts/authorize?state=private';
    const loginSubscription: AiConfiguration['loginSubscription'] = async (
      _,
      interaction,
    ) => {
      interaction.notify({ type: 'auth_url', url });
      entered(
        await interaction.prompt({ type: 'manual_code', message: 'private' }),
      );
    };
    registerAiConfigIpc(
      {
        loginSubscription,
        logoutSubscription,
        getStatus: async () => status,
      } as unknown as AiConfiguration,
      reset,
    );
    await expect(
      invoke(
        AI.loginSubscription,
        { ...owner, senderFrame: { ...owner.senderFrame } },
        'openai',
      ),
    ).rejects.toThrow('应用设置');
    await expect(
      invoke(AI.loginSubscription, owner, 'constructor'),
    ).rejects.toThrow('不支持');
    const result = invoke(AI.loginSubscription, owner, 'openai');
    expect(electron.openExternal).toHaveBeenCalledExactlyOnceWith(url);
    expect(owner.sender.send).toHaveBeenLastCalledWith(
      AI.subscriptionProgress,
      { type: 'manual_code', providerId: 'openai' },
    );
    expect(JSON.stringify(owner.sender.send.mock.calls)).not.toContain(
      'private',
    );
    expect(electron.send).not.toHaveBeenCalled();
    await expect(invoke(AI.loginSubscription, other, 'openai')).rejects.toThrow(
      '当前登录',
    );
    await invoke(AI.cancelSubscriptionLogin, other);
    await expect(
      invoke(AI.submitSubscriptionCode, other, 'stolen'),
    ).rejects.toThrow('无法提交');
    await invoke(
      AI.submitSubscriptionCode,
      owner,
      ' http://localhost/auth/callback?code=private ',
    );
    await expect(result).resolves.toEqual(status);
    expect(entered).toHaveBeenCalledWith(
      'http://localhost/auth/callback?code=private',
    );
    await expect(
      invoke(AI.submitSubscriptionCode, owner, 'second'),
    ).rejects.toThrow('无法提交');
    await invoke(AI.logoutSubscription, owner, 'openai');
    expect(logoutSubscription).toHaveBeenCalledWith('openai');
    expect(reset).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(electron.send.mock.calls)).not.toContain('private');
  });

  it.each(['cancel', 'destroyed', 'did-start-navigation', 'dispose'])(
    'releases the pending login and callback on %s',
    async (reason) => {
      const owner = loginWindow();
      const reset = vi.fn();
      const loginSubscription: AiConfiguration['loginSubscription'] = async (
        _,
        interaction,
      ) => {
        await interaction.prompt({ type: 'manual_code', message: 'paste' });
      };
      const ipc = registerAiConfigIpc(
        { loginSubscription } as AiConfiguration,
        reset,
      );
      const cancelled = expect(
        invoke(AI.loginSubscription, owner, 'openai'),
      ).rejects.toThrow('已取消');
      if (reason === 'cancel') await invoke(AI.cancelSubscriptionLogin, owner);
      else if (reason === 'dispose') ipc.dispose();
      else owner.sender.emit(reason);
      await cancelled;
      expect(owner.sender.eventNames()).toEqual([]);
      expect(reset).not.toHaveBeenCalled();
    },
  );

  it('shares device instructions only with the owner and rejects untrusted URLs and raw errors', async () => {
    const owner = loginWindow();
    const loginSubscription: AiConfiguration['loginSubscription'] = async (
      _,
      interaction,
    ) => {
      expect(
        await interaction.prompt({ type: 'text', message: 'enterprise' }),
      ).toBe('');
      interaction.notify({
        type: 'device_code',
        userCode: '1234',
        verificationUri: 'https://github.com/login/device?private',
      });
      interaction.notify({
        type: 'auth_url',
        url: 'https://github.com@other.invalid/?private',
      });
      if (!interaction.signal?.aborted) throw Error('expected abort');
      throw Error('private');
    };
    registerAiConfigIpc({ loginSubscription } as AiConfiguration, vi.fn());
    await expect(
      invoke(AI.loginSubscription, owner, 'github-copilot'),
    ).rejects.toThrow('订阅登录失败，请重试。');
    expect(owner.sender.send).toHaveBeenCalledExactlyOnceWith(
      AI.subscriptionProgress,
      {
        type: 'device_code',
        providerId: 'github-copilot',
        userCode: '1234',
        verificationUri: 'https://github.com/login/device',
      },
    );
    expect(electron.openExternal).toHaveBeenCalledExactlyOnceWith(
      'https://github.com/login/device?private',
    );
    expect(electron.send).not.toHaveBeenCalled();
  });
});

describe('AI configuration IPC', () => {
  it('publishes a newly expired subscription after a failed connection test', async () => {
    const expired = aiConfigStatus({
      providerCredentials: [
        {
          providerId: 'openai',
          hasStoredKey: false,
          hasEnvKey: true,
          subscription: { label: 'ChatGPT', state: 'expired', selected: true },
        },
      ],
    });
    const service = {
      getStatus: async () => expired,
      testConnection: async () => ({ success: false, error: '请重新登录' }),
    } as unknown as AiConfiguration;
    registerAiConfigIpc(service, vi.fn());
    await invoke(AI.testConnection, loginWindow(), {
      providerId: 'openai',
      modelId: 'gpt-4o-mini',
    });
    expect(electron.send).toHaveBeenCalledExactlyOnceWith(AI.changed, expired);
  });

  it('publishes public status to live windows after resetting sessions', async () => {
    const selection = { providerId: 'local-gateway', modelId: 'route/flash' };
    const service = {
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

  it('does not forward raw SDK errors or reset sessions when selection fails', async () => {
    const service = {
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
