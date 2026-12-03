import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { ipcMain, type WebContents } from 'electron';
import { projectStoryFacts } from '@evidence-poc/evidence-agent';
import {
  buildFmCheckReport,
  resolveStoryTraces,
} from '@evidence-poc/evidence-model-core';
import {
  openWorkspace,
  readModelDirectory,
} from '@evidence-poc/evidence-model-io';
import {
  DomainModelDocumentSchema,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import {
  STORY_IPC_CHANNELS,
  type StoryLoadInput,
  type StorySnapshot,
} from '@evidence-poc/desktop-contracts/story';

export interface StoryIpcOptions {
  readModel?: (rootPath: string) => Promise<DomainModelDocument>;
  ownsProject?: (sender: WebContents, rootPath: string) => boolean;
}

const readSavedModel = async (
  rootPath: string,
): Promise<DomainModelDocument> => {
  const parsed = await readModelDirectory(openWorkspace(rootPath).model);
  if (parsed.issues.length > 0)
    throw new Error(parsed.issues.map((issue) => issue.message).join('\n'));
  return parsed.document;
};

export const registerStoryIpc = ({
  readModel = readSavedModel,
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
        const source = document ?? (await readModel(rootPath));
        if (
          pending.get(sender) !== snapshotId ||
          sender.isDestroyed() ||
          !ownsProject(sender, rootPath)
        )
          throw new Error('业务流快照已过期。');
        const model = DomainModelDocumentSchema.parse(source);
        const { report } = buildFmCheckReport({ model });
        const flows = resolveStoryTraces(model, report, 'business');
        const flow =
          flows.find(({ flowId }) => flowId === preferredFlowId) ??
          flows.find(
            (story) => story.kind === 'primary' && !story.forkedFrom,
          ) ??
          flows[0];
        if (!flow) return { snapshotId, flows };
        const projection = projectStoryFacts(flow, model);
        return { snapshotId, flows, selected: { flow, projection } };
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
