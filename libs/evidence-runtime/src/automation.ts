import { watchModelSource, openWorkspace } from '@evidence/model-io';
import type { ArtifactStatus } from './artifactStatus.js';
import type { WorkspaceEditor } from './editor.js';
import { createArtifactPipeline } from './artifactPipelineService.js';
import type { PersistedModel } from './livePersistence.js';

/** The editor retains its exclusive lease until pending publication has drained. */
export function automateWorkspace(
  editor: WorkspaceEditor,
  publish: (status: ArtifactStatus) => void,
) {
  const pipeline = createArtifactPipeline({ publish: (commit) => commit() });
  let generation = 0,
    closed = false,
    artifacts: ArtifactStatus | undefined;
  const check = async () => {
    if (!closed && !(await editor.checkSource())) generation++;
  };
  const watcher = watchModelSource(
    openWorkspace(editor.root).model,
    () => void check(),
  );
  void watcher.ready.then(check);
  function schedule(saved?: PersistedModel) {
    const { sessionId, document, revision, sourceDigest, persistedRevision } =
      editor.snapshot();
    if (
      closed ||
      revision !== persistedRevision ||
      editor.status().kind === 'conflict'
    )
      return;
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
        gen === generation &&
        revision === editor.state().revision &&
        editor.status().kind !== 'conflict',
      publish: (status) => {
        artifacts = status;
        publish(status);
      },
    });
  }
  schedule();
  return {
    schedule,
    status: () => artifacts,
    drain: pipeline.drain,
    async close(discard: boolean) {
      if (discard) closed = true;
      await pipeline.drain();
      closed = true;
      await watcher.close();
    },
  };
}
