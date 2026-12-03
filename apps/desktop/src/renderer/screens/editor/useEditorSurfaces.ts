import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { ImperativePanelHandle } from 'react-resizable-panels';
import type { CameraFollowMode } from '@evidence-poc/evidence-canvas-interaction';
import type { ModelSession } from '@evidence-poc/evidence-model-core';
import { toast } from '@evidence-poc/desktop-ui-kit';
import type { StoryView } from '@evidence-poc/desktop-feature-story';
import {
  type CanvasViewMode,
  type CanvasViewportMemory,
} from '@evidence-poc/desktop-feature-canvas';
import { useWorkspaceLayoutState } from '../../state/useWorkspaceLayoutState';
import { useWorkspaceViewMode } from '../../state/useWorkspaceViewMode';

export type CanvasLens = 'business' | 'engineering';
const lensStorageKey = 'evidence.canvas.lens';
const canvasLensOf = (value: string | null): CanvasLens =>
  value === 'engineering' ? 'engineering' : 'business';

export const useEditorSurfaces = (session: ModelSession) => {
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
  const [canvasLens, setCanvasLens] = useState<CanvasLens>(() => {
    try {
      return canvasLensOf(localStorage.getItem(lensStorageKey));
    } catch {
      return 'business';
    }
  });
  useEffect(() => {
    const syncLens = (event: StorageEvent) => {
      if (event.key === lensStorageKey || event.key === null)
        setCanvasLens(canvasLensOf(event.newValue));
    };
    window.addEventListener('storage', syncLens);
    return () => window.removeEventListener('storage', syncLens);
  }, []);
  const toggleCanvasLens = useCallback(() => {
    const next = canvasLens === 'business' ? 'engineering' : 'business';
    setCanvasLens(next);
    try {
      localStorage.setItem(lensStorageKey, next);
    } catch {
      /* The canvas remains usable without local storage. */
    }
  }, [canvasLens]);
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
  const workspaceView = useWorkspaceViewMode(allowModelAction);
  const ledgerActive = workspaceView.surface === 'ledger';
  const [storyTab, setStoryTab] = useState<StoryView>('evolution');
  const [focusWhatIf, setFocusWhatIf] = useState(false);
  const clearWhatIfFocus = useCallback(() => setFocusWhatIf(false), []);
  const [cameraFollowMode, setCameraFollowMode] =
    useState<CameraFollowMode>('auto');
  const selectFlow = useCallback(
    (id: string | null, step: number | null = null) => {
      setFocusWhatIf(false);
      setSelectedFlowId(id);
      setActiveFlowStep(step);
      setPreviewFlowStep(null);
      setCameraFollowMode('auto');
      setStoryTab('evolution');
    },
    [],
  );
  const selectFlowStep = useCallback((step: number | null) => {
    setActiveFlowStep(step);
    setPreviewFlowStep(null);
  }, []);
  const clearFlow = useCallback(() => selectFlow(null), [selectFlow]);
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
    setStoryTab('evolution');
    setFocusWhatIf(true);
  }, [expandRightRail]);
  const toggleRightRail = useCallback(() => {
    if (!expandRightRail()) rightRail.current?.collapse();
  }, [expandRightRail]);
  useLayoutEffect(() => {
    if (selectedFlowId && !ledgerActive) expandRightRail();
  }, [selectedFlowId, ledgerActive, expandRightRail]);
  const layout = useWorkspaceLayoutState(
    workspaceView.toggleLedger,
    ledgerActive ? workspaceView.returnToGraph : undefined,
    allowModelAction,
  );
  const visibleDrawer = ledgerActive ? null : layout.activeLeftDrawer;
  useLayoutEffect(() => setPreviewFlowStep(null), [visibleDrawer]);
  return {
    viewMode,
    canvasLens,
    toggleCanvasLens,
    selectedScope,
    setSelectedScope,
    selectedFlowId,
    selectFlow,
    clearFlow,
    activeFlowStep,
    selectFlowStep,
    previewFlowStep,
    setPreviewFlowStep,
    collapsedContextIds,
    setContextCollapsed,
    canvasMemory,
    workspaceView,
    ledgerActive,
    storyTab,
    openWhatIf,
    focusWhatIf,
    clearWhatIfFocus,
    setStoryTab,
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
    directoryVisible: visibleDrawer === 'directory',
    flowsVisible: visibleDrawer === 'flows',
  };
};

export type EditorSurfaces = ReturnType<typeof useEditorSurfaces>;
