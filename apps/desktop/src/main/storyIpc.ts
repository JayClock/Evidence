import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { ipcMain, type WebContents } from 'electron';
import { loadStorySnapshot } from '@evidence-poc/desktop-services';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import {
  STORY_IPC_CHANNELS,
  type StoryLoadInput,
  type StorySnapshot,
} from '@evidence-poc/desktop-contracts/story';

export interface StoryIpcOptions {
  readModel?: (rootPath: string) => Promise<DomainModelDocument>;
  ownsProject?: (sender: WebContents, rootPath: string) => boolean;
}

export const registerStoryIpc = ({
  readModel,
  ownsProject = () => true,
}: StoryIpcOptions = {}) => {
  const pending = new Map<WebContents, string>();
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
      ipcMain.removeHandler(STORY_IPC_CHANNELS.LOAD);
    },
  };
};
