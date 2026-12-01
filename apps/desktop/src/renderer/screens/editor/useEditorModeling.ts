import {
  canvasContextFor,
  matchesCanvasFocus,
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

export const useEditorModeling = (
  state: EditorSessionState,
  initialDocument: DomainModelDocument,
  surfaces: EditorSurfaces,
) => {
  const { project } = state;
  const {
    workspaceView,
    ledgerActive,
    clearFlow,
    returnToCanvas,
    setSelectedScope,
  } = surfaces;
  const ai = useAiConfiguration();
  const [inquiry, setInquiry] = useState<InquiryFocus | null>(null);
  const [stormingOpen, setStormingOpen] = useState(false);
  const [stormingFocus, setStormingFocus] = useState(0);
  const [stormingBusy, setStormingBusy] = useState(false);
  const [stormingError, setStormingError] = useState<string | null>(null);
  const [stormingFrame, setStormingFrame] = useState<readonly string[] | null>(
    null,
  );
  const stormingReturnFocus = useRef<HTMLElement | null>(null);
  const patchReview = usePatchReview(state.session);
  const liveModel = useLiveModelBridge(
    project.rootPath,
    state.session,
    initialDocument,
  );
  const agent = usePiConversation(
    window.evidenceAPI.agent,
    project.rootPath,
    liveModel.prompt,
  );
  const startStorming = useCallback(() => {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      !active.closest('[data-canvas-storming]')
    ) {
      stormingReturnFocus.current = active;
    }
    setInquiry(null);
    clearFlow();
    workspaceView.returnToGraph();
    setStormingOpen(true);
    setStormingFocus((token) => token + 1);
  }, [clearFlow, workspaceView.returnToGraph]);

  const closeStorming = useCallback(() => {
    setStormingOpen(false);
    const previous = stormingReturnFocus.current;
    stormingReturnFocus.current = null;
    if (
      previous?.isConnected &&
      previous !== document.body &&
      !previous.closest('[inert], [hidden]')
    ) {
      previous.focus({ preventScroll: true });
    } else {
      returnToCanvas();
    }
  }, [returnToCanvas]);

  const submitStorming = async (text: string): Promise<boolean> => {
    if (
      agent.running ||
      state.session.isDocumentLocked() ||
      patchReview.hasPending() ||
      ai?.aiConfigured === false
    )
      return false;
    setStormingOpen(true);
    setStormingBusy(true);
    setStormingError(null);
    setSelectedScope(null);
    clearFlow();
    workspaceView.returnToGraph();
    const result = await agent.submit(
      '请从以下业务场景提取有依据的业务记录，按邀请投标、投标、签约、履约归类，使用 batch_add_evidence_stubs 批量铺设凭证。只写业务事实，不记录资料出处和摘录；未知留空，不强行补齐阶段。\n\n业务场景：\n' +
        text,
      { kind: 'canvas' },
    );
    setStormingBusy(false);
    const pending = state.session.getPendingReview();
    const before = new Set(pending?.before.entities.map(({ id }) => id));
    const frame =
      pending?.after.entities
        .filter((entity) => isEvidenceEntity(entity) && !before.has(entity.id))
        .map(({ id }) => id) ?? [];
    if (frame.length === 0) {
      setStormingError(
        result.success
          ? '未生成新凭证，请补充可识别的业务记录后再试。'
          : result.error,
      );
      return false;
    }
    setStormingFrame(frame);
    if (
      document.activeElement === document.body ||
      document.activeElement?.closest('[data-canvas-storming]')
    ) {
      closeStorming();
    } else {
      setStormingOpen(false);
    }
    return true;
  };

  const selection = state.selection;
  const modelActionsBlocked =
    agent.running ||
    state.session.isDocumentLocked() ||
    patchReview.review !== null;
  const inquiryFocus =
    !ledgerActive &&
    !surfaces.selectedFlowId &&
    inquiry &&
    matchesCanvasFocus(inquiry, selection)
      ? inquiry
      : null;
  const canKeepPatch =
    !ledgerActive &&
    patchReview.review !== null &&
    !agent.running &&
    !state.session.isDocumentLocked();
  const canRevertPatch =
    canKeepPatch && patchReview.review?.revertable === true;
  useEffect(() => {
    if (inquiry !== null && inquiryFocus === null) setInquiry(null);
  }, [inquiry, inquiryFocus]);

  const closeInquiry = useCallback(() => setInquiry(null), []);
  const openInquiry = (
    focus: InquiryFocus,
    prompt?: string,
    readOnly = false,
  ) => {
    if (
      agent.running ||
      state.session.isDocumentLocked() ||
      patchReview.hasPending()
    )
      return;
    const graph = state.session.getGraph();
    if (focus.kind === 'entities') {
      if (
        !focus.nodeIds.length ||
        focus.nodeIds.some((id) => !graph.getEntity(id))
      )
        return;
      if (!matchesCanvasFocus(focus, state.session.getSelection()))
        state.session.selectNodes(focus.nodeIds);
    } else {
      if (!graph.getRelationship(focus.edgeId)) return;
      state.session.selectEdge(focus.edgeId);
    }
    clearFlow();
    setStormingOpen(false);
    const pinned = { ...focus, inquiry: 'trace' as const };
    setInquiry(pinned);
    agent.reset();
    if (prompt && ai?.aiConfigured !== false)
      void agent.submit(prompt, {
        ...pinned,
        ...(readOnly && { readOnly: true }),
      });
  };
  const dispatchIntent = modelActionsBlocked
    ? undefined
    : (intent: CanvasAiIntent) =>
        openInquiry(intent.focus, intent.prompt, intent.readOnly);

  const clearStormingFrame = useCallback(() => setStormingFrame(null), []);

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
    startStorming,
    closeStorming,
    submitStorming,
    stormingOpen,
    stormingFocus,
    stormingBusy,
    stormingError,
    stormingFrame,
    clearStormingFrame,
    inquiryFocus,
    dispatchIntent,
    openInquiry,
    closeInquiry,
    canKeepPatch,
    canRevertPatch,
  };
};

export type EditorModeling = ReturnType<typeof useEditorModeling>;
