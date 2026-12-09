import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { ImperativePanelHandle } from 'react-resizable-panels';
import type { CameraFollowMode } from '@evidence/canvas-interaction';
import { resolveStorySteps } from '@evidence/model-core';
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

const stepWorkObject = (
  session: ModelSession,
  flowId: string,
  step: number,
) => {
  const document = session.getDocument();
  try {
    return resolveStorySteps(document, flowId)[step - 1]?.workObjectRef ?? null;
  } catch {
    // A draft can remove the flow or its fork anchor between interactions.
    return null;
  }
};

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
  const [selectedScope, setSelectedScope] = useState<string | null>(null);
  const [selectedFlowId, setSelectedFlowId] = useState<string | null>(null);
  const [activeFlowStep, setActiveFlowStep] = useState<number | null>(null);
  const applyCanvasLens = useCallback(
    (next: CanvasLens) => {
      if (next === canvasLens) return;
      setCanvasLens(next);
      if (selectedFlowId === null) return;
      if (next === 'business') session.clearSelection();
      else if (
        activeFlowStep !== null &&
        session.getSelection().kind === 'none'
      )
        session.select(stepWorkObject(session, selectedFlowId, activeFlowStep));
    },
    [activeFlowStep, canvasLens, selectedFlowId, session],
  );
  const syncLens = useEffectEvent(applyCanvasLens);
  const edit = useRef(0);
  useEffect(() => {
    let active = true;
    let changed = false;
    const initialEdit = edit.current;
    const unsubscribe = preferences.onAppPreferencesChanged(
      ({ preferences: next }) => {
        changed = true;
        syncLens(next.canvasLens);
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
          syncLens(result.data.preferences.canvasLens);
      })
      .catch(() => undefined);
    return () => {
      active = false;
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Effect Events read the latest state without resubscribing.
  }, [preferences]);
  const setCanvasLensDirect = useCallback(
    (next: CanvasLens) => {
      applyCanvasLens(next);
      ++edit.current;
      void preferences
        .updateAppPreferences({ canvasLens: next })
        .then((result) => {
          if (!result.success) toast.error('未能保存默认画布视角。');
        })
        .catch(() => toast.error('未能保存默认画布视角。'));
    },
    [applyCanvasLens, preferences],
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
  // Apply selection only at a flow transition so later inspection, clearing,
  // and document reloads can leave their own selection in place.
  const selectForFlowStep = useCallback(
    (id: string, step: number | null) => {
      if (canvasLens === 'engineering' && step !== null)
        session.select(stepWorkObject(session, id, step));
      else session.clearSelection();
    },
    [canvasLens, session],
  );
  const selectFlow = useCallback(
    (id: string | null, step: number | null = null) => {
      setFocusWhatIf(false);
      setSelectedFlowId(id);
      setActiveFlowStep(step);
      setPreviewFlowStep(null);
      setCameraFollowMode('auto');
      if (id !== null) selectForFlowStep(id, step);
    },
    [selectForFlowStep],
  );
  const selectFlowStep = useCallback(
    (step: number | null) => {
      setActiveFlowStep(step);
      setPreviewFlowStep(null);
      if (selectedFlowId !== null) selectForFlowStep(selectedFlowId, step);
    },
    [selectedFlowId, selectForFlowStep],
  );
  const clearFlow = useCallback(() => selectFlow(null), [selectFlow]);
  const escapeFlow = useCallback(() => {
    if (canvasLens === 'business' && session.getSelection().kind !== 'none')
      session.clearSelection();
    else clearFlow();
  }, [canvasLens, clearFlow, session]);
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
    if (session.getSelection().kind !== 'none') session.clearSelection();
    setFocusWhatIf(true);
  }, [canvasLens, expandRightRail, session, setCanvasLensDirect]);
  const toggleRightRail = useCallback(() => {
    if (canvasLens !== 'engineering' && !expandRightRail())
      rightRail.current?.collapse();
  }, [canvasLens, expandRightRail]);
  useLayoutEffect(() => {
    if (!ledgerActive && (selectedFlowId || canvasLens === 'engineering'))
      expandRightRail();
  }, [selectedFlowId, canvasLens, ledgerActive, expandRightRail]);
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
    applyCanvasLens,
    toggleCanvasLens,
    selectedScope,
    setSelectedScope,
    selectedFlowId,
    selectFlow,
    clearFlow,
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
