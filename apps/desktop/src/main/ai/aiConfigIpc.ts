import { BrowserWindow, ipcMain, shell } from 'electron';
import {
  EVIDENCE_AI_CONFIG_IPC_CHANNELS as AI,
  type AiConfigStatus,
} from '@evidence/desktop-contracts/aiConfig';
import { AcpInstallError } from './acpInstallerService';
import { isHttpsUrl } from './acpRegistrySchema';
import type { AiConfigService } from './aiConfigService';

const activeEngine = (status: AiConfigStatus) => {
  const profile = status.agents.find(({ id }) => id === status.activeAgentId);
  return JSON.stringify([
    status.activeAgentId,
    profile?.command,
    profile?.args,
    profile?.installedVersion,
  ]);
};

export const registerAiConfigIpc = (
  service: AiConfigService,
  resetModels: (options?: { rewarm?: boolean }) => Promise<void>,
) => {
  let queue: Promise<unknown> = Promise.resolve();
  let lastStatus: AiConfigStatus | undefined;
  let disposed = false;
  const submit = <T>(action: () => Promise<T>) => {
    const work = queue.then(action);
    queue = work.catch(() => undefined);
    return work;
  };
  const reset = async (options?: { rewarm?: boolean }) => {
    try {
      await resetModels(options);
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
  const stopProgress = service.onInstallProgress((progress) =>
    broadcast(AI.installProgress, progress),
  );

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
      '无法启用本地 CLI 助手，请检查命令与配置。',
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
  ipcMain.handle(AI.installAgent, async (_event, id: unknown) => {
    // Keep config edits and refreshes available while a download is running.
    try {
      await service.installAgent(id);
    } catch (error) {
      throw new Error(
        error instanceof AcpInstallError
          ? error.message
          : '无法安装 ACP 助手。',
      );
    }
    return submit(async () => {
      const status = await service.getStatus();
      if (status.activeAgentId === id) await reset();
      return publish(status);
    });
  });
  ipcMain.handle(AI.uninstallAgent, (_event, id: unknown) =>
    submit(async () => {
      let removingActive = false;
      try {
        // Do not rewarm the old engine while releasing its Windows executable.
        removingActive = (await service.getStatus()).activeAgentId === id;
        if (removingActive) await reset({ rewarm: false });
        await service.uninstallAgent(id);
      } catch (error) {
        throw new Error(
          error instanceof AcpInstallError
            ? error.message
            : '无法卸载 ACP 助手。',
        );
      } finally {
        if (removingActive) await reset();
      }
      return publish(await service.getStatus());
    }),
  );
  ipcMain.handle(AI.openAgentRepository, async (_event, id: unknown) => {
    try {
      const url = await service.repositoryFor(id);
      if (!url || !isHttpsUrl(url)) throw new Error('Invalid repository URL');
      await shell.openExternal(new URL(url).href);
    } catch {
      throw new Error('无法打开 ACP 助手仓库。');
    }
  });
  return {
    dispose: () => {
      disposed = true;
      stopRegistry();
      stopProgress();
      for (const channel of Object.values(AI)) {
        if (channel !== AI.changed && channel !== AI.installProgress)
          ipcMain.removeHandler(channel);
      }
    },
  };
};
