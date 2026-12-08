import { ipcMain, type WebContents } from 'electron';
import type {
  LiveDeliveryInput,
  LiveDeliveryResult,
  UpdateDeliverySelectionInput,
} from '@evidence-poc/desktop-contracts/delivery';
import { EVIDENCE_IPC_CHANNELS } from '@evidence-poc/desktop-contracts/ipc';
import {
  livePreviewOf,
  updateLiveDeliverySelection,
} from '@evidence-poc/desktop-services';

const failed = (cause: unknown, revision = -1): LiveDeliveryResult => ({
  success: false,
  revision,
  error: cause instanceof Error ? cause.message : String(cause),
});

export function registerDeliveryIpc(
  ownsProject: (sender: WebContents, rootPath: string) => boolean,
  regenerate?: (sender: WebContents, rootPath: string) => void,
): void {
  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.deliveryLivePreview,
    async (
      { sender },
      input: LiveDeliveryInput,
    ): Promise<LiveDeliveryResult> => {
      try {
        if (!ownsProject(sender, input.rootPath))
          throw new Error('当前窗口未打开此工作区。');
        return { success: true, analysis: await livePreviewOf(input) };
      } catch (error) {
        return failed(error, input?.revision);
      }
    },
  );
  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.updateDeliverySelection,
    async (
      { sender },
      input: UpdateDeliverySelectionInput,
    ): Promise<LiveDeliveryResult> => {
      try {
        if (!ownsProject(sender, input.rootPath))
          throw new Error('当前窗口未打开此工作区。');
        const analysis = await updateLiveDeliverySelection(input, (root) =>
          ownsProject(sender, root),
        );
        regenerate?.(sender, input.rootPath);
        return { success: true, analysis };
      } catch (error) {
        return failed(error, input?.revision);
      }
    },
  );
}
