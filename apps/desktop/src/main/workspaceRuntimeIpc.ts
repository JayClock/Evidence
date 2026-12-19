import { ipcMain } from 'electron';
import { EVIDENCE_IPC_CHANNELS as C } from '@evidence/desktop-contracts/ipc';
import { createCliSupervisor } from './cliSupervisor';
export function registerWorkspaceRuntimeIpc(
  supervisor: ReturnType<typeof createCliSupervisor>,
) {
  ipcMain.handle(
    C.workspaceRuntimeAttach,
    async ({ sender }, root: string, readOnly?: boolean) =>
      supervisor.attach(
        sender.id,
        root,
        (message) => {
          if (!sender.isDestroyed())
            sender.send(C.workspaceRuntimeEvent, message);
        },
        readOnly,
      ),
  );
  ipcMain.handle(
    C.workspaceRuntimeInvoke,
    (
      { sender },
      handle: string,
      method: string,
      params?: Record<string, unknown>,
    ) => supervisor.invoke(sender.id, handle, method as never, params),
  );
  ipcMain.handle(
    C.workspaceRuntimeClose,
    ({ sender }, handle: string, discard?: boolean) =>
      supervisor.close(sender.id, handle, discard),
  );
  return () => {
    ipcMain.removeHandler(C.workspaceRuntimeAttach);
    ipcMain.removeHandler(C.workspaceRuntimeInvoke);
    ipcMain.removeHandler(C.workspaceRuntimeClose);
  };
}
