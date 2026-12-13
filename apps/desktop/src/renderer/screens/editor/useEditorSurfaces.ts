import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { ImperativePanelHandle } from 'react-resizable-panels';
import type { CameraFollowMode } from '@evidence/canvas-interaction';
import type { ModelSession } from '@evidence/model-session';
import { toast } from '@evidence/desktop-ui-kit';
import {
  type CanvasViewMode,
  type CanvasViewportMemory,
} from '@evidence/desktop-feature-canvas';
import { useWorkspaceLayoutState } from '../../state/useWorkspaceLayoutState';
import { useWorkbenchMode } from '../../state/useWorkbenchMode';

import type { EvidenceSettingsApi } from '@evidence/desktop-contracts/settings';

export const useEditorSurfaces = (
  session: ModelSession,
  preferences: EvidenceSettingsApi,
) => {
  const canvasStageRef = useRef<HTMLDivElement>(null);
  const allowModelAction = useCallback(() => {
    if (session.isDocumentLocked()) {
      toast.info('当前模型正在更新，请等待本轮结束。', {
        id: 'editor-model-locked',
      });
      return false;
    }
    return true;
  }, [session]);
  const mode = useWorkbenchMode(preferences);
  const { workbenchMode, ledgerActive, showReview, showEngineering } = mode;
  const canvasLens =
    workbenchMode === 'engineering'
      ? ('engineering' as const)
      : ('business' as const);
  const toggleCanvasLens = useCallback(() => {
    if (workbenchMode === 'engineering') showReview();
    else showEngineering();
  }, [workbenchMode, showReview, showEngineering]);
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
  const [showStepProperties, setShowStepProperties] = useState(false);
  const restoreStepReceipt = useCallback(() => {
    setShowStepProperties(false);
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
  const rightRail = useRef<ImperativePanelHandle>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const returnToCanvas = useCallback(() => {
    const canvas = canvasStageRef.current;
    if (canvas === null) return;
    const selected = canvas.querySelector<HTMLElement | SVGElement>(
      '[data-node-id][aria-pressed="true"], [data-edge-id][aria-pressed="true"]',
    );
    (selected ?? canvas).focus({ preventScroll: true });
  }, []);
  const [rightRailCollapsed, setRightRailCollapsed] = useState(false);
  const expandRightRail = useCallback(() => {
    const panel = rightRail.current;
    if (!panel?.isCollapsed()) return false;
    panel.expand();
    return true;
  }, []);
  const openWhatIf = useCallback(() => {
    expandRightRail();
    showReview();
    restoreStepReceipt();
    setFocusWhatIf(true);
  }, [showReview, expandRightRail, restoreStepReceipt]);
  const toggleRightRail = useCallback(() => {
    if (!expandRightRail()) rightRail.current?.collapse();
  }, [expandRightRail]);
  useLayoutEffect(() => {
    if (!ledgerActive && selectedFlowId) expandRightRail();
  }, [selectedFlowId, ledgerActive, expandRightRail]);
  const layout = useWorkspaceLayoutState(
    mode.toggleLedger,
    ledgerActive ? showEngineering : undefined,
  );
  const [storyViewMode, setStoryViewMode] = useState<'script' | 'playback'>(
    'script',
  );
  const enterStoryReview = useCallback(
    (flowId: string) => {
      showReview();
      setDomainFocus(null);
      setStoryViewMode('script');
      setSelectedScope(null);
      selectFlow(flowId);
      expandRightRail();
    },
    [showReview, selectFlow, expandRightRail],
  );
  const flowsVisible =
    workbenchMode !== 'delivery' && !ledgerActive && layout.isFlowsDrawerOpen;
  useLayoutEffect(() => setPreviewFlowStep(null), [flowsVisible]);
  return {
    ...mode,
    viewMode,
    canvasLens,
    domainFocus,
    setDomainFocus,
    openDomain,
    exitDomain,
    toggleCanvasLens,
    selectedScope,
    setSelectedScope,
    selectedFlowId,
    selectFlow,
    enterStoryReview,
    storyViewMode,
    setStoryViewMode,
    showStepProperties,
    setShowStepProperties,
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
    rightRail,
    canvasStageRef,
    workspaceRef,
    returnToCanvas,
    allowModelAction,
    rightRailCollapsed,
    setRightRailCollapsed,
    expandRightRail,
    toggleRightRail,
    layout,
    flowsVisible,
  };
};

export type EditorSurfaces = ReturnType<typeof useEditorSurfaces>;
