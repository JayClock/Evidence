import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { ImperativePanelHandle } from 'react-resizable-panels';
import type { CameraFollowMode } from '@evidence/canvas-interaction';
import type { ModelSession } from '@evidence/model-session';
import { toast } from '@evidence/desktop-ui-kit';
import {
  type CanvasViewMode,
  type CanvasViewportMemory,
} from '@evidence/desktop-feature-canvas';
import { useWorkspaceLayoutState } from '../../state/useWorkspaceLayoutState';
import { useWorkspaceViewMode } from '../../state/useWorkspaceViewMode';

import type {
  CanvasLens,
  EvidenceSettingsApi,
} from '@evidence/desktop-contracts/settings';
import { loadAppPreferences } from '../../state/appPreferences';

export type { CanvasLens } from '@evidence/desktop-contracts/settings';

export const useEditorSurfaces = (
  session: ModelSession,
  preferences: EvidenceSettingsApi,
) => {
  const canvasStageRef = useRef<HTMLDivElement>(null);
  const allowModelAction = useCallback(() => {
    if (session.getPendingReview()) {
      const focusReview = () => {
        if (!session.getPendingReview()) return;
        const card = canvasStageRef.current?.querySelector<HTMLElement>(
          '[data-patch-review]',
        );
        if (!card) {
          canvasStageRef.current
            ?.querySelector<HTMLButtonElement>('[data-patch-review-resume]')
            ?.focus({ preventScroll: true });
          return;
        }
        card.focus({ preventScroll: true });
        card.scrollIntoView?.({ block: 'nearest' });
        if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
          card.animate?.(
            [{ outlineOffset: '5px' }, { outlineOffset: '1px' }],
            220,
          );
      };
      focusReview();
      if (!document.activeElement?.closest('[data-patch-review]'))
        requestAnimationFrame(focusReview);
      return false;
    }
    if (session.isDocumentLocked()) {
      toast.info('当前模型正在更新，请等待本轮结束。', {
        id: 'editor-model-locked',
      });
      return false;
    }
    return true;
  }, [session]);
  const [canvasLens, setCanvasLens] = useState<CanvasLens>('business');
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
  const edit = useRef(0);
  useEffect(() => {
    let active = true;
    let changed = false;
    const initialEdit = edit.current;
    const unsubscribe = preferences.onAppPreferencesChanged(
      ({ preferences: next }) => {
        changed = true;
        setCanvasLens(next.canvasLens);
      },
    );
    void loadAppPreferences(preferences)
      .then((result) => {
        if (
          active &&
          !changed &&
          initialEdit === edit.current &&
          result.success
        )
          setCanvasLens(result.data.preferences.canvasLens);
      })
      .catch(() => undefined);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [preferences]);
  const setCanvasLensDirect = useCallback(
    (next: CanvasLens) => {
      setCanvasLens(next);
      ++edit.current;
      void preferences
        .updateAppPreferences({ canvasLens: next })
        .then((result) => {
          if (!result.success) toast.error('未能保存默认画布视角。');
        })
        .catch(() => toast.error('未能保存默认画布视角。'));
    },
    [preferences],
  );
  const toggleCanvasLens = useCallback(() => {
    setCanvasLensDirect(canvasLens === 'business' ? 'engineering' : 'business');
  }, [canvasLens, setCanvasLensDirect]);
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
  const workspaceView = useWorkspaceViewMode(allowModelAction);
  const ledgerActive = workspaceView.surface === 'ledger';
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
    if (canvasLens === 'engineering') setCanvasLensDirect('business');
    restoreStepReceipt();
    setFocusWhatIf(true);
  }, [canvasLens, expandRightRail, restoreStepReceipt, setCanvasLensDirect]);
  const toggleRightRail = useCallback(() => {
    if (!expandRightRail()) rightRail.current?.collapse();
  }, [expandRightRail]);
  useLayoutEffect(() => {
    if (!ledgerActive && selectedFlowId) expandRightRail();
  }, [selectedFlowId, ledgerActive, expandRightRail]);
  const layout = useWorkspaceLayoutState(
    workspaceView.toggleLedger,
    ledgerActive ? workspaceView.returnToGraph : undefined,
    allowModelAction,
  );
  const flowsVisible = !ledgerActive && layout.isFlowsDrawerOpen;
  useLayoutEffect(() => setPreviewFlowStep(null), [flowsVisible]);
  return {
    viewMode,
    canvasLens,
    domainFocus,
    setDomainFocus,
    openDomain,
    exitDomain,
    applyCanvasLens: setCanvasLens,
    toggleCanvasLens,
    selectedScope,
    setSelectedScope,
    selectedFlowId,
    selectFlow,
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
    workspaceView,
    ledgerActive,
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
