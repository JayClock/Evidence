import { BrowserWindow, ipcMain } from 'electron';
import {
  EVIDENCE_AI_CONFIG_IPC_CHANNELS as AI,
  type AiConfigStatus,
} from '@evidence/desktop-contracts/aiConfig';
import type { AiConfiguration } from '@evidence/desktop-native/ai';

export const registerAiConfigIpc = (
  service: AiConfiguration,
  resetModels: () => Promise<void>,
) => {
  let queue: Promise<unknown> = Promise.resolve();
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
  const publish = (status: AiConfigStatus) => {
    if (!disposed) {
      for (const window of BrowserWindow.getAllWindows()) {
        if (!window.isDestroyed()) window.webContents.send(AI.changed, status);
      }
    }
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

  ipcMain.handle(AI.getStatus, () => service.getStatus());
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
  ipcMain.handle(AI.testConnection, (_event, request: unknown) =>
    service.testConnection(request),
  );
  return {
    dispose: () => {
      if (disposed) return;
      disposed = true;
      for (const channel of Object.values(AI)) {
        if (channel !== AI.changed) ipcMain.removeHandler(channel);
      }
    },
  };
};
