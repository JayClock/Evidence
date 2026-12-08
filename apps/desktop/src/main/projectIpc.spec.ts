import { EventEmitter } from 'node:events';
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';
import { EVIDENCE_IPC_CHANNELS as channels } from '@evidence-poc/desktop-contracts/ipc';
import type { OpenProjectResult } from '@evidence-poc/desktop-contracts/projects';
import { registerProjectIpc } from './projectIpc';
import { createProjectStore } from '@evidence-poc/desktop-services';
import {
  listEditorWindows,
  openEditorWindow,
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
    destroy() {
      this.webContents.emit('destroyed');
      this.isDestroyed.mockReturnValue(true);
      this.emit('closed');
    }
  },
  dialog: {},
}));
vi.mock('@evidence-poc/evidence-model-io', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@evidence-poc/evidence-model-io')>()),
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
      await invoke(channels.openEditorWindow, dashboard, root, source);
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
      expect(opened).toMatchObject({ success: true, initialPrompt: source });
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
