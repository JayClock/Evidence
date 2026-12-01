import {
  canvasContextFor,
  matchesCanvasFocus,
  type AgentTurnFocus,
  type InquiryFocus,
} from '@evidence-poc/desktop-contracts/agentIpc';
import type { CanvasAiIntent } from '@evidence-poc/desktop-contracts/canvas';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isEvidenceEntity,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import {
  usePiConversation,
  usePatchReview,
} from '@evidence-poc/desktop-feature-agent';
import { useLiveModelBridge } from '../../state/useLiveModelBridge';
import { useAiConfiguration } from '../../state/AiConfiguration';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';

export type CanvasAiMode =
  | { readonly kind: 'idle' }
  | {
      readonly kind: 'global';
      readonly error: string | null;
      readonly frameAddedIds: readonly string[] | null;
    }
  | {
      readonly kind: 'anchored';
      readonly focus: InquiryFocus;
      readonly error: string | null;
    };

const idle = { kind: 'idle' } as const;
const canvasFocus = { kind: 'canvas' } as const;
const sketchPrompt =
  '请从以下业务场景提取有依据的业务记录，按邀请投标、投标、签约、履约归类，使用 batch_add_evidence_stubs 批量铺设凭证。只写业务事实，不记录资料出处和摘录；未知留空，不强行补齐阶段。\n\n业务场景：\n';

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
    selectedFlowId,
    layout: { isDeliveryOpen, closeDelivery },
    clearFlow,
    returnToCanvas,
    allowModelAction,
    setSelectedScope,
  } = surfaces;
  const ai = useAiConfiguration();
  const [mode, setMode] = useState<CanvasAiMode>(idle);
  const [composerFocusToken, setComposerFocusToken] = useState(0);
  const returnFocus = useRef<HTMLElement | null>(null);
  const patchReview = usePatchReview(session);
  const liveModel = useLiveModelBridge(
    project.rootPath,
    session,
    initialDocument,
  );
  const agent = usePiConversation(
    window.evidenceAPI.agent,
    project.rootPath,
    liveModel.prompt,
  );
  const { running, submit, reset } = agent;
  const reviewPending = patchReview.review !== null;
  const modelActionsBlocked =
    running || session.isDocumentLocked() || reviewPending;
  const canStartAiTurn = useCallback(
    () => !running && allowModelAction(),
    [running, allowModelAction],
  );
  const allowConversation =
    !ledgerActive && !isDeliveryOpen && selectedFlowId === null;
  const review = patchReview.review;
  const retainThread = review?.transactions[0].source === 'agent';
  const anchorDeleted =
    mode.kind === 'anchored' &&
    (mode.focus.kind === 'entities'
      ? mode.focus.nodeIds.some((id) => !state.graph.getEntity(id))
      : !state.graph.getRelationship(mode.focus.edgeId));
  const anchorMissing =
    mode.kind === 'anchored' &&
    !matchesCanvasFocus(mode.focus, selection) &&
    !(retainThread && anchorDeleted);
  const canvasAiSession = !allowConversation || anchorMissing ? idle : mode;

  const threadOpen =
    canvasAiSession.kind === 'anchored' ||
    (canvasAiSession.kind === 'global' &&
      (state.document.entities.length > 0 || retainThread));

  useEffect(() => {
    if (mode !== canvasAiSession) {
      returnFocus.current = null;
      setMode(idle);
    }
  }, [mode, canvasAiSession]);

  const prepareCanvas = useCallback(() => {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      active !== document.body &&
      !active.closest(
        '[data-canvas-ai], [data-canvas-ai-trigger], [role="dialog"]',
      )
    )
      returnFocus.current = active;
    clearFlow();
    closeDelivery();
    returnToGraph();
  }, [clearFlow, closeDelivery, returnToGraph]);

  const closeCanvasAi = useCallback(() => {
    setMode(idle);
    const previous = returnFocus.current;
    returnFocus.current = null;
    const active = document.activeElement;
    if (
      active !== document.body &&
      active?.isConnected &&
      !active.closest('[data-canvas-ai], [data-canvas-ai-trigger]')
    )
      return;
    if (previous?.isConnected && !previous.closest('[inert], [hidden]')) {
      previous.focus({ preventScroll: true });
      if (document.activeElement === previous) return;
    }
    returnToCanvas();
  }, [returnToCanvas]);

  const focusComposer = useCallback(() => {
    if (session.getPendingReview()) {
      allowModelAction();
      return;
    }
    prepareCanvas();
    setComposerFocusToken((token) => token + 1);
  }, [allowModelAction, prepareCanvas, session]);

  useEffect(() => {
    if (composerFocusToken)
      canvasStageRef.current
        ?.querySelector<HTMLElement>('[data-canvas-composer]')
        ?.focus({ preventScroll: true });
  }, [canvasStageRef, composerFocusToken]);

  const submitCanvasAi = useCallback(
    async (text: string, focus: AgentTurnFocus) => {
      if (ai?.aiConfigured === false)
        return { success: false as const, error: '请先配置 AI 模型。' };
      if (!canStartAiTurn())
        return { success: false as const, error: '请先完成当前修改复核。' };
      return submit(text, focus);
    },
    [ai?.aiConfigured, canStartAiTurn, submit],
  );

  const submitGlobal = async (text: string): Promise<boolean> => {
    if (!canStartAiTurn() || ai?.aiConfigured === false) return false;
    const empty = session.getDocument().entities.length === 0;
    const turn = {
      kind: 'global' as const,
      error: null,
      frameAddedIds: null,
    };
    if (mode.kind !== 'global') {
      prepareCanvas();
      reset();
    }
    setMode(turn);
    setSelectedScope(null);
    const result = await submitCanvasAi(
      empty ? sketchPrompt + text : text,
      canvasFocus,
    );
    const pending = session.getPendingReview();
    const beforeIds = new Set(pending?.before.entities.map(({ id }) => id));
    const added =
      pending?.after.entities
        .filter(
          (entity) => isEvidenceEntity(entity) && !beforeIds.has(entity.id),
        )
        .map(({ id }) => id) ?? [];
    const error = !result.success
      ? result.error
      : empty && added.length === 0
        ? '未生成新凭证，请补充可识别的业务记录后再试。'
        : null;
    setMode((current) =>
      current === turn
        ? {
            ...current,
            error,
            frameAddedIds: added.length ? added : null,
          }
        : current,
    );
    return error === null;
  };

  const openAnchored = async ({
    focus,
    prompt,
    readOnly,
  }: CanvasAiIntent): Promise<boolean> => {
    if (!canStartAiTurn()) return false;
    const graph = session.getGraph();
    if (focus.kind === 'entities') {
      if (
        !focus.nodeIds.length ||
        focus.nodeIds.some((id) => !graph.getEntity(id))
      )
        return false;
      if (!matchesCanvasFocus(focus, session.getSelection()))
        session.selectNodes(focus.nodeIds);
    } else {
      if (!graph.getRelationship(focus.edgeId)) return false;
      session.selectEdge(focus.edgeId);
    }
    prepareCanvas();
    if (
      mode.kind !== 'anchored' ||
      !matchesCanvasFocus(mode.focus, session.getSelection())
    )
      reset();
    const pinned = { ...focus, inquiry: 'trace' as const };
    const turn = { kind: 'anchored' as const, focus: pinned, error: null };
    setMode(turn);
    if (!prompt) return true;
    const result = await submitCanvasAi(prompt, {
      ...pinned,
      ...(readOnly && { readOnly: true }),
    });
    if (!result.success)
      setMode((current) =>
        current === turn ? { ...turn, error: result.error } : current,
      );
    return result.success;
  };
  const clearFrame = useCallback(
    () =>
      setMode((current) =>
        current.kind === 'global' && current.frameAddedIds
          ? { ...current, frameAddedIds: null }
          : current,
      ),
    [],
  );
  const canKeepPatch = reviewPending && !running && !session.isDocumentLocked();

  useEffect(() => {
    void window.evidenceAPI.agent.publishCanvasContext({
      rootPath: project.rootPath,
      context: canvasContextFor(project.rootPath, state.graph, selection),
    });
  }, [project.rootPath, state.graph, selection]);

  return {
    ai,
    agent,
    liveModel,
    patchReview,
    modelActionsBlocked,
    canvasAiSession,
    threadOpen,
    focusComposer,
    openAnchored,
    closeCanvasAi,
    submitGlobal,
    submitCanvasAi,
    clearFrame,
    canKeepPatch,
    canRevertPatch: canKeepPatch && patchReview.review?.revertable === true,
  };
};

export type EditorModeling = ReturnType<typeof useEditorModeling>;
