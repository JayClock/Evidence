import type { FlowScenarioTrace } from '@evidence/model-core';
import type {
  AgentPromptInput,
  AgentPromptResult,
} from '@evidence/desktop-contracts/agentIpc';
import type { remoteProjection } from './remoteProjection';
import { createActor, type ActorRefFrom, type SnapshotFrom } from 'xstate';
import {
  editorPersistence,
  errorMessage,
  initialStatus,
} from './editorPersistence';
import { observeDraft } from './modelingPerformance';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { DomainGraph } from '@evidence/model-core';
import type {
  ModelSelection,
  EditorClient,
} from '@evidence/model-session/view';
import {
  type DomainModelDocument,
  type ValidationResult,
} from '@evidence/schema';
import type {
  CollapsedContextProjection,
  DomainGraphLayout,
} from '@evidence/canvas-interaction';
import type {
  EvidenceProjectSummary,
  PersistenceState,
} from '@evidence/desktop-contracts/projects';
import { useCanvasProjection } from '@evidence/desktop-feature-canvas';

const EXPANDED: ReadonlySet<string> = new Set();

export interface EditorSessionState {
  project: EvidenceProjectSummary;
  rootPath: string;
  session: EditorClient;
  flows: readonly FlowScenarioTrace[];
  pauseEdits: () => Promise<() => void>;
  prompt: (
    input: AgentPromptInput,
    isCancelled?: () => boolean,
  ) => Promise<AgentPromptResult>;
  document: DomainModelDocument;
  graph: DomainGraph;
  layout: DomainGraphLayout;
  layoutError: string | null;
  canvas: {
    projection: CollapsedContextProjection;
    layout: DomainGraphLayout;
    layoutError: string | null;
  };
  selection: ModelSelection;
  canUndo: boolean;
  canRedo: boolean;
  validation: ValidationResult;
  persistence: PersistenceState;
  persistenceId: string;
  persistenceRevision: number;
  runtimeConnected: boolean;
  reloadError: string | null;
}

export interface EditorSessionController {
  state: EditorSessionState;
  flush: () => void;
  reloadFromDisk: (sourceDigest: string) => void;
  retryLayout: () => void;
  refreshProjection: () => Promise<void>;
}

export const useEditorSession = (
  project: EvidenceProjectSummary,
  projection: ReturnType<typeof remoteProjection>,
  collapsedContextIds: ReadonlySet<string> = EXPANDED,
): EditorSessionController => {
  const { client: session, handle: persistenceId } = projection;
  const [version, forceRender] = useState(0);
  const [layoutGeneration, setLayoutGeneration] = useState(0);
  const actor = useRef<ActorRefFrom<typeof editorPersistence>>(null);
  const [save, setSave] = useState<SnapshotFrom<typeof editorPersistence>>();
  useLayoutEffect(() => {
    const next = createActor(editorPersistence, {
      input: { projection, root: project.rootPath, handle: projection.handle },
    });
    const subscription = next.subscribe(setSave);
    const stop = session.subscribe(() => forceRender((value) => value + 1));
    actor.current = next.start();
    const protectDraft = (event: BeforeUnloadEvent) => {
      const current = next.getSnapshot();
      if (
        !current.matches({ connected: 'ready' }) ||
        current.context.status.kind !== 'persisted' ||
        session.isDocumentLocked()
      ) {
        event.preventDefault();
        event.returnValue = false;
      }
    };
    window.addEventListener('beforeunload', protectDraft);
    return () => {
      window.removeEventListener('beforeunload', protectDraft);
      actor.current = null;
      stop();
      subscription.unsubscribe();
      next.stop();
    };
  }, [projection, session, project.rootPath]);
  const status = save?.context.status ?? initialStatus(projection);
  const connected = status.kind !== 'unknown';
  const reloadError = save?.context.error ?? null;
  const revision = session.revision();
  const flush = useCallback(
    () => actor.current?.send({ type: 'FLUSH', handle: persistenceId }),
    [persistenceId],
  );
  const reloadFromDisk = useCallback(
    (sourceDigest: string) =>
      actor.current?.send({
        type: 'RELOAD',
        handle: persistenceId,
        sourceDigest,
        revision,
      }),
    [persistenceId, revision],
  );
  const refreshProjection = useCallback(async () => {
    const current = actor.current;
    if (
      !current?.getSnapshot().matches('connected') ||
      projection.handle !== persistenceId
    )
      return;
    try {
      await projection.refresh();
      current.send({ type: 'REFRESH', handle: persistenceId, error: null });
    } catch (error) {
      current.send({
        type: 'REFRESH',
        handle: persistenceId,
        error: errorMessage(error),
      });
    }
  }, [projection, persistenceId]);
  const prompt = useCallback(
    async (
      input: AgentPromptInput,
      isCancelled?: () => boolean,
    ): Promise<AgentPromptResult> => {
      if (
        input.persistenceId !== projection.handle ||
        session.isDocumentLocked()
      )
        return {
          success: false,
          notStarted: true,
          error: '当前画布暂时不可编辑。',
        };
      const handle = projection.handle;
      const active = () =>
        actor.current?.getSnapshot().matches('connected') &&
        projection.handle === handle;
      projection.setLocked(true);
      const started = performance.now();
      let draft: ReturnType<typeof observeDraft>,
        response: AgentPromptResult | undefined;
      try {
        await projection.drain();
        if (!active()) return { success: false, error: 'CLI 已断开连接。' };
        const review =
          input.focus?.kind === 'canvas'
            ? (input.focus.reviewDiscussion ?? input.focus.reviewExecution)
            : undefined;
        if (input.focus?.kind === 'canvas' && input.focus.reviewExecution)
          await projection.refresh();
        if (!active()) return { success: false, error: 'CLI 已断开连接。' };
        const revision = review?.revision ?? input.revision;
        if (revision !== undefined && revision !== session.revision())
          return {
            success: false,
            notStarted: true,
            error: '审阅版本已变化，请重新核对。',
          };
        if (isCancelled?.())
          return {
            success: false,
            notStarted: true,
            cancelled: true,
            error: '访谈已取消。',
          };
        if (!session.getDocument().entities.length)
          draft = observeDraft(input, started);
        const before = session.revision();
        try {
          response = await window.evidenceAPI.agent.prompt({
            ...input,
            revision: session.revision(),
          });
        } finally {
          if (review && active()) await projection.refresh();
        }
        if (!review && active()) await projection.refresh();
        if (!active()) throw Error('CLI 连接已断开，操作结果未知。');
        if (session.revision() > before)
          draft?.progress(input.turnId, session.getDocument().entities);
        return response;
      } catch (error) {
        // The reply may contain a live preview even if snapshot refresh failed.
        const previewId = response?.reviewProposal?.preview?.id;
        if (previewId)
          void window.evidenceAPI.agent
            .discardReviewPreview({
              rootPath: input.rootPath,
              persistenceId: handle,
              previewId,
            })
            .catch(() => undefined);
        throw error;
      } finally {
        draft?.settle(response);
        if (active()) projection.setLocked(false);
      }
    },
    [session, projection],
  );
  const snapshot = useMemo(() => {
    void version; // Refresh only for session events, not persistence notifications.
    return {
      project,
      rootPath: project.rootPath,
      session,
      document: session.getDocument(),
      flows: projection.state().flows ?? [],
      graph: session.getGraph(),
      selection: session.getSelection(),
      canUndo: session.canUndo(),
      canRedo: session.canRedo(),
      validation: session.validate(),
    };
  }, [project, projection, session, version]);
  const { placement, canvas } = useCanvasProjection(
    snapshot.graph,
    collapsedContextIds,
    layoutGeneration,
  );
  return {
    state: {
      ...snapshot,
      ...placement,
      canvas,
      persistence: status,
      persistenceId,
      pauseEdits: async () => {
        const handle = projection.handle;
        projection.setLocked(true);
        await projection.drain();
        return () => {
          if (
            projection.handle === handle &&
            actor.current?.getSnapshot().matches('connected')
          )
            projection.setLocked(false);
        };
      },
      prompt,
      persistenceRevision: revision,
      runtimeConnected: connected,
      reloadError,
    },
    flush,
    reloadFromDisk,
    refreshProjection,
    retryLayout: () => setLayoutGeneration((generation) => generation + 1),
  };
};
