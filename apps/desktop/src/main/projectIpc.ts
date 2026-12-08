import {
  BrowserWindow,
  dialog,
  ipcMain,
  type OpenDialogOptions,
  type WebContents,
} from 'electron';

import { EVIDENCE_IPC_CHANNELS } from '@evidence-poc/desktop-contracts/ipc';
import type { ArtifactStatus } from '@evidence-poc/desktop-contracts/delivery';
import type {
  CreateProjectDialogResult,
  CreateProjectInput,
  LivePersistenceInput,
} from '@evidence-poc/desktop-contracts/projects';
import {
  createProjectEditorService,
  type PersistedModel,
  type ProjectStore,
} from '@evidence-poc/desktop-services';

export interface ProjectIpcOptions {
  projectStore: ProjectStore;
  openEditorWindow: (rootPath: string, initialPrompt?: string) => unknown;
  ownsProject?: (sender: WebContents, rootPath: string) => boolean;
  takeInitialPrompt?: (sender: WebContents) => string | undefined;
  onPersisted?: (
    model: PersistedModel,
    isCurrent: () => boolean,
    publish: (status: ArtifactStatus) => void,
  ) => void;
}

/**
 * Registers the project IPC surface. The renderer can only read and write the
 * model source tree; dialogs and file watching stay in the main process.
 */
export const registerProjectIpc = ({
  projectStore,
  openEditorWindow,
  ownsProject = () => false,
  takeInitialPrompt,
  onPersisted,
}: ProjectIpcOptions) => {
  const projects = createProjectEditorService({
    projectStore,
    ownsProject,
    takeInitialPrompt,
    onPersisted,
    onEditorReady: attachCloseGuard,
    publishArtifacts: (sender, status) =>
      sender.send(EVIDENCE_IPC_CHANNELS.artifactStatus, status),
    publishPersistence: (sender, status) =>
      sender.send(EVIDENCE_IPC_CHANNELS.persistenceStatus, status),
  });
  function attachCloseGuard(sender: WebContents) {
    const id = sender.id;
    const window = BrowserWindow.fromWebContents(sender);
    let closing = false;
    window?.on('close', (event) => {
      if (!projects.hasPendingFor(id)) return;
      event.preventDefault();
      if (closing) return;
      closing = true;
      void projects.flushFor(id)?.then((result) => {
        closing = false;
        if (!result.success || window.isDestroyed()) return;
        window.close();
      });
    });
    sender.once('destroyed', () => projects.close(id));
  }

  ipcMain.handle(EVIDENCE_IPC_CHANNELS.showOpenDialog, async (event) => {
    const parent = BrowserWindow.fromWebContents(event.sender);
    const options: OpenDialogOptions = {
      title: '选择包含 .evidence/model 的工作区目录',
      buttonLabel: '打开工作区',
      properties: ['openDirectory'],
    };
    const result = parent
      ? await dialog.showOpenDialog(parent, options)
      : await dialog.showOpenDialog(options);
    const rootPath = result.filePaths[0];

    if (result.canceled || rootPath === undefined) {
      return { success: false, canceled: true } as const;
    }

    return { success: true, rootPath } as const;
  });

  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.showCreateDialog,
    async (event): Promise<CreateProjectDialogResult> => {
      const parent = BrowserWindow.fromWebContents(event.sender);
      const options: OpenDialogOptions = {
        title: '选择要初始化 .evidence 的工作区目录',
        buttonLabel: '在此新建模型',
        properties: ['openDirectory', 'createDirectory'],
      };
      const result = parent
        ? await dialog.showOpenDialog(parent, options)
        : await dialog.showOpenDialog(options);
      const targetPath = result.filePaths[0];

      if (result.canceled || targetPath === undefined) {
        return { success: false, canceled: true };
      }

      return { success: true, targetPath };
    },
  );

  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.create,
    async (_event, input: CreateProjectInput) => projectStore.create(input),
  );

  ipcMain.handle(EVIDENCE_IPC_CHANNELS.templates, async () => {
    try {
      return {
        success: true,
        templates: projectStore.listTemplates(),
      } as const;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '无法读取新建模板。',
      } as const;
    }
  });

  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.open,
    ({ sender }, root: string, reload?: 'discard-pending') =>
      projects.open(sender, root, reload),
  );
  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.enqueuePersistence,
    ({ sender }, input: LivePersistenceInput) =>
      projects.enqueue(sender, input),
  );
  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.readPersistenceStatus,
    ({ sender }, id: string) => projects.readPersistence(sender, id),
  );
  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.readArtifactStatus,
    ({ sender }, id: string) => projects.readArtifacts(sender, id),
  );
  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.flushPersistence,
    ({ sender }, id: string) => projects.flush(sender, id),
  );

  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.openEditorWindow,
    async (_event, rootPath: string, initialPrompt?: string) => {
      if (typeof rootPath !== 'string' || !rootPath.trim())
        throw new Error('缺少项目路径。');
      if (
        initialPrompt !== undefined &&
        (typeof initialPrompt !== 'string' || !initialPrompt.trim())
      )
        throw new Error('业务原文为空或格式无效。');
      await openEditorWindow(rootPath, initialPrompt);
    },
  );

  ipcMain.handle(EVIDENCE_IPC_CHANNELS.recent, async () => {
    try {
      return {
        success: true,
        projects: await projectStore.listRecent(),
      } as const;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '无法读取最近项目。',
      } as const;
    }
  });

  return {
    regenerate: projects.regenerate,
    hasPending: projects.hasPending,
    drain: projects.drain,
  };
};
