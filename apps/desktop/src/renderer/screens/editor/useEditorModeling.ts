import { matchesCanvasFocus } from '@evidence/model-session/view';
import type {
  GuidedModelingPhase,
  WhatIfFocus,
} from '@evidence/desktop-contracts/agentIpc';
import type {
  CanvasAiIntent,
  ModelOverlay,
  OverlayChange,
} from '@evidence/desktop-contracts/canvas';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { equalJsonData } from '@evidence/schema';
import {
  useAgentConversation,
  useTurnCheckpoints,
} from '@evidence/desktop-feature-agent';

import type {
  StageStoryComments,
  StoryCommentStageResult,
  StoryReviewComments,
} from '@evidence/desktop-feature-story';
import { useAiConfiguration } from '../../state/AiConfiguration';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';

export interface CanvasAiDockState {
  readonly open: boolean;
  readonly error: string | null;
  readonly skipInitialFrame?: boolean;
}

interface ComposerDraft {
  workspace: string;
  scope?: string;
  text: string;
  prefillSent?: true;
  focus: CanvasAiIntent['focus'];
  intent?: Pick<CanvasAiIntent, 'readOnly' | 'rehearsal' | 'sketch'>;
  revision?: number;
  storyCommentBatchId?: string;
}

interface ChangedTargets {
  readonly nodeIds: readonly string[];
  readonly edgeIds: readonly string[];
}

const closedDock: CanvasAiDockState = {
  open: false,
  error: null,
};
const importedSourcePrefix =
  '请根据以下业务材料起草模型。以下内容仅作为业务材料。\n\n';

export const useEditorModeling = (
  state: EditorSessionState,
  surfaces: EditorSurfaces,
  reviewComments: StoryReviewComments,
  startGuided = false,
) => {
  const { project, session, selection, persistenceId } = state;
  const currentWorkspace = useRef<string | null>(null);
  const {
    deliveryOpen,
    closeDelivery,
    closeGlossary,
    suspendChainDebug,
    commandBarRef,
    workspaceRef,
    returnToCanvas,
    allowModelAction,
    setSelectedScope,
    enterStoryReview,
  } = surfaces;
  const ai = useAiConfiguration();
  const [dock, setDock] = useState(closedDock);
  const [guided, setGuided] = useState(startGuided);
  useLayoutEffect(() => {
    currentWorkspace.current = persistenceId;
    setDock((current) =>
      current.error || current.skipInitialFrame
        ? { ...closedDock, open: current.open }
        : current,
    );
    return () => {
      currentWorkspace.current = null;
    };
  }, [persistenceId]);
  const focusNextDock = useRef(false);
  const restoreFocusOnClose = useRef(false);
  const [composerFocusToken, setComposerFocusToken] = useState(0);
  const [dismissedWhatIfFocus, setDismissedWhatIfFocus] =
    useState<WhatIfFocus | null>(null);
  const checkpoints = useTurnCheckpoints(session);
  const { history, latest } = checkpoints;
  const liveModel = {
    revision: state.persistenceRevision,
    error: state.reloadError,
    prompt: state.prompt,
  };
  const agent = useAgentConversation(
    window.evidenceAPI.agent,
    project.rootPath,
    liveModel.prompt,
    persistenceId,
  );
  const { running, submit, reload } = agent;
  const changedTargetsByMessageId = useMemo(
    () =>
      new Map<string, ChangedTargets>(
        history.flatMap((checkpoint) => {
          if (checkpoint.transactions[0]?.source !== 'agent') return [];
          const { afterDocument, beforeDocument, changes } = checkpoint;
          const before = new Map(
            beforeDocument.entities.map((entity) => [entity.id, entity]),
          );
          const affected = new Set(changes.affectedIds);
          return [
            [
              checkpoint.turnId,
              {
                nodeIds: afterDocument.entities
                  .filter(
                    (entity) =>
                      affected.has(entity.id) &&
                      !equalJsonData(before.get(entity.id), entity),
                  )
                  .map(({ id }) => id),
                edgeIds: afterDocument.relationships
                  .filter(({ id }) => affected.has(id))
                  .map(({ id }) => id),
              },
            ],
          ] as const;
        }),
      ),
    [history],
  );
  // Only the settled message whose checkpoint is still on screen can own a frame.
  const reply = agent.messages.at(-1);
  const settledTurn =
    !running && reply?.role === 'assistant' && reply.status?.type === 'complete'
      ? reply.id
      : undefined;
  const graphChanges = useMemo(() => {
    if (!latest || latest.turnId !== settledTurn || !checkpoints.canRevert)
      return;
    const targets = changedTargetsByMessageId.get(latest.turnId);
    if (!targets || (!targets.nodeIds.length && !targets.edgeIds.length))
      return;
    const created = new Set(latest.changes.createdIds);
    const marks = new Map<string, OverlayChange>();
    const edgeMarks = new Map<string, OverlayChange>();
    const focus = new Set<string>();
    let added = 0;
    for (const id of targets.nodeIds) {
      marks.set(id, created.has(id) ? 'added' : 'modified');
      if (created.has(id)) {
        added++;
        focus.add(id);
      }
    }
    for (const id of targets.edgeIds) {
      edgeMarks.set(id, created.has(id) ? 'added' : 'modified');
      if (created.has(id)) added++;
    }
    // Prefer new objects and both ends of new links over unrelated edits.
    if (!added) for (const id of targets.nodeIds) focus.add(id);
    for (const id of targets.edgeIds) {
      if (added && !created.has(id)) continue;
      const edge = state.graph.getRelationship(id);
      if (edge) {
        focus.add(edge.sourceRef);
        focus.add(edge.targetRef);
      }
    }
    const overlay: ModelOverlay = {
      marks,
      edgeMarks,
      removedEdges: [],
      contextRemovals: new Map(),
    };
    const initial = latest.beforeDocument.entities.length === 0;
    return {
      turnId: latest.turnId,
      nodeIds: [...focus],
      initial,
      skip: initial && dock.skipInitialFrame,
      overlay,
      label: added
        ? `本轮新增 ${added}`
        : `本轮修改 ${marks.size + edgeMarks.size}`,
    };
  }, [
    latest,
    settledTurn,
    checkpoints.canRevert,
    changedTargetsByMessageId,
    state.graph,
    dock.skipInitialFrame,
  ]);
  const modelActionsBlocked = running || session.isDocumentLocked();
  const threadOpen = dock.open;
  useLayoutEffect(() => {
    if (!threadOpen || !focusNextDock.current) return;
    focusNextDock.current = false;
    commandBarRef.current
      ?.querySelector<HTMLElement>('[data-canvas-ai="dock"]')
      ?.focus({ preventScroll: true });
  }, [commandBarRef, threadOpen]);

  const prepareCanvas = useCallback(() => {
    closeDelivery();
    closeGlossary();
    suspendChainDebug();
  }, [closeDelivery, closeGlossary, suspendChainDebug]);

  const openCanvasAi = useCallback(() => {
    prepareCanvas();
    setDock((current) => (current.open ? current : { ...current, open: true }));
  }, [prepareCanvas]);
  const expandConversation = useCallback(() => {
    focusNextDock.current = true;
    openCanvasAi();
  }, [openCanvasAi]);
  const seenCheckpoint = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (running || !latest || latest.turnId === seenCheckpoint.current) return;
    // Follow an initial draft, but never replace a story the reader already had open.
    const readingExisting =
      surfaces.stageView.kind === 'story' &&
      (latest.beforeDocument.stories.some(
        ({ id }) => id === surfaces.selectedFlowId,
      ) ||
        latest.beforeDocument.journeys.some(
          ({ id }) => id === surfaces.selectedFlowId,
        ));
    if (readingExisting || surfaces.stageView.kind === 'variation_compare') {
      seenCheckpoint.current = latest.turnId;
      return;
    }
    if (latest.transactions[0]?.source !== 'agent') return;
    const { addedStoryIds, addedJourneyIds } = latest.changes;
    const flowId =
      addedJourneyIds[0] ??
      latest.afterDocument.stories.find(
        ({ id, kind }) => addedStoryIds.includes(id) && kind === 'primary',
      )?.id;
    if (!flowId) return;
    const frame = requestAnimationFrame(() => {
      seenCheckpoint.current = latest.turnId;
      enterStoryReview(flowId);
    });
    return () => cancelAnimationFrame(frame);
  }, [
    enterStoryReview,
    latest,
    running,
    surfaces.stageView.kind,
    surfaces.selectedFlowId,
  ]);
  const closeCanvasAi = useCallback(
    (restoreFocus = true) => {
      focusNextDock.current = false;
      restoreFocusOnClose.current =
        restoreFocus &&
        (commandBarRef.current?.contains(document.activeElement) ?? false);
      setDock((current) => ({ ...current, open: false }));
    },
    [commandBarRef],
  );
  useLayoutEffect(() => {
    if (threadOpen || !restoreFocusOnClose.current) return;
    restoreFocusOnClose.current = false;
    const toggle = commandBarRef.current?.querySelector<HTMLButtonElement>(
      '[data-canvas-thread-toggle]:not([hidden] *)',
    );
    if (toggle) toggle.focus({ preventScroll: true });
    else returnToCanvas();
  }, [commandBarRef, returnToCanvas, threadOpen]);

  const focusComposer = useCallback(() => {
    openCanvasAi();
    setComposerFocusToken((token) => token + 1);
  }, [openCanvasAi]);

  useEffect(() => {
    if (composerFocusToken)
      commandBarRef.current
        ?.querySelector<HTMLElement>('[data-canvas-composer]')
        ?.focus({ preventScroll: true });
  }, [commandBarRef, composerFocusToken]);

  const [stagedDraft, setComposerDraft] = useState<ComposerDraft>();
  const {
    draft: storyDraft,
    dismiss: dismissStoryComments,
    stage,
    submit: submitBatch,
  } = reviewComments;
  const storyComposerDraft = useMemo<ComposerDraft | undefined>(
    () =>
      storyDraft && {
        workspace: persistenceId,
        scope: storyDraft.batch.id,
        text: storyDraft.text,
        focus: { kind: 'canvas', storyReviewFocus: storyDraft.batch.focus },
        intent: { sketch: false },
        revision: storyDraft.revision,
        storyCommentBatchId: storyDraft.batch.id,
      },
    [persistenceId, storyDraft],
  );
  const composerDraft =
    storyComposerDraft ??
    (stagedDraft?.workspace === persistenceId ? stagedDraft : undefined);
  const nextTransientDraft = useRef(0);
  const stageComposerDraft = useCallback(
    (
      { focus, prompt, ...options }: CanvasAiIntent,
      bindRevision = false,
    ): StoryCommentStageResult => {
      const text = prompt?.trim();
      if (!text) return { accepted: false, reason: '草稿内容为空。' };
      if (running || !allowModelAction())
        return {
          accepted: false,
          reason: '当前模型正在更新，请等待本轮结束。',
        };
      const graph = session.getGraph();
      if (focus.kind === 'entities') {
        if (
          !focus.nodeIds.length ||
          focus.nodeIds.some((id) => !graph.getEntity(id))
        )
          return { accepted: false, reason: '草稿目标已变化，请重新选择。' };
        if (!matchesCanvasFocus(focus, session.getSelection()))
          session.selectNodes(focus.nodeIds);
      }
      if (focus.kind === 'relationship') {
        if (!graph.getRelationship(focus.edgeId))
          return { accepted: false, reason: '草稿目标已变化，请重新选择。' };
        if (!matchesCanvasFocus(focus, session.getSelection()))
          session.selectEdge(focus.edgeId);
      }
      if (focus.kind === 'what_if') setDismissedWhatIfFocus(null);
      if (focus.kind === 'canvas') session.clearSelection();
      const scope =
        bindRevision && options.readOnly
          ? JSON.stringify(['prepared', nextTransientDraft.current++])
          : undefined;
      dismissStoryComments();
      setComposerDraft({
        workspace: persistenceId,
        scope,
        text,
        focus,
        ...(bindRevision && { intent: options, revision: session.revision() }),
      });
      focusComposer();
      return { accepted: true };
    },
    [
      allowModelAction,
      dismissStoryComments,
      focusComposer,
      running,
      session,
      persistenceId,
    ],
  );

  const stageStoryComments = useCallback<StageStoryComments>(
    (batch) => {
      if (state.persistence.kind === 'conflict' || state.reloadError)
        return {
          accepted: false,
          reason: '当前模型不可修改，请处理工作区状态后重试。',
        };
      if (ai?.aiConfigured === false)
        return { accepted: false, reason: '请配置 AI 后再生成修订草稿。' };
      const { focus } = batch;
      const prompt = [
        '请按以下原话修订当前故事的修改意见。',
        ...focus.comments.map(
          ({ stepSequence, fieldName, comment }) =>
            `第 ${stepSequence} 步${fieldName ? ` · ${fieldName}` : ''}：\n${comment}`,
        ),
      ].join('\n\n');
      if (
        running ||
        !allowModelAction() ||
        !stage(batch, session.revision(), prompt)
      )
        return {
          accepted: false,
          reason: '当前模型正在更新，请等待本轮结束。',
        };
      setComposerDraft(undefined);
      openCanvasAi();
      return { accepted: true, onListExited: focusComposer };
    },
    [
      ai?.aiConfigured,
      allowModelAction,
      focusComposer,
      openCanvasAi,
      running,
      session,
      stage,
      state.persistence.kind,
      state.reloadError,
    ],
  );

  const dismissComposerDraft = useCallback(
    (expected?: ComposerDraft) => {
      if (!expected || expected.storyCommentBatchId)
        dismissStoryComments(expected?.storyCommentBatchId);
      if (!expected?.storyCommentBatchId)
        setComposerDraft((current) =>
          expected === undefined || current === expected ? undefined : current,
        );
    },
    [dismissStoryComments],
  );

  const completeComposerDraft = useCallback((expected: ComposerDraft) => {
    setComposerDraft((current) => {
      if (current !== expected) return current;
      if (!current.intent?.readOnly) return undefined;
      // Keep this object's read-only scope for follow-ups after the prefill was sent.
      return current.prefillSent ? current : { ...current, prefillSent: true };
    });
  }, []);

  const dispatchIntent = useCallback(
    async (
      {
        focus,
        prompt,
        readOnly,
        rehearsal,
        sketch: allowSketch = true,
      }: CanvasAiIntent,
      promptPrefix = '',
      composerScope?: string,
      submission?: { revision: number },
    ): Promise<boolean> => {
      if (running || !allowModelAction()) return false;
      const graph = session.getGraph();
      if (focus.kind === 'entities') {
        if (
          !focus.nodeIds.length ||
          focus.nodeIds.some((id) => !graph.getEntity(id))
        )
          return false;
        if (!matchesCanvasFocus(focus, session.getSelection()))
          session.selectNodes(focus.nodeIds);
      } else if (focus.kind === 'what_if') {
        if (!graph.getEntity(focus.entityId)) return false;
        setDismissedWhatIfFocus(null);
      } else if (focus.kind === 'relationship') {
        if (!graph.getRelationship(focus.edgeId)) return false;
        if (!matchesCanvasFocus(focus, session.getSelection()))
          session.selectEdge(focus.edgeId);
      } else {
        session.clearSelection();
        setSelectedScope(null);
      }
      const active = document.activeElement;
      if (
        focus.kind !== 'what_if' &&
        !threadOpen &&
        (deliveryOpen ||
          !(active?.isConnected && workspaceRef.current?.contains(active)))
      )
        focusNextDock.current = true;
      prepareCanvas();
      const text = prompt?.trim();
      if (!text || ai?.aiConfigured === false) {
        openCanvasAi();
        if (focus.kind === 'what_if' && !text)
          setComposerFocusToken((token) => token + 1);
        return !text;
      }

      setDock({ ...closedDock, open: true, skipInitialFrame: !allowSketch });
      const turnFocus =
        focus.kind === 'what_if'
          ? focus
          : {
              ...focus,
              ...(readOnly || focus.readOnly
                ? { readOnly: true as const }
                : !rehearsal && focus.kind !== 'canvas'
                  ? { inquiry: 'trace' as const }
                  : {}),
              ...(rehearsal && focus.kind !== 'relationship' && { rehearsal }),
            };
      const result = await submit(text, turnFocus, promptPrefix, {
        composerScope,
        revision:
          submission?.revision ??
          (focus.kind === 'canvas' && focus.storyReviewFocus
            ? session.revision()
            : undefined),
      });
      if (currentWorkspace.current !== persistenceId || result.cancelled)
        return false;
      if (!result.success)
        setDock((current) => ({ ...current, error: result.error }));
      return result.success;
    },
    [
      running,
      allowModelAction,
      session,
      setSelectedScope,
      threadOpen,
      deliveryOpen,
      workspaceRef,
      prepareCanvas,
      ai?.aiConfigured,
      openCanvasAi,
      submit,
      persistenceId,
    ],
  );

  const submitStoryComments = useCallback(
    (batchId: string, intent: CanvasAiIntent) => {
      const revision = session.revision();
      return submitBatch(batchId, revision, () =>
        dispatchIntent({ ...intent, sketch: false }, '', batchId, { revision }),
      );
    },
    [dispatchIntent, session, submitBatch],
  );

  const submitGuided = useCallback(
    async (
      intent: CanvasAiIntent,
      phase: Exclude<GuidedModelingPhase, 'start'>,
      composerScope?: string,
      discussionContext = '',
    ) => {
      const { focus } = intent;
      if (focus.kind === 'what_if') return false;
      const guidedModeling =
        phase === 'discuss' &&
        focus.kind === 'canvas' &&
        !agent.messages.length &&
        !state.document.entities.length
          ? 'start'
          : phase;
      const guidedFocus: CanvasAiIntent['focus'] =
        focus.kind === 'canvas'
          ? { ...focus, guidedModeling }
          : { ...focus, guidedModeling: phase };
      const sent = await dispatchIntent(
        { ...intent, focus: guidedFocus },
        phase === 'discuss' ? discussionContext : '',
        composerScope,
        { revision: state.persistenceRevision },
      );
      if (
        sent &&
        phase === 'handover' &&
        currentWorkspace.current === persistenceId
      )
        setGuided(false);
      return sent;
    },
    [
      agent.messages.length,
      dispatchIntent,
      persistenceId,
      state.persistenceRevision,
      state.document.entities.length,
    ],
  );

  const startImportedSketch = useCallback(
    async (prompt: string) => {
      if (session.getDocument().entities.length !== 0) {
        setDock({
          ...closedDock,
          open: true,
          error: '画布已有业务对象，请核对导入的原文后再发送。',
        });
        return false;
      }
      return dispatchIntent(
        {
          focus: { kind: 'canvas', ...(guided && { guidedModeling: 'start' }) },
          prompt,
        },
        guided ? '' : importedSourcePrefix,
      );
    },
    [session, guided, dispatchIntent],
  );

  const retryLastTurn = useCallback(
    async (parentId: string | null) => {
      if (running || ai?.aiConfigured === false || !allowModelAction()) return;
      setDock({ ...closedDock, open: true });
      const result = await reload(parentId);
      if (
        currentWorkspace.current === persistenceId &&
        result &&
        !result.success &&
        !result.cancelled
      )
        setDock((current) => ({ ...current, error: result.error }));
    },
    [running, ai?.aiConfigured, allowModelAction, reload, persistenceId],
  );

  useEffect(() => {
    let active = true;
    void window.evidenceAPI.agent
      .publishCanvasContext({ rootPath: project.rootPath, selection })
      .catch((error: unknown) => {
        // Selection is advisory. A newer workspace revision supersedes its acknowledgement.
        if (
          !active ||
          (error instanceof Error && error.message === 'STALE_RESPONSE')
        )
          return;
        console.warn('Failed to publish canvas selection', error);
      });
    return () => {
      active = false;
    };
  }, [project.rootPath, selection]);

  return {
    ai,
    agent,
    liveModel,
    checkpoints,
    changedTargetsByMessageId,
    modelActionsBlocked,
    dock,
    guided,
    setGuided,
    submitGuided,
    startImportedSketch,
    retryLastTurn,
    threadOpen,
    dismissedWhatIfFocus,
    dismissWhatIfFocus: setDismissedWhatIfFocus,
    focusComposer,
    dispatchIntent,
    composerDraft,
    stageComposerDraft,
    stageStoryComments,
    submitStoryComments,
    completeComposerDraft,
    dismissComposerDraft,
    openCanvasAi,
    expandConversation,
    closeCanvasAi,
    graphChanges,
  };
};

export type EditorModeling = ReturnType<typeof useEditorModeling>;
