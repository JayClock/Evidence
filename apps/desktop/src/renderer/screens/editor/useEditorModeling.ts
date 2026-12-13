import { matchesCanvasFocus } from '@evidence/model-session';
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
import {
  equalJsonData,
  isEvidenceEntity,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  useAgentConversation,
  checkpointFlowId,
  readStorySuggestions,
  useTurnCheckpoints,
} from '@evidence/desktop-feature-agent';
import { useLiveModelBridge } from '../../state/useLiveModelBridge';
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
  initialDocument: DomainModelDocument,
  surfaces: EditorSurfaces,
) => {
  const { project, session, selection } = state;
  const {
    workspaceView: { returnToGraph },
    ledgerActive,
    canvasStageRef,
    layout: { isDeliveryOpen, closeDelivery },
    returnToCanvas,
    allowModelAction,
    setSelectedScope,
    enterStoryReview,
    selectedFlowId,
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
  const liveModel = useLiveModelBridge(
    project.rootPath,
    session,
    initialDocument,
  );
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
  const allowConversation = !ledgerActive && !isDeliveryOpen;
  const threadOpen = allowConversation && dock.open;

  useEffect(() => {
    if (!allowConversation)
      setDock((current) =>
        current.open ? { ...current, open: false } : current,
      );
  }, [allowConversation]);
  useEffect(() => {
    if (!threadOpen || !focusNextDock.current) return;
    focusNextDock.current = false;
    canvasStageRef.current
      ?.querySelector<HTMLElement>('[data-canvas-ai="dock"]')
      ?.focus();
  }, [canvasStageRef, threadOpen]);

  const prepareCanvas = useCallback(() => {
    if (isDeliveryOpen) closeDelivery();
    if (ledgerActive) returnToGraph();
  }, [closeDelivery, isDeliveryOpen, ledgerActive, returnToGraph]);

  const openCanvasAi = useCallback(() => {
    setDock((current) => (current.open ? current : { ...current, open: true }));
  }, []);
  const seenCheckpoint = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (running || !latest || latest.turnId === seenCheckpoint.current) return;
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
  }, [enterStoryReview, latest, running]);
  const storySuggestions = useMemo(() => {
    const turn = history.findLast(
      (checkpoint) =>
        checkpoint.transactions[0]?.source === 'agent' &&
        checkpointFlowId(checkpoint) === selectedFlowId,
    );
    const message =
      turn &&
      agent.messages.find(
        ({ id, role }) => id === turn.turnId && role === 'assistant',
      );
    if (!message) return [];
    const text =
      typeof message.content === 'string'
        ? message.content
        : message.content
            .map((part) => (part.type === 'text' ? part.text : ''))
            .join('\n');
    return readStorySuggestions(text);
  }, [agent.messages, history, selectedFlowId]);

  const closeCanvasAi = useCallback(() => {
    restoreFocusOnClose.current =
      document.activeElement?.closest('[data-canvas-ai="dock"]') != null;
    setDock((current) => ({ ...current, open: false }));
  }, []);
  useLayoutEffect(() => {
    if (threadOpen || !restoreFocusOnClose.current) return;
    restoreFocusOnClose.current = false;
    const toggle = canvasStageRef.current?.querySelector<HTMLButtonElement>(
      '[data-canvas-thread-toggle]:not([hidden] *)',
    );
    if (toggle) toggle.focus({ preventScroll: true });
    else returnToCanvas();
  }, [canvasStageRef, returnToCanvas, threadOpen]);

  const focusComposer = useCallback(() => {
    prepareCanvas();
    setComposerFocusToken((token) => token + 1);
  }, [prepareCanvas]);

  useEffect(() => {
    if (composerFocusToken)
      canvasStageRef.current
        ?.querySelector<HTMLElement>('[data-canvas-composer]')
        ?.focus({ preventScroll: true });
  }, [canvasStageRef, composerFocusToken]);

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
        (!allowConversation ||
          !(active?.isConnected && canvasStageRef.current?.contains(active)))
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
      const result = await submit(text, turnFocus, promptPrefix);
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
      allowConversation,
      canvasStageRef,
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
    void window.evidenceAPI.agent.publishCanvasContext({
      rootPath: project.rootPath,
      selection,
    });
  }, [project.rootPath, selection]);

  return {
    ai,
    agent,
    liveModel,
    checkpoints,
    storySuggestions,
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
    openCanvasAi,
    closeCanvasAi,
    clearFrame,
  };
};

export type EditorModeling = ReturnType<typeof useEditorModeling>;
