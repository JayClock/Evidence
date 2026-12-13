import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { CameraFollowMode } from '@evidence/canvas-interaction';
import type { ModelSession } from '@evidence/model-session';
import { toast } from '@evidence/desktop-ui-kit';
import { type CanvasViewportMemory } from '@evidence/desktop-feature-canvas';
import { useWorkspaceLayoutState } from '../../state/useWorkspaceLayoutState';
import { useWorkbenchLens } from '../../state/useWorkbenchLens';

import type { EvidenceSettingsApi } from '@evidence/desktop-contracts/settings';

export type StoryStageView =
  | { kind: 'story'; flowId: string | null }
  | {
      kind: 'domain_zoom';
      parentFlowId: string | null;
      contextRef: string;
      domainStoryId?: string;
      stepRef?: string;
    }
  | { kind: 'variation_compare'; baseStoryId: string; variantStoryId?: string };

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
  const { showReview, showEngineering, closeDelivery } = lens;
  const layout = useWorkspaceLayoutState();
  const [chainDebugOpen, setChainDebugOpen] = useState(false);
  useLayoutEffect(() => {
    if (lens.canvasLens === 'business') setChainDebugOpen(false);
  }, [lens.canvasLens]);
  const [engineeringTab, setEngineeringTab] = useState<'contract' | 'chain'>(
    'contract',
  );
  const [healthDrawerOpen, setHealthDrawerOpen] = useState(false);
  const openHealth = useCallback(() => {
    closeDelivery();
    setHealthDrawerOpen(true);
  }, [closeDelivery]);
  useLayoutEffect(() => {
    if (lens.deliveryOpen) setHealthDrawerOpen(false);
  }, [lens.deliveryOpen]);
  const toggleHealth = useCallback(
    () => setHealthDrawerOpen((open) => !open),
    [],
  );
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const inspectEngineering = useCallback(
    (tab: typeof engineeringTab) => {
      showEngineering();
      setEngineeringTab(tab);
      setChainDebugOpen(true);
    },
    [showEngineering],
  );
  const openLedger = useCallback(() => {
    setHealthDrawerOpen(false);
    setLedgerOpen(true);
  }, []);
  const closeLedger = useCallback(() => setLedgerOpen(false), []);
  const [stageView, setStageView] = useState<StoryStageView>({
    kind: 'story',
    flowId: null,
  });
  const selectedFlowId =
    stageView.kind === 'story'
      ? stageView.flowId
      : stageView.kind === 'domain_zoom'
        ? stageView.parentFlowId
        : stageView.baseStoryId;
  const domainFocus = stageView.kind === 'domain_zoom' ? stageView : null;
  const openDomain = useCallback(
    (contextRef: string, domainStoryId?: string) => {
      setStageView({
        kind: 'domain_zoom',
        contextRef,
        parentFlowId: selectedFlowId,
        domainStoryId,
      });
      session.select(contextRef);
    },
    [selectedFlowId, session],
  );
  const exitDomain = useCallback(() => {
    setStageView({ kind: 'story', flowId: selectedFlowId });
    session.clearSelection();
  }, [selectedFlowId, session]);
  const selectDomainStep = (
    domainStoryId: string,
    entityRef: string,
    stepRef: string,
  ) => {
    setStageView((current) =>
      current.kind === 'domain_zoom'
        ? { ...current, domainStoryId, stepRef }
        : current,
    );
    session.select(entityRef);
  };
  const openVariationComparison = (
    baseStoryId: string,
    variantStoryId?: string,
  ) => {
    setStageView({ kind: 'variation_compare', baseStoryId, variantStoryId });
  };
  const exitStageView = useCallback(() => {
    setStageView({ kind: 'story', flowId: selectedFlowId });
  }, [selectedFlowId]);
  const [selectedScope, setSelectedScope] = useState<string | null>(null);
  const [activeFlowStep, setActiveFlowStep] = useState<number | null>(null);
  const [stepFocusVersion, setStepFocusVersion] = useState(0);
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
      setStageView({ kind: 'story', flowId: id });
      setActiveFlowStep(step);
      setStepFocusVersion((version) => version + 1);
      setPreviewFlowStep(null);
      setCameraFollowMode('auto');
      if (id !== null) restoreStepReceipt();
    },
    [restoreStepReceipt],
  );
  const selectFlowStep = useCallback(
    (step: number | null) => {
      setActiveFlowStep(step);
      setStepFocusVersion((version) => version + 1);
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
    restoreStepReceipt();
    setFocusWhatIf(true);
  }, [showReview, restoreStepReceipt]);
  const enterStoryReview = useCallback(
    (flowId: string, step: number | null = null) => {
      closeDelivery();
      showReview();
      setSelectedScope(null);
      selectFlow(flowId, step);
    },
    [closeDelivery, showReview, selectFlow],
  );
  useLayoutEffect(() => setPreviewFlowStep(null), [layout.sidebarOpen]);
  return {
    ...lens,
    chainDebugOpen,
    setChainDebugOpen,
    engineeringTab,
    setEngineeringTab,
    inspectEngineering,
    healthDrawerOpen,
    setHealthDrawerOpen,
    openHealth,
    toggleHealth,
    ledgerOpen,
    openLedger,
    closeLedger,
    stageView,
    openVariationComparison,
    exitStageView,
    domainFocus,
    selectDomainStep,
    openDomain,
    exitDomain,
    selectedScope,
    setSelectedScope,
    selectedFlowId,
    selectFlow,
    enterStoryReview,
    restoreStepReceipt,
    escapeFlow,
    activeFlowStep,
    stepFocusVersion,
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
