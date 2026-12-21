import { BrowserWindow, ipcMain, shell } from 'electron';
import {
  EVIDENCE_AI_CONFIG_IPC_CHANNELS as AI,
  type AiConfigStatus,
} from '@evidence/desktop-contracts/aiConfig';
import type { AiConfiguration } from '@evidence/desktop-native/ai';

const activeEngine = (status: AiConfigStatus) => {
  const profile = status.agents.find(({ id }) => id === status.activeAgentId);
  return JSON.stringify([
    status.activeAgentId,
    status.isConfigured,
    status.isConfigured ? profile?.command : undefined,
    status.isConfigured ? profile?.args : undefined,
  ]);
};

export const registerAiConfigIpc = (
  service: AiConfiguration,
  resetModels: () => Promise<void>,
) => {
  let queue: Promise<unknown> = Promise.resolve();
  let lastStatus: AiConfigStatus | undefined;
  let disposed = false;
  const submit = <T>(action: () => Promise<T>) => {
    const work = queue.then(action);
    queue = work.catch(() => undefined);
    return work;
  };
  const reset = async () => {
    try {
      await resetModels();
    } catch {
      process.stderr.write('无法刷新 AI 会话，请重新打开项目。\n');
    }
  };
  const broadcast = (channel: string, payload: unknown) => {
    if (disposed) return;
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()) window.webContents.send(channel, payload);
    }
  };
  const publish = (status: AiConfigStatus) => {
    lastStatus = status;
    broadcast(AI.changed, status);
    return status;
  };
  const update =
    (action: (input: unknown) => Promise<void>, message: string) =>
    (_event: unknown, input: unknown) =>
      submit(async () => {
        try {
          await action(input);
        } catch {
          throw new Error(message);
        }
        await reset();
        return publish(await service.getStatus());
      });
  const stopRegistry = service.onRegistryUpdated(() => {
    void submit(async () => {
      if (disposed) return;
      const next = await service.getStatus();
      if (lastStatus && activeEngine(lastStatus) !== activeEngine(next))
        await reset();
      publish(next);
    }).catch(() => {
      process.stderr.write('无法发布 ACP 注册表状态。\n');
    });
  });

  ipcMain.handle(AI.getStatus, async () => {
    const status = await service.getStatus();
    lastStatus ??= status;
    return status;
  });
  ipcMain.handle(
    AI.reload,
    update(() => service.reload(), '无法重新读取 AI 配置。'),
  );
  ipcMain.handle(
    AI.selectModel,
    update(
      (input) => service.selectModel(input),
      '无法保存模型选择，请检查模型和 API Key。',
    ),
  );
  ipcMain.handle(
    AI.saveProviderKey,
    update(
      (input) => service.saveProviderKey(input),
      '无法保存密钥，请检查提供商与系统密钥环。',
    ),
  );
  ipcMain.handle(
    AI.saveCustomEndpoint,
    update(
      (input) => service.saveCustomEndpoint(input),
      '无法保存端点，请检查提供商 ID、模型与 URL。',
    ),
  );
  ipcMain.handle(
    AI.deleteCustomEndpoint,
    update(
      (input) => service.deleteCustomEndpoint(input),
      '无法删除自定义端点。',
    ),
  );
  ipcMain.handle(
    AI.selectAgent,
    update(
      (input) => service.selectAgent(input),
      '无法启用本地 CLI 助手，请刷新列表并确认运行时或可执行文件路径。',
    ),
  );
  ipcMain.handle(AI.testConnection, (_event, request: unknown) =>
    service.testConnection(request),
  );
  ipcMain.handle(AI.testAgentHandshake, (_event, request: unknown) =>
    service.testAgentHandshake(request),
  );
  ipcMain.handle(AI.refreshRegistry, async () => {
    await service.refreshRegistry();
    return submit(() => service.getStatus());
  });
  ipcMain.handle(AI.openAgentRepository, async (_event, id: unknown) => {
    try {
      const repository = await service.repositoryFor(id);
      const url = repository && new URL(repository);
      if (!url || url.protocol !== 'https:')
        throw new Error('Invalid repository URL');
      await shell.openExternal(url.href);
    } catch {
      throw new Error('无法打开 ACP 助手仓库。');
    }
  });
  return {
    dispose: () => {
      if (disposed) return;
      disposed = true;
      stopRegistry();
      for (const channel of Object.values(AI)) {
        if (channel !== AI.changed) ipcMain.removeHandler(channel);
      }
    },
  };
};
