import { randomUUID } from 'node:crypto';
import {
  watchModelSource,
  type ModelWatcher,
} from '@evidence-poc/evidence-model-io';
import { DomainModelDocumentSyntaxSchema } from '@evidence-poc/evidence-schema';
import type { ArtifactStatus } from '@evidence-poc/desktop-contracts/delivery';
import type {
  LivePersistenceInput,
  OpenProjectResult,
  PersistenceStatus,
} from '@evidence-poc/desktop-contracts/projects';
import {
  createLivePersistence,
  type PersistedModel,
} from './livePersistence.js';
import type { ProjectStore } from './projectStoreService.js';

export function createProjectEditorService<
  Sender extends { id: number; isDestroyed(): boolean },
>({
  projectStore,
  ownsProject,
  takeInitialPrompt,
  onPersisted,
  onEditorReady,
  publishArtifacts,
  publishPersistence,
}: {
  projectStore: ProjectStore;
  ownsProject: (sender: Sender, root: string) => boolean;
  takeInitialPrompt?: (sender: Sender) => string | undefined;
  onEditorReady: (sender: Sender) => void;
  publishArtifacts: (sender: Sender, status: ArtifactStatus) => void;
  publishPersistence: (sender: Sender, status: PersistenceStatus) => void;
  onPersisted?: (
    model: PersistedModel,
    isCurrent: () => boolean,
    publish: (status: ArtifactStatus) => void,
  ) => void;
}) {
  type Editor = {
    lane: ReturnType<typeof createLivePersistence>;
    watcher: ModelWatcher;
    artifacts?: ArtifactStatus;
    regenerate: (fromSettings?: boolean) => void;
  };
  const editors = new Map<number, Editor>();
  const opening = new Map<
    number,
    { rootPath: string; result: Promise<OpenProjectResult> }
  >();
  const close = (id: number) => {
    const editor = editors.get(id);
    if (!editor) return;
    editor.lane.dispose();
    editors.delete(id);
    void editor.watcher
      .close()
      .catch((error) => console.warn('[modelWatcher] Close failed:', error));
  };
  const unavailable = {
    success: false,
    error: '当前窗口没有已加载的工作区版本。',
  } as const;

  const open = async (
    sender: Sender,
    rootPath: string,
    reload?: 'discard-pending',
  ): Promise<OpenProjectResult> => {
    if (typeof rootPath !== 'string') return unavailable;
    if (!ownsProject(sender, rootPath)) return projectStore.open(rootPath);
    const senderId = sender.id;
    const previous = editors.get(senderId);
    const active = opening.get(senderId);
    if (active?.rootPath === rootPath && reload === undefined)
      return active.result;
    if (active || (previous?.lane.hasPending() && reload !== 'discard-pending'))
      return { success: false, error: '还有尚未写入磁盘的修改。' } as const;
    const load = async (): Promise<OpenProjectResult> => {
      try {
        await previous?.lane.pause();
        const result = await projectStore.open(rootPath);
        if (!result.success || sender.isDestroyed()) return result;
        if (!result.sourceDigest) return unavailable;
        const root = result.project.rootPath;
        const persistenceId = randomUUID();
        let generation = 0;
        let lastCommit: PersistedModel | undefined;
        const committed = (model: PersistedModel) => {
          lastCommit = model;
          const current = ++generation;
          onPersisted?.(
            model,
            () =>
              generation === current &&
              (!editors.has(senderId) || editors.get(senderId)?.lane === lane),
            (status) => {
              const editor = editors.get(senderId);
              if (editor?.lane !== lane || generation !== current) return;
              editor.artifacts = status;
              if (!sender.isDestroyed()) publishArtifacts(sender, status);
            },
          );
        };
        const lane = createLivePersistence({
          id: persistenceId,
          rootPath: root,
          sourceDigest: result.sourceDigest,
          write: (document, digest) =>
            projectStore.write(root, document, digest),
          publish: (status) => {
            if (!sender.isDestroyed()) publishPersistence(sender, status);
          },
          committed,
        });
        const check = async () => {
          if (await lane.matchesDisk(() => projectStore.fingerprint(root)))
            return;
          if (editors.get(senderId)?.lane !== lane || sender.isDestroyed())
            return;
          ++generation;
          lane.markExternalChange();
        };
        const watcher = watchModelSource(
          result.project.modelDirectory,
          () => void check(),
        );
        if (previous) close(senderId);
        else onEditorReady(sender);
        editors.set(senderId, {
          lane,
          watcher,
          regenerate: (fromSettings = false) => {
            if (
              lastCommit &&
              (fromSettings || lane.status().kind === 'persisted')
            )
              committed(lastCommit);
          },
        });
        void watcher.ready.then(check);
        committed({
          persistenceId,
          revision: 0,
          rootPath: root,
          sourceDigest: result.sourceDigest,
          document: result.document,
        });
        const initialPrompt = takeInitialPrompt?.(sender);
        return {
          ...result,
          persistenceId,
          ...(initialPrompt === undefined ? {} : { initialPrompt }),
        };
      } finally {
        if (editors.get(senderId) === previous) previous?.lane.resume();
        opening.delete(senderId);
      }
    };
    const result = load();
    opening.set(senderId, { rootPath, result });
    return result;
  };

  return {
    open,
    close,
    hasPendingFor: (id: number) => editors.get(id)?.lane.hasPending() ?? false,
    flushFor: (id: number) => editors.get(id)?.lane.flush(),
    enqueue(sender: Sender, input: LivePersistenceInput) {
      const lane = editors.get(sender.id)?.lane;
      if (
        !lane ||
        !ownsProject(sender, lane.rootPath) ||
        lane.id !== input?.persistenceId ||
        !Number.isSafeInteger(input.revision) ||
        input.revision < 1
      )
        return unavailable;
      const document = DomainModelDocumentSyntaxSchema.safeParse(
        input.document,
      );
      if (!document.success)
        return {
          success: false,
          error: `模型文件结构无效：${document.error.issues[0]?.message}`,
        } as const;
      return lane.enqueue({ ...input, document: document.data });
    },
    readPersistence(sender: Sender, id: string) {
      const lane = editors.get(sender.id)?.lane;
      return lane?.id === id ? lane.status() : null;
    },
    readArtifacts(sender: Sender, id: string) {
      const editor = editors.get(sender.id);
      return editor?.lane.id === id ? (editor.artifacts ?? null) : null;
    },
    async flush(sender: Sender, id: string) {
      const editor = editors.get(sender.id);
      if (
        !editor ||
        editor.lane.id !== id ||
        !ownsProject(sender, editor.lane.rootPath)
      )
        return unavailable;
      const hadPending = editor.lane.hasPending();
      const result = await editor.lane.flush();
      if (!hadPending && result.success) editor.regenerate();
      return result;
    },
    regenerate(sender: Sender, rootPath: string) {
      const editor = editors.get(sender.id);
      if (editor?.lane.rootPath === rootPath && ownsProject(sender, rootPath))
        editor.regenerate(true);
    },
    hasPending: () =>
      [...editors.values()].some(({ lane }) => lane.hasPending()),
    async drain() {
      const results = await Promise.all(
        [...editors.values()].map(({ lane }) => lane.flush()),
      );
      return results.every(({ success }) => success);
    },
  };
}
