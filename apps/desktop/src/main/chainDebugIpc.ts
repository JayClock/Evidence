import { BrowserWindow, dialog, ipcMain, type WebContents } from 'electron';
import {
  ChainExportSchema,
  ChainInvokeSchema,
  ChainSessionIdSchema,
  ChainStartSchema,
} from '@evidence/desktop-contracts/chainDebug';
import { CHAIN_DEBUG_IPC_CHANNELS as channels } from '@evidence/desktop-contracts/ipc';
import { saveChainSuite, startChainDebug } from '@evidence/desktop-services';

type Session = Awaited<ReturnType<typeof startChainDebug>>;
interface Entry {
  id: string;
  root: string;
  abort: AbortController;
  session?: Session;
}

export function registerChainDebugIpc(
  ownsProject: (sender: WebContents, root: string) => boolean,
) {
  const sessions = new Map<WebContents, Entry>();
  const observed = new WeakSet<WebContents>();
  async function stop(sender: WebContents, entry = sessions.get(sender)) {
    if (!entry || sessions.get(sender) !== entry) return;
    sessions.delete(sender);
    entry.abort.abort();
    await entry.session?.close();
  }
  function stopOnExit(sender: WebContents) {
    void stop(sender).catch((error: unknown) =>
      console.error('Chain stub cleanup failed', error),
    );
  }
  function current(sender: WebContents, id: string) {
    const entry = sessions.get(sender);
    if (!entry?.session || entry.id !== id || !ownsProject(sender, entry.root))
      throw new Error('联调会话已失效。');
    return entry.session;
  }
  ipcMain.handle(channels.startSession, async ({ sender }, raw: unknown) => {
    const input = ChainStartSchema.parse(raw);
    if (!ownsProject(sender, input.rootPath))
      throw new Error('当前窗口未打开此工作区。');
    const closing = stop(sender);
    const entry: Entry = {
      id: input.id,
      root: input.rootPath,
      abort: new AbortController(),
    };
    sessions.set(sender, entry);
    if (!observed.has(sender)) {
      observed.add(sender);
      sender.once('destroyed', () => stopOnExit(sender));
      sender.on('render-process-gone', () => stopOnExit(sender));
      sender.on('did-navigate', () => stopOnExit(sender));
    }
    try {
      await closing;
      const session = await startChainDebug(input, entry.abort.signal);
      if (
        sessions.get(sender) !== entry ||
        sender.isDestroyed() ||
        !ownsProject(sender, entry.root)
      ) {
        await session.close();
        throw new Error('联调会话已失效。');
      }
      entry.session = session;
      return session.snapshot();
    } catch (error) {
      await stop(sender, entry);
      throw error;
    }
  });
  ipcMain.handle(channels.invoke, ({ sender }, raw: unknown) => {
    const { id, ...request } = ChainInvokeSchema.parse(raw);
    return current(sender, id).invoke(request);
  });
  ipcMain.handle(channels.resetSession, ({ sender }, raw: unknown) =>
    current(sender, ChainSessionIdSchema.parse(raw)).reset(),
  );
  ipcMain.handle(channels.exportSuite, async ({ sender }, raw: unknown) => {
    const { id, format, save } = ChainExportSchema.parse(raw);
    const session = current(sender, id);
    const files = await session.exportSuite(format);
    if (!save) return { files };
    const window = BrowserWindow.fromWebContents(sender);
    if (!window) throw new Error('联调窗口已关闭。');
    const { canceled, filePaths } = await dialog.showOpenDialog(window, {
      title: '选择联调套件导出位置',
      properties: ['openDirectory', 'createDirectory'],
    });
    const [parent] = filePaths;
    if (canceled || !parent) return { files };
    current(sender, id);
    return { files, directory: await saveChainSuite(parent, files) };
  });
  ipcMain.handle(channels.stopSession, async ({ sender }, raw: unknown) => {
    const id = ChainSessionIdSchema.parse(raw);
    const entry = sessions.get(sender);
    if (entry?.id === id) await stop(sender, entry);
  });
  return () => {
    for (const sender of sessions.keys()) stopOnExit(sender);
    for (const channel of Object.values(channels))
      ipcMain.removeHandler(channel);
  };
}
