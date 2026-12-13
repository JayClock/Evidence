import { lstatSync } from 'node:fs';
import path from 'node:path';
import {
  BrowserWindow,
  dialog,
  ipcMain,
  shell,
  type OpenDialogOptions,
  type WebContents,
} from 'electron';

import { EVIDENCE_IPC_CHANNELS } from '@evidence/desktop-contracts/ipc';
import type { ArtifactStatus } from '@evidence/desktop-contracts/delivery';
import type {
  CreateProjectDialogResult,
  CreateProjectInput,
  LivePersistenceInput,
  ProjectSourceHandoff,
  StartDraftInput,
  SaveDraftInput,
  SaveDraftResult,
} from '@evidence/desktop-contracts/projects';
import {
  createProjectEditorService,
  type PersistedModel,
  type ProjectStore,
} from '@evidence/desktop-services';

import type { createAppPreferences } from './appPreferences';

function resolveSuggestedPath(baseDir: string, name: string) {
  const slug =
    Array.from(
      name
        .normalize('NFKC')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-|-$/g, ''),
    )
      .slice(0, 48)
      .join('')
      .replace(/-$/, '') || 'project';
  const safeName = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(slug)
    ? 'project-' + slug
    : slug;
  for (let suffix = 1; ; suffix++) {
    const rootPath = path.join(
      baseDir,
      safeName + (suffix === 1 ? '' : '-' + suffix),
    );
    try {
      lstatSync(rootPath); // Files and dangling symlinks also occupy the name.
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT')
        return { rootPath, baseDir };
      throw error;
    }
  }
}

function isAbsolutePath(value: unknown): value is string {
  return (
    typeof value === 'string' && path.isAbsolute(value) && !value.includes('\0')
  );
}

export interface ProjectIpcOptions {
  projectStore: ProjectStore;
  preferences: Pick<ReturnType<typeof createAppPreferences>, 'get'>;
  closeDashboardFor?: (sender: WebContents) => void;
  openEditorWindow: (
    rootPath: string,
    initialPrompt?: string,
    startAiDraft?: boolean,
  ) => unknown;
  ownsProject?: (sender: WebContents, rootPath: string) => boolean;
  takeInitialPrompt?: (sender: WebContents) => ProjectSourceHandoff | undefined;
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
  preferences,
  closeDashboardFor,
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

  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.startDraft,
    async ({ sender }, input: StartDraftInput) => {
      if (
        !input ||
        typeof input.name !== 'string' ||
        !input.name.trim() ||
        typeof input.initialPrompt !== 'string' ||
        !input.initialPrompt.trim() ||
        (input.startAiDraft !== undefined &&
          typeof input.startAiDraft !== 'boolean')
      )
        return { success: false, error: '缺少有效的业务原文。' } as const;
      const result = await projectStore.createDraft(input.name);
      if (!result.success) return result;
      try {
        await openEditorWindow(
          result.project.rootPath,
          input.initialPrompt,
          input.startAiDraft,
        );
        if (
          (await preferences.get().catch(() => undefined))
            ?.closeDashboardOnOpen !== false
        )
          closeDashboardFor?.(sender);
        return result;
      } catch (error) {
        return {
          success: false,
          error:
            error instanceof Error ? error.message : '无法打开草稿工作区。',
        } as const;
      }
    },
  );

  const draftsSaving = new Set<string>();
  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.saveDraft,
    async ({ sender }, input: SaveDraftInput): Promise<SaveDraftResult> => {
      if (
        !input ||
        !isAbsolutePath(input.rootPath) ||
        !projectStore.isDraft(input.rootPath) ||
        !ownsProject(sender, input.rootPath)
      )
        return { success: false, error: '当前窗口没有可保存的草稿。' };
      const { rootPath, persistenceId } = input;
      if (draftsSaving.has(rootPath))
        return { success: false, error: '草稿正在保存。' };
      draftsSaving.add(rootPath);
      const parent = BrowserWindow.fromWebContents(sender);
      try {
        const options: OpenDialogOptions = {
          title: '保存草稿到本地项目',
          buttonLabel: '保存到此目录',
          properties: ['openDirectory', 'createDirectory'],
        };
        const destination = parent
          ? await dialog.showOpenDialog(parent, options)
          : await dialog.showOpenDialog(options);
        const target = destination.filePaths[0];
        if (destination.canceled || !target)
          return { success: false, canceled: true };
        const flushed = await projects.flush(sender, persistenceId);
        if (!flushed.success) return flushed;
        const saved = await projectStore.saveDraft(rootPath, target);
        if (!saved.success) return saved;
        try {
          await openEditorWindow(saved.project.rootPath);
          await projectStore.removeRecent(rootPath);
          if (parent && !parent.isDestroyed()) parent.close();
          return { success: true, rootPath: saved.project.rootPath };
        } catch (error) {
          return {
            success: true,
            rootPath: saved.project.rootPath,
            openError:
              error instanceof Error ? error.message : '无法打开本地项目。',
          };
        }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : '无法保存草稿。',
        };
      } finally {
        draftsSaving.delete(rootPath);
      }
    },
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
    async (
      { sender },
      rootPath: string,
      initialPrompt?: string,
      startAiDraft?: boolean,
    ) => {
      if (typeof rootPath !== 'string' || !rootPath.trim())
        throw new Error('缺少项目路径。');
      if (
        initialPrompt !== undefined &&
        (typeof initialPrompt !== 'string' || !initialPrompt.trim())
      )
        throw new Error('业务原文为空或格式无效。');
      if (startAiDraft !== undefined && typeof startAiDraft !== 'boolean')
        throw new Error('起草选项无效。');
      await openEditorWindow(rootPath, initialPrompt, startAiDraft);
      if (
        closeDashboardFor &&
        (await preferences.get().catch(() => undefined))
          ?.closeDashboardOnOpen !== false
      ) {
        closeDashboardFor(sender);
      }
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

  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.projectsRemoveRecent,
    async (_event, rootPath: unknown) => {
      try {
        if (!isAbsolutePath(rootPath)) throw new Error('项目路径无效。');
        await projectStore.removeRecent(rootPath);
        return { success: true } as const;
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : '无法移除最近项目。',
        } as const;
      }
    },
  );

  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.projectsRevealInFinder,
    async ({ sender }, rootPath: unknown) => {
      if (!isAbsolutePath(rootPath)) throw new Error('项目路径无效。');
      const normalized = path.resolve(rootPath);
      const authorized =
        ownsProject(sender, normalized) ||
        (await projectStore.listRecent()).some(
          (project) =>
            project.rootPath === normalized && project.exists !== false,
        );
      if (!authorized) throw new Error('无法显示未打开或已失效的项目。');
      shell.showItemInFolder(normalized);
    },
  );

  ipcMain.handle(
    EVIDENCE_IPC_CHANNELS.projectsResolveDefaultPath,
    async (_event, name: unknown) => {
      if (typeof name !== 'string' || !name.trim())
        throw new Error('请填写模型名称。');
      const { defaultProjectsDir } = await preferences.get();
      return resolveSuggestedPath(defaultProjectsDir, name);
    },
  );

  return {
    regenerate: projects.regenerate,
    hasPending: projects.hasPending,
    drain: projects.drain,
  };
};
