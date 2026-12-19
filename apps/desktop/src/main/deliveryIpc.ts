import { ipcMain, type WebContents } from 'electron';
import type {
  LiveDeliveryInput,
  LiveDeliveryResult,
  LiveDeliveryPreview,
} from '@evidence/desktop-contracts/delivery';
import { EVIDENCE_IPC_CHANNELS } from '@evidence/desktop-contracts/ipc';
import { livePreviewOf } from '@evidence/desktop-services';
import type { createCliSupervisor } from './cliSupervisor';

const failed = (cause: unknown, revision = -1): LiveDeliveryResult => ({
  success: false,
  revision,
  error: cause instanceof Error ? cause.message : String(cause),
});

export function registerDeliveryIpc(
  ownsProject: (sender: WebContents, rootPath: string) => boolean,
  runtime?: ReturnType<typeof createCliSupervisor>,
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
        if (runtime) {
          const attached = await runtime.attach(
            sender.id,
            input.rootPath,
            (event) => {
              if (!sender.isDestroyed())
                sender.send('evidence:runtime:event', event);
            },
          );
          const result = await runtime.invoke(
            sender.id,
            String(attached.handle),
            'delivery.preview',
            { revision: input.revision },
          );
          return {
            success: true,
            analysis: (result as { data?: { analysis?: LiveDeliveryPreview } })
              .data?.analysis as LiveDeliveryPreview,
          };
        }
        return { success: true, analysis: await livePreviewOf(input) };
      } catch (error) {
        return failed(error, input?.revision);
      }
    },
  );
}
