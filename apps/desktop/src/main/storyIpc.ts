import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { ipcMain, type WebContents } from 'electron';
import { loadStorySnapshot } from '@evidence/desktop-services';
import type { createCliSupervisor } from './cliSupervisor';
import type { DomainModelDocument } from '@evidence/schema';
import {
  STORY_IPC_CHANNELS,
  type StoryLoadInput,
  type StorySnapshot,
} from '@evidence/desktop-contracts/story';

export interface StoryIpcOptions {
  readModel?: (rootPath: string) => Promise<DomainModelDocument>;
  ownsProject?: (sender: WebContents, rootPath: string) => boolean;
  runtime?: ReturnType<typeof createCliSupervisor>;
}

export const registerStoryIpc = ({
  readModel,
  ownsProject = () => true,
  runtime,
}: StoryIpcOptions = {}) => {
  const pending = new Map<WebContents, string>();
  const handles = new Map<WebContents, string>();
  ipcMain.handle(
    STORY_IPC_CHANNELS.LOAD,
    async ({ sender }, input: StoryLoadInput): Promise<StorySnapshot> => {
      if (
        typeof input?.rootPath !== 'string' ||
        !path.isAbsolute(input.rootPath)
      )
        throw new Error('无效的业务流项目路径。');
      const { rootPath, preferredFlowId, document } = input;
      if (
        preferredFlowId !== undefined &&
        (typeof preferredFlowId !== 'string' || !preferredFlowId.trim())
      )
        throw new Error('无效的业务流 ID。');
      if (sender.isDestroyed() || !ownsProject(sender, rootPath))
        throw new Error('业务流窗口未打开此项目。');
      const snapshotId = randomUUID();
      pending.set(sender, snapshotId);
      try {
        if (runtime) {
          let handle = handles.get(sender);
          if (!handle) {
            const attached = await runtime.attach(
              sender.id,
              rootPath,
              (event) => {
                if (!sender.isDestroyed())
                  sender.send('evidence:runtime:event', event);
              },
            );
            handle = String(attached.handle);
            handles.set(sender, handle);
          }
          const attached = await runtime.invoke(
            sender.id,
            handle,
            'story.project',
            { revision: 0, flowId: preferredFlowId },
          );
          const data = (attached as { data?: StorySnapshot }).data;
          return { snapshotId, ...(data ?? { flows: [] }) };
        }
        const snapshot = await loadStorySnapshot(
          { rootPath, preferredFlowId, document },
          readModel,
        );
        if (
          pending.get(sender) !== snapshotId ||
          sender.isDestroyed() ||
          !ownsProject(sender, rootPath)
        )
          throw new Error('业务流快照已过期。');
        return { snapshotId, ...snapshot };
      } finally {
        if (pending.get(sender) === snapshotId) pending.delete(sender);
      }
    },
  );
  return {
    dispose: () => {
      pending.clear();
      handles.clear();
      ipcMain.removeHandler(STORY_IPC_CHANNELS.LOAD);
    },
  };
};
