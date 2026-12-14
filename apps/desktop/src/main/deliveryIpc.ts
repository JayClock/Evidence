import { ipcMain, type WebContents } from 'electron';
import type {
  LiveDeliveryInput,
  LiveDeliveryResult,
} from '@evidence/desktop-contracts/delivery';
import { EVIDENCE_IPC_CHANNELS } from '@evidence/desktop-contracts/ipc';
import { livePreviewOf } from '@evidence/desktop-services';

const failed = (cause: unknown, revision = -1): LiveDeliveryResult => ({
  success: false,
  revision,
  error: cause instanceof Error ? cause.message : String(cause),
});

export function registerDeliveryIpc(
  ownsProject: (sender: WebContents, rootPath: string) => boolean,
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
}
