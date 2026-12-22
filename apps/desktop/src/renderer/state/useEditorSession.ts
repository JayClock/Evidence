import type { FlowScenarioTrace } from '@evidence/model-core';
import type {
  AgentPromptInput,
  AgentPromptResult,
} from '@evidence/desktop-contracts/agentIpc';
import type { remoteProjection } from './remoteProjection';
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
  flush: () => Promise<void>;
  reloadFromDisk: () => Promise<void>;
  retryLayout: () => void;
  refreshProjection: () => Promise<void>;
}

const errorMessage = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

export const useEditorSession = (
  project: EvidenceProjectSummary,
  projection: ReturnType<typeof remoteProjection>,
  collapsedContextIds: ReadonlySet<string> = EXPANDED,
): EditorSessionController => {
  const { client: session, handle: persistenceId } = projection;
  const [version, forceRender] = useState(0);
  const [layoutGeneration, setLayoutGeneration] = useState(0);
  const [status, setStatus] = useState<PersistenceState>(() =>
    projection.state().persistedRevision < session.revision()
      ? { kind: 'queued' }
      : { kind: 'persisted' },
  );
  const [reloadError, setReloadError] = useState<string | null>(null);
  const [connected, setConnected] = useState(true);
  const loading = useRef(false);
  const disconnected = useRef(false);
  const refreshProjection = useCallback(async () => {
    if (disconnected.current) return;
    const handle = projection.handle;
    try {
      await projection.refresh();
      if (!disconnected.current && projection.handle === handle)
        setReloadError(null);
    } catch (error) {
      if (!disconnected.current && projection.handle === handle)
        setReloadError(errorMessage(error));
    }
  }, [projection]);
  useLayoutEffect(() => {
    const api = window.evidenceAPI.projects;
    let generation = 0;
    const bound = () =>
      !disconnected.current && projection.handle === persistenceId;
    const refreshStatus = () => {
      if (!bound()) return;
      const ticket = ++generation;
      void api
        .readPersistenceStatus(persistenceId)
        .then((next) => {
          if (
            next &&
            bound() &&
            generation === ticket &&
            next.revision === session.revision()
          )
            setStatus(next);
        })
        .catch(() => undefined);
    };
    const offStatus = api.onPersistenceStatus((next) => {
      if (
        bound() &&
        next.persistenceId === persistenceId &&
        next.revision === session.revision()
      ) {
        generation++;
        setStatus(next);
      }
    });
    const offSession = session.subscribe((event) => {
      forceRender((value) => value + 1);
      if (event.type !== 'document-changed' || !bound()) return;
      setStatus((prev) =>
        prev.kind === 'conflict'
          ? prev
          : projection.state().persistedRevision < session.revision()
            ? { kind: 'queued' }
            : { kind: 'persisted' },
      );
      refreshStatus();
    });
    const offRuntime = api.onRuntimeEvent((raw) => {
      const event = raw as {
        type: string;
        sessionId: string;
        seq: number;
        revision: number;
      };
      if (event.type === 'disconnected') {
        disconnected.current = true;
        setConnected(false);
        projection.setLocked(true);
        setReloadError('CLI 连接中断，未确认操作的结果未知，请重新加载项目。');
        return;
      }
      if (bound() && event.sessionId === persistenceId)
        void projection.notify(event.seq, event.revision).catch((error) => {
          if (bound()) setReloadError(errorMessage(error));
        });
    });
    refreshStatus();
    void refreshProjection();
    return () => {
      ++generation;
      offRuntime();
      offSession();
      offStatus();
    };
  }, [session, projection, persistenceId, refreshProjection]);
  const flush = useCallback(async () => {
    if (loading.current || session.isDocumentLocked()) return;
    await projection.drain();
    try {
      const result =
        await window.evidenceAPI.projects.flushPersistence(persistenceId);
      if (!result.success) throw Error(result.error);
    } catch (error) {
      setStatus((prev) =>
        prev.kind === 'conflict'
          ? prev
          : { kind: 'failed', error: errorMessage(error) },
      );
    }
  }, [session, projection, persistenceId]);
  const reloadFromDisk = useCallback(async () => {
    if (
      loading.current ||
      (session.isDocumentLocked() && !disconnected.current)
    )
      return;
    loading.current = true;
    projection.setLocked(true);
    try {
      await projection.drain();
      const result = await window.evidenceAPI.projects.open(
        project.rootPath,
        'discard-pending',
      );
      if (!result.success) throw Error(result.error);
      if (!result.persistenceId || !result.snapshot)
        throw Error('缺少 CLI 编辑快照。');
      projection.rebind(result.persistenceId, result.snapshot);
      disconnected.current = false;
      setConnected(true);
      projection.setLocked(false);
      setReloadError(null);
      setStatus({ kind: 'persisted' });
    } catch (error) {
      setReloadError(errorMessage(error));
      projection.setLocked(disconnected.current);
    } finally {
      loading.current = false;
    }
  }, [projection, session, project.rootPath]);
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
        !disconnected.current && projection.handle === handle;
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
        if (projection.handle === handle)
          projection.setLocked(disconnected.current);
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
  }, [connected, project, projection, session, version]);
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
          if (projection.handle === handle)
            projection.setLocked(disconnected.current);
        };
      },
      prompt,
      persistenceRevision: session.revision(),
      runtimeConnected: connected,
      reloadError,
    },
    flush,
    reloadFromDisk,
    refreshProjection,
    retryLayout: () => setLayoutGeneration((generation) => generation + 1),
  };
};
