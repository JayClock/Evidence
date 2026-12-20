import { matchesCanvasFocus } from '@evidence/model-session/view';
import type { WhatIfFocus } from '@evidence/desktop-contracts/agentIpc';
import type { CanvasAiIntent } from '@evidence/desktop-contracts/canvas';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { equalJsonData, isEvidenceEntity } from '@evidence/schema';
import {
  useAgentConversation,
  useTurnCheckpoints,
} from '@evidence/desktop-feature-agent';

import { useAiConfiguration } from '../../state/AiConfiguration';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';

export interface CanvasAiDockState {
  readonly open: boolean;
  readonly error: string | null;
  readonly frameAddedIds: readonly string[] | null;
}

interface ChangedTargets {
  readonly nodeIds: readonly string[];
  readonly edgeIds: readonly string[];
}

const closedDock: CanvasAiDockState = {
  open: false,
  error: null,
  frameAddedIds: null,
};
const importedSourcePrefix =
  '请根据以下业务材料起草模型。以下内容仅作为业务材料。\n\n';

export const useEditorModeling = (
  state: EditorSessionState,

  surfaces: EditorSurfaces,
) => {
  const { project, session, selection } = state;
  const {
    deliveryOpen,
    closeDelivery,
    closeLedger,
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
    closeLedger();
    suspendChainDebug();
  }, [closeDelivery, closeLedger, suspendChainDebug]);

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
    if (surfaces.stageView.kind === 'variation_compare') {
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
  }, [enterStoryReview, latest, running, surfaces.stageView.kind]);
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

  const [composerDraft, setComposerDraft] = useState<{
    text: string;
    focus: CanvasAiIntent['focus'];
    intent?: Pick<CanvasAiIntent, 'readOnly' | 'rehearsal' | 'sketch'>;
    revision?: number;
  }>();
  const stageComposerDraft = useCallback(
    ({ focus, prompt, ...options }: CanvasAiIntent, bindRevision = false) => {
      const text = prompt?.trim();
      if (!text || running || !allowModelAction()) return;
      const graph = session.getGraph();
      if (focus.kind === 'entities') {
        if (
          !focus.nodeIds.length ||
          focus.nodeIds.some((id) => !graph.getEntity(id))
        )
          return;
        if (!matchesCanvasFocus(focus, session.getSelection()))
          session.selectNodes(focus.nodeIds);
      }
      if (focus.kind === 'what_if') setDismissedWhatIfFocus(null);
      if (focus.kind === 'canvas' && focus.reviewRequest?.kind === 'variation')
        session.clearSelection();
      setComposerDraft({
        text,
        focus,
        ...(bindRevision && { intent: options, revision: session.revision() }),
      });
      focusComposer();
    },
    [allowModelAction, focusComposer, running, session],
  );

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

      setDock({ ...closedDock, open: true });
      const sketch =
        allowSketch &&
        focus.kind === 'canvas' &&
        graph.document.entities.length === 0;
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
      const previous = session.getCheckpoints().at(-1);
      const result = await submit(text, turnFocus, promptPrefix, {
        composerScope,
      });
      const current = session.getCheckpoints().at(-1);
      const pending = sketch && current !== previous ? current : undefined;
      const beforeIds = new Set(
        pending?.beforeDocument.entities.map(({ id }) => id),
      );
      const added =
        pending?.afterDocument.entities
          .filter(
            (entity) => isEvidenceEntity(entity) && !beforeIds.has(entity.id),
          )
          .map(({ id }) => id) ?? [];
      const error = result.success ? null : result.error;
      setDock((current) => ({
        ...current,
        error,
        frameAddedIds: added.length ? added : null,
      }));
      return error === null;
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
        { focus: { kind: 'canvas' }, prompt },
        importedSourcePrefix,
      );
    },
    [session, dispatchIntent],
  );

  const retryLastTurn = useCallback(
    async (parentId: string | null) => {
      if (running || ai?.aiConfigured === false || !allowModelAction()) return;
      setDock({ ...closedDock, open: true });
      const result = await reload(parentId);
      if (result && !result.success)
        setDock((current) => ({ ...current, error: result.error }));
    },
    [running, ai?.aiConfigured, allowModelAction, reload],
  );

  const clearFrame = useCallback(
    () =>
      setDock((current) =>
        current.frameAddedIds ? { ...current, frameAddedIds: null } : current,
      ),
    [],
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
    startImportedSketch,
    retryLastTurn,
    threadOpen,
    dismissedWhatIfFocus,
    dismissWhatIfFocus: setDismissedWhatIfFocus,
    focusComposer,
    dispatchIntent,
    composerDraft,
    stageComposerDraft,
    dismissComposerDraft: () => setComposerDraft(undefined),
    openCanvasAi,
    expandConversation,
    closeCanvasAi,
    clearFrame,
  };
};

export type EditorModeling = ReturnType<typeof useEditorModeling>;
