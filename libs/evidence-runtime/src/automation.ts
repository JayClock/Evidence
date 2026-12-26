import { watchModelSource, openWorkspace } from '@evidence/model-io';
import type { ArtifactStatus } from './artifactStatus.js';
import type { WorkspaceEditor } from './editor.js';
import { configOf, type DetachedWorkspaces } from './detachedWorkspaces.js';
import type { WorkspaceOwner } from './workspaceOwner.js';
import type { PersistedModel } from './livePersistence.js';

export interface WorkspaceAutomation {
  startInitial(): void;
  schedule(saved?: PersistedModel): void;
  status(): ArtifactStatus | undefined;
  detach(): Promise<Parameters<DetachedWorkspaces['retire']>[1]>;
  close(discard: boolean): Promise<void>;
}

/** The root retains its exclusive lease until pending publication has drained. */
export function automateWorkspace(
  editor: WorkspaceEditor,
  owner: WorkspaceOwner,
  publish: (status: ArtifactStatus) => void,
): WorkspaceAutomation {
  const { pipeline } = owner;
  let generation = 0,
    closed = false,
    detachedConfig: string | undefined,
    artifacts: ArtifactStatus | undefined;
  const check = async () => {
    if (
      !closed &&
      detachedConfig === undefined &&
      !(await editor.checkSource())
    )
      generation++;
  };
  const watcher = watchModelSource(
    openWorkspace(editor.root).model,
    () => void check(),
  );
  void watcher.ready.then(check);
  let initialPending = true;
  function startInitial() {
    if (initialPending) schedule();
  }
  function schedule(saved?: PersistedModel) {
    const { sessionId, document, revision, sourceDigest, persistedRevision } =
      editor.snapshot();
    if (
      closed ||
      detachedConfig !== undefined ||
      revision !== persistedRevision ||
      editor.status().kind === 'conflict'
    )
      return;
    initialPending = false;
    const gen = ++generation;
    pipeline.schedule({
      snapshot: saved ?? {
        persistenceId: sessionId,
        document,
        revision,
        sourceDigest,
        rootPath: editor.root,
      },
      isCurrent: () =>
        !closed &&
        (detachedConfig === undefined ||
          detachedConfig === configOf(editor.root)) &&
        gen === generation &&
        revision === editor.state().revision &&
        editor.status().kind !== 'conflict',
      publish: (status) => {
        artifacts = status;
        if (detachedConfig === undefined) publish(status);
        else if (
          status.delivery.kind === 'blocked' ||
          status.delivery.kind === 'failed'
        )
          console.warn(
            '[artifacts] Detached publication',
            status.delivery.kind,
          );
      },
    });
  }
  return {
    startInitial,
    schedule,
    status: () => artifacts,
    async detach() {
      startInitial();
      const config = configOf(editor.root);
      detachedConfig = config;
      try {
        await watcher.close();
      } catch (error) {
        detachedConfig = undefined;
        throw error;
      }
      return {
        owner,
        config,
        sourceDigest: editor.state().sourceDigest,
        invalidate() {
          closed = true;
        },
      };
    },
    async close(discard: boolean) {
      if (discard) closed = true;
      else startInitial();
      await pipeline.drain();
      closed = true;
      await watcher.close();
    },
  };
}
