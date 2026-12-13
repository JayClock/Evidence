import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { CameraFollowMode } from '@evidence/canvas-interaction';
import type { ModelSession } from '@evidence/model-session';
import { toast } from '@evidence/desktop-ui-kit';
import {
  type CanvasViewMode,
  type CanvasViewportMemory,
} from '@evidence/desktop-feature-canvas';
import { useWorkspaceLayoutState } from '../../state/useWorkspaceLayoutState';
import { useWorkbenchLens } from '../../state/useWorkbenchLens';

import type { EvidenceSettingsApi } from '@evidence/desktop-contracts/settings';

export const useEditorSurfaces = (
  session: ModelSession,
  preferences: EvidenceSettingsApi,
) => {
  const canvasStageRef = useRef<HTMLDivElement>(null);
  const commandBarRef = useRef<HTMLDivElement>(null);
  const allowModelAction = useCallback(() => {
    if (session.isDocumentLocked()) {
      toast.info('当前模型正在更新，请等待本轮结束。', {
        id: 'editor-model-locked',
      });
      return false;
    }
    return true;
  }, [session]);
  const lens = useWorkbenchLens(preferences);
  const { canvasLens, showReview, showEngineering, closeDelivery } = lens;
  const layout = useWorkspaceLayoutState();
  const { openInspector } = layout;
  const [engineeringTab, setEngineeringTab] = useState<
    'contract' | 'chain' | 'health'
  >('contract');
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const inspectEngineering = useCallback(
    (tab: typeof engineeringTab) => {
      showEngineering();
      openInspector();
      setEngineeringTab(tab);
    },
    [showEngineering, openInspector],
  );
  const openLedger = useCallback(() => {
    inspectEngineering('health');
    setLedgerOpen(true);
  }, [inspectEngineering]);
  const closeLedger = useCallback(() => setLedgerOpen(false), []);
  const [domainFocus, setDomainFocus] = useState<{
    contextRef: string;
    storyId?: string;
    stepRef?: string;
  } | null>(null);
  const openDomain = useCallback(
    (contextRef: string) => {
      setDomainFocus({ contextRef });
      session.select(contextRef);
    },
    [session],
  );
  const exitDomain = useCallback(() => {
    setDomainFocus(null);
    session.clearSelection();
    canvasStageRef.current?.focus({ preventScroll: true });
  }, [session]);
  const [selectedScope, setSelectedScope] = useState<string | null>(null);
  const [selectedFlowId, setSelectedFlowId] = useState<string | null>(null);
  const [activeFlowStep, setActiveFlowStep] = useState<number | null>(null);
  const [previewFlowStep, setPreviewFlowStep] = useState<number | null>(null);
  const [collapsedContextIds, setCollapsedContextIds] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const setContextCollapsed = useCallback((id: string, collapsed: boolean) => {
    setCollapsedContextIds((current) => {
      if (current.has(id) === collapsed) return current;
      const next = new Set(current);
      if (collapsed) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);
  const viewMode: CanvasViewMode =
    canvasLens === 'engineering' ? 'standard' : 'simplified';
  const canvasMemory = useRef<CanvasViewportMemory['current']>(null);
  const [focusWhatIf, setFocusWhatIf] = useState(false);
  const clearWhatIfFocus = useCallback(() => setFocusWhatIf(false), []);
  const [cameraFollowMode, setCameraFollowMode] =
    useState<CameraFollowMode>('auto');
  const restoreStepReceipt = useCallback(() => {
    session.clearSelection();
  }, [session]);
  const selectFlow = useCallback(
    (id: string | null, step: number | null = null) => {
      setFocusWhatIf(false);
      setSelectedFlowId(id);
      setActiveFlowStep(step);
      setPreviewFlowStep(null);
      setCameraFollowMode('auto');
      if (id !== null) restoreStepReceipt();
    },
    [restoreStepReceipt],
  );
  const selectFlowStep = useCallback(
    (step: number | null) => {
      setActiveFlowStep(step);
      setPreviewFlowStep(null);
      restoreStepReceipt();
    },
    [restoreStepReceipt],
  );
  const escapeFlow = useCallback(() => {
    restoreStepReceipt();
    canvasStageRef.current?.focus({ preventScroll: true });
  }, [restoreStepReceipt]);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const returnToCanvas = useCallback(() => {
    const canvas = canvasStageRef.current;
    if (canvas === null) return;
    const selected = canvas.querySelector<HTMLElement | SVGElement>(
      '[data-node-id][aria-pressed="true"], [data-edge-id][aria-pressed="true"]',
    );
    (selected ?? canvas).focus({ preventScroll: true });
  }, []);
  const openWhatIf = useCallback(() => {
    showReview();
    openInspector();
    restoreStepReceipt();
    setFocusWhatIf(true);
  }, [showReview, openInspector, restoreStepReceipt]);
  const [storyViewMode, setStoryViewMode] = useState<'script' | 'playback'>(
    'script',
  );
  const enterStoryReview = useCallback(
    (flowId: string, step: number | null = null) => {
      closeDelivery();
      showReview();
      openInspector();
      setDomainFocus(null);
      setStoryViewMode('script');
      setSelectedScope(null);
      selectFlow(flowId, step);
    },
    [closeDelivery, showReview, openInspector, selectFlow],
  );
  useLayoutEffect(() => setPreviewFlowStep(null), [layout.sidebarOpen]);
  return {
    ...lens,
    viewMode,
    engineeringTab,
    setEngineeringTab,
    inspectEngineering,
    ledgerOpen,
    openLedger,
    closeLedger,
    domainFocus,
    setDomainFocus,
    openDomain,
    exitDomain,
    selectedScope,
    setSelectedScope,
    selectedFlowId,
    selectFlow,
    enterStoryReview,
    storyViewMode,
    setStoryViewMode,
    restoreStepReceipt,
    escapeFlow,
    activeFlowStep,
    selectFlowStep,
    previewFlowStep,
    setPreviewFlowStep,
    collapsedContextIds,
    setContextCollapsed,
    canvasMemory,
    openWhatIf,
    focusWhatIf,
    clearWhatIfFocus,
    cameraFollowMode,
    setCameraFollowMode,
    canvasStageRef,
    commandBarRef,
    workspaceRef,
    returnToCanvas,
    allowModelAction,
    layout,
  };
};

export type EditorSurfaces = ReturnType<typeof useEditorSurfaces>;
