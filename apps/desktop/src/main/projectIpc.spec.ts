import { EventEmitter } from 'node:events';
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';
import { EVIDENCE_IPC_CHANNELS as channels } from '@evidence/desktop-contracts/ipc';
import type { OpenProjectResult } from '@evidence/desktop-contracts/projects';
import { registerProjectIpc } from './projectIpc';
import { createAppPreferences } from './appPreferences';
import { createProjectStore } from '@evidence/desktop-services';
import {
  closeDashboardFor,
  listEditorWindows,
  openEditorWindow,
  openOrFocusDashboardWindow,
  ownsEditorProject,
  takeEditorInitialPrompt,
} from './windows';

const starterModelsDirectory = path.resolve(
  import.meta.dirname,
  '../../starter-models',
);

const mocks = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => unknown>(),
  changes: [] as (() => void)[],
  reveal: vi.fn(),
  pickDirectory: vi.fn(),
  close: vi.fn(async () => undefined),
  loadURL: vi.fn(async (_url: string) => undefined),
}));
vi.mock('electron', () => ({
  app: { isPackaged: false, getAppPath: () => process.cwd() },
  ipcMain: {
    handle: (channel: string, handler: (...args: unknown[]) => unknown) =>
      mocks.handlers.set(channel, handler),
  },
  BrowserWindow: class extends EventEmitter {
    static fromWebContents = () => null;
    webContents = editor(3);
    loadURL = mocks.loadURL;
    isDestroyed = vi.fn(() => false);
    isMinimized = vi.fn(() => false);
    focus = vi.fn();
    close() {
      this.destroy();
    }
    destroy() {
      this.webContents.emit('destroyed');
      this.isDestroyed.mockReturnValue(true);
      this.emit('closed');
    }
  },
  dialog: { showOpenDialog: mocks.pickDirectory },
  shell: { showItemInFolder: mocks.reveal },
}));
vi.mock('@evidence/model-io', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@evidence/model-io')>()),
  watchModelSource: (_root: string, change: () => void) => {
    mocks.changes.push(change);
    return { close: mocks.close, ready: Promise.resolve() };
  },
}));

const invoke = async <T = unknown>(
  channel: string,
  sender: object,
  ...args: unknown[]
) => (await mocks.handlers.get(channel)!({ sender }, ...args)) as T;

const editor = (id: number) =>
  Object.assign(new EventEmitter(), {
    id,
    send: vi.fn(),
    isDestroyed: vi.fn(() => false),
  });

it('suggests safe unused paths and only reveals known projects', async () => {
  const root = await realpath(
    await mkdtemp(path.join(tmpdir(), 'dashboard-ipc-')),
  );
  const projectStore = createProjectStore({
    starterModelsDirectory,
    recentProjectsFile: path.join(root, 'recents.json'),
  });
  const preferences = createAppPreferences(root, root);
  const baseDir = path.join(root, 'custom');
  await preferences.update({ defaultProjectsDir: baseDir });
  registerProjectIpc({ projectStore, preferences, openEditorWindow: vi.fn() });
  const sender = editor(1);
  const targetPath = path.join(baseDir, '采购-计划');
  try {
    expect(
      await invoke(
        channels.projectsResolveDefaultPath,
        sender,
        '../采购 /计划',
      ),
    ).toEqual({ rootPath: targetPath, baseDir });
    await mkdir(baseDir);
    await writeFile(targetPath, 'existing file');
    const next = path.join(baseDir, '采购-计划-2');
    expect(
      await invoke(channels.projectsResolveDefaultPath, sender, '采购 计划'),
    ).toEqual({ rootPath: next, baseDir });
    expect(
      await invoke(channels.projectsResolveDefaultPath, sender, 'CON'),
    ).toEqual({ rootPath: path.join(baseDir, 'project-con'), baseDir });
    await expect(
      invoke(channels.projectsRevealInFinder, sender, root),
    ).rejects.toThrow();
    expect(
      await projectStore.create({
        targetPath: next,
        createDirectory: true,
        name: '采购计划',
      }),
    ).toMatchObject({ success: true });
    await invoke(channels.projectsRevealInFinder, sender, next);
    expect(mocks.reveal).toHaveBeenLastCalledWith(next);
    expect(await invoke(channels.projectsRemoveRecent, sender, next)).toEqual({
      success: true,
    });
    await expect(
      invoke(channels.projectsRevealInFinder, sender, next),
    ).rejects.toThrow();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it('keeps a singleton dashboard and closes only the sending dashboard after a successful open', async () => {
  vi.stubGlobal('MAIN_WINDOW_VITE_DEV_SERVER_URL', undefined);
  const root = await mkdtemp(path.join(tmpdir(), 'dashboard-close-'));
  const dashboard = openOrFocusDashboardWindow();
  const projectStore = createProjectStore({
    starterModelsDirectory,
    recentProjectsFile: path.join(root, 'recents.json'),
  });
  const preferences = createAppPreferences(root, root);
  const open = vi.fn(async () => undefined);
  registerProjectIpc({
    projectStore,
    preferences,
    closeDashboardFor,
    openEditorWindow: open,
  });
  try {
    expect(openOrFocusDashboardWindow()).toBe(dashboard);
    open.mockRejectedValueOnce(new Error('failed to open'));
    await expect(
      invoke(channels.openEditorWindow, dashboard.webContents, root),
    ).rejects.toThrow('failed to open');
    expect(dashboard.isDestroyed()).toBe(false);
    await invoke(channels.openEditorWindow, editor(5), root);
    expect(dashboard.isDestroyed()).toBe(false);
    await preferences.update({ closeDashboardOnOpen: false });
    await invoke(channels.openEditorWindow, dashboard.webContents, root);
    expect(dashboard.isDestroyed()).toBe(false);
    await preferences.update({ closeDashboardOnOpen: true });
    await invoke(channels.openEditorWindow, dashboard.webContents, root);
    expect(dashboard.isDestroyed()).toBe(true);
    const reopened = openOrFocusDashboardWindow();
    expect(reopened).not.toBe(dashboard);
    reopened.destroy();
  } finally {
    if (!dashboard.isDestroyed()) dashboard.destroy();
    vi.unstubAllGlobals();
    await rm(root, { recursive: true, force: true });
  }
});

describe('project persistence IPC', () => {
  it('hands the original text to the owning editor once without placing it in the URL or model', async () => {
    vi.stubGlobal('MAIN_WINDOW_VITE_DEV_SERVER_URL', undefined);
    const root = await realpath(
      await mkdtemp(path.join(tmpdir(), 'imported-project-')),
    );
    const dashboard = editor(1);
    const source = '客户提交开通申请。\n服务商出具开通确认函。';
    try {
      const projectStore = createProjectStore({
        starterModelsDirectory,
        recentProjectsFile: path.join(root, 'recents.json'),
      });
      const created = await projectStore.create({
        targetPath: root,
        name: 'Imported project',
        templateId: 'blank',
      });
      expect(created).toMatchObject({
        success: true,
        document: { entities: [] },
      });
      registerProjectIpc({
        projectStore,
        preferences: createAppPreferences(root, root),
        openEditorWindow,
        ownsProject: ownsEditorProject,
        takeInitialPrompt: takeEditorInitialPrompt,
      });
      await expect(
        invoke(channels.openEditorWindow, dashboard, root, {}),
      ).rejects.toThrow('业务原文');
      mocks.loadURL.mockRejectedValueOnce(new Error('renderer unavailable'));
      await expect(
        invoke(channels.openEditorWindow, dashboard, root, source),
      ).rejects.toThrow('renderer unavailable');
      expect(listEditorWindows()).toHaveLength(0);
      await invoke(channels.openEditorWindow, dashboard, root, source, false);
      expect(mocks.loadURL).toHaveBeenLastCalledWith(
        `evidence://app/index.html#/editor?rootPath=${encodeURIComponent(root)}`,
      );
      expect(await invoke(channels.open, dashboard, root)).not.toHaveProperty(
        'initialPrompt',
      );
      const [window] = listEditorWindows();
      if (!window) throw new Error('Expected the project editor to open');
      const contents = window.webContents;
      const opened = await invoke<OpenProjectResult>(
        channels.open,
        contents,
        root,
      );
      expect(opened).toMatchObject({
        success: true,
        initialPrompt: source,
        startAiDraft: false,
      });
      expect(JSON.stringify(await projectStore.open(root))).not.toContain(
        '开通确认函',
      );
      expect(
        await invoke(channels.open, contents, root, 'discard-pending'),
      ).not.toHaveProperty('initialPrompt');
    } finally {
      listEditorWindows().forEach((window) => window.destroy());
      vi.unstubAllGlobals();
      await rm(root, { recursive: true, force: true });
    }
  });

  it('persists an unfinished CEL expression, ignores its own watcher event, and never overwrites an external edit', async () => {
    const root = await realpath(
      await mkdtemp(path.join(tmpdir(), 'live-project-')),
    );
    const sender = editor(1);
    const other = editor(2);
    try {
      const projectStore = createProjectStore({
        starterModelsDirectory,
        recentProjectsFile: path.join(root, 'recents.json'),
      });
      const created = await projectStore.create({
        targetPath: root,
        name: 'Editable project',
        templateId: 'procurement',
      });
      if (!created.success) throw new Error(created.error);
      const onPersisted = vi.fn();
      const persistence = registerProjectIpc({
        projectStore,
        preferences: createAppPreferences(root, root),
        openEditorWindow: vi.fn(),
        ownsProject: (contents, project) =>
          contents.id === sender.id && project === root,
        onPersisted,
      });
      const opened = await invoke<OpenProjectResult>(
        channels.open,
        sender,
        root,
      );
      if (!opened.success) throw new Error(opened.error);
      const { persistenceId, document } = opened;
      const draft = structuredClone(document);
      draft.rules[0]!.expression = 'true && (';
      const input = { persistenceId, revision: 1, document: draft };
      expect(
        await invoke(channels.enqueuePersistence, other, input),
      ).toMatchObject({ success: false });
      expect(await invoke(channels.enqueuePersistence, sender, input)).toEqual({
        success: true,
      });
      expect(persistence.hasPending()).toBe(true);
      expect(await persistence.drain()).toBe(true); // also the normal quit path
      const persisted = await projectStore.open(root);
      expect(persisted).toMatchObject({
        success: true,
        document: {
          rules: expect.arrayContaining([
            expect.objectContaining({ expression: 'true && (' }),
          ]),
        },
      });
      expect(
        onPersisted.mock.calls.map(([snapshot]) => snapshot.revision),
      ).toEqual([0, 1]);
      sender.send.mockClear();
      mocks.changes.at(-1)!();
      // Wait for both reads on the watcher side to settle before changing disk again.
      await new Promise((resolve) => setTimeout(resolve, 25));
      expect(sender.send).not.toHaveBeenCalledWith(
        channels.persistenceStatus,
        expect.objectContaining({ kind: 'conflict' }),
      );
      const file = path.join(opened.project.modelDirectory, 'model.json');
      const external = (await readFile(file, 'utf8')).replace(
        'Editable project',
        'external title',
      );
      await writeFile(file, external);
      mocks.changes.at(-1)!();
      await vi.waitFor(() =>
        expect(sender.send).toHaveBeenCalledWith(
          channels.persistenceStatus,
          expect.objectContaining({ persistenceId, kind: 'conflict' }),
        ),
      );
      expect(
        await invoke(channels.enqueuePersistence, sender, {
          ...input,
          revision: 2,
        }),
      ).toEqual({ success: true });
      expect(
        await invoke(channels.flushPersistence, sender, persistenceId),
      ).toMatchObject({ success: false });
      expect(await readFile(file, 'utf8')).toBe(external);
      expect(other.send).not.toHaveBeenCalled();
      const reloaded = await invoke<OpenProjectResult>(
        channels.open,
        sender,
        root,
        'discard-pending',
      );
      expect(reloaded).toMatchObject({
        success: true,
        document: { manifest: { name: 'external title' } },
      });
      expect(
        await invoke(channels.enqueuePersistence, sender, {
          ...input,
          revision: 3,
        }),
      ).toMatchObject({ success: false });
      expect(persistence.hasPending()).toBe(false);
    } finally {
      sender.emit('destroyed');
      await rm(root, { recursive: true, force: true });
    }
    expect(mocks.close).toHaveBeenCalled();
  });
});

it('starts a draft with source text and saves persisted changes into an existing repository directory', async () => {
  const root = await realpath(await mkdtemp(path.join(tmpdir(), 'draft-ipc-')));
  try {
    const draftDirectory = path.join(root, 'drafts');
    const target = path.join(root, 'repository');
    await mkdir(target);
    await writeFile(path.join(target, 'README.md'), 'existing file');
    const projectStore = createProjectStore({
      draftDirectory,
      starterModelsDirectory,
      recentProjectsFile: path.join(root, 'recents.json'),
    });
    const open = vi.fn(async () => undefined);
    const draftEditor = editor(19);
    registerProjectIpc({
      projectStore,
      preferences: createAppPreferences(root, root),
      openEditorWindow: open,
      ownsProject: (sender) => sender.id === draftEditor.id,
    });
    const started = await invoke<
      import('@evidence/desktop-contracts/projects').CreateProjectResult
    >(channels.startDraft, editor(18), {
      name: '维修业务',
      initialPrompt: '修好后交付客户。',
      startAiDraft: true,
    });
    if (!started.success) throw new Error(started.error);
    const draftRoot = started.project.rootPath;
    expect(started.project.draft).toBe(true);
    expect(path.dirname(draftRoot)).toBe(draftDirectory);
    expect(open).toHaveBeenCalledWith(draftRoot, '修好后交付客户。', true);
    expect(mocks.pickDirectory).not.toHaveBeenCalled();
    const loaded = await invoke<OpenProjectResult>(
      channels.open,
      draftEditor,
      draftRoot,
    );
    if (!loaded.success) throw new Error(loaded.error);
    const { persistenceId, document } = loaded;
    const updated = {
      ...document,
      manifest: { ...document.manifest, name: '已审阅的维修业务' },
    };
    await invoke(channels.enqueuePersistence, draftEditor, {
      persistenceId,
      revision: 1,
      document: updated,
    });
    mocks.pickDirectory.mockResolvedValueOnce({
      canceled: false,
      filePaths: [target],
    });
    expect(
      await invoke(channels.saveDraft, draftEditor, {
        rootPath: draftRoot,
        persistenceId,
      }),
    ).toEqual({ success: true, rootPath: target });
    expect(await projectStore.open(target)).toMatchObject({
      success: true,
      document: updated,
    });
    expect(await readFile(path.join(target, 'README.md'), 'utf8')).toBe(
      'existing file',
    );
    expect(open).toHaveBeenLastCalledWith(target);
    expect(
      (await projectStore.listRecent()).map(({ rootPath }) => rootPath),
    ).toEqual([target]);
    draftEditor.emit('destroyed');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
