import type { StoryLocationRequest } from '@evidence/desktop-feature-story';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { CameraFollowMode } from '@evidence/canvas-interaction';
import type { EditorView, ModelSelection } from '@evidence/model-session/view';
import { toast } from '@evidence/desktop-ui-kit';
import { type CanvasViewportMemory } from '@evidence/desktop-feature-canvas';
import { useWorkspaceLayoutState } from '../../state/useWorkspaceLayoutState';
import { useWorkbenchLens } from '../../state/useWorkbenchLens';

import type { EvidenceSettingsApi } from '@evidence/desktop-contracts/settings';

const surfaceSelectors = {
  chain: '[data-workbench-chain-debug]',
  glossary: '[data-workbench-glossary]',
  delivery: '[data-workbench-delivery]',
  comparison: '[data-workbench-comparison]',
};

type DomainStage = {
  kind: 'domain_zoom';
  parentFlowId: string | null;
  contextRef: string;
  domainStoryId?: string;
  stepRef?: string;
};

export type StoryStageView =
  | { kind: 'story'; flowId: string | null }
  | DomainStage
  | {
      kind: 'variation_compare';
      baseStoryId: string;
      variantStoryId?: string;
      parentFlowId: string | null;
    };

export const useEditorSurfaces = (
  session: EditorView,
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
  const [chainDebugOpen, setChainDebugOpen] = useState(false);
  const [chainSessionOpen, setChainSessionOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const origins = useRef<
    Partial<Record<keyof typeof surfaceSelectors, HTMLElement>>
  >({});
  const modalSuccessor = useRef<{
    surface: 'delivery' | 'glossary' | 'comparison';
    run: () => void;
  }>(undefined);
  const restoring = useRef(true);
  const chainFallback = useRef<string>(undefined);
  const layout = useWorkspaceLayoutState(
    chainDebugOpen && lens.canvasLens === 'engineering',
  );
  const { workspaceRef } = layout;
  const rememberFocus = useCallback((surface: keyof typeof origins.current) => {
    const active = document.activeElement;
    // Reversing a closing sheet can leave focus on one of its own tabs.
    // Keep the external trigger for the entire open/close cycle.
    if (
      active instanceof HTMLElement &&
      active !== document.body &&
      !active.closest(surfaceSelectors[surface])
    )
      origins.current[surface] = active;
  }, []);
  const restoreSurfaceFocus = (
    event: Event,
    surface: keyof typeof origins.current,
  ) => {
    event.preventDefault();
    if (
      document.querySelector(`${surfaceSelectors[surface]}[data-state="open"]`)
    )
      return;
    const successor = modalSuccessor.current;
    if (successor?.surface === surface) modalSuccessor.current = undefined;
    if (surface === 'comparison') {
      if (successor?.surface === surface && workspaceRef.current)
        successor.run();
      return;
    }
    const origin = origins.current[surface];
    if (successor?.surface !== surface) delete origins.current[surface];
    const fallbackSelector =
      surface === 'chain' ? chainFallback.current : undefined;
    if (surface === 'chain') chainFallback.current = undefined;
    if (surface === 'chain' && !restoring.current) return;
    const workspace = workspaceRef.current;
    if (
      !workspace ||
      document.querySelector(
        '[role="dialog"][data-state="open"]:not([data-workbench-chain-debug])',
      )
    )
      return;
    // Radix releases its focus scope after unmount. A new shortcut can
    // already have moved focus into another surface by then.
    if (
      !successor &&
      workspace.contains(document.activeElement) &&
      document.activeElement !== origin &&
      document.activeElement !== workspace &&
      !document.activeElement?.closest('[inert], [hidden]')
    )
      return;
    if (
      origin?.isConnected &&
      !origin.closest(
        '[hidden], [inert], [data-state="closed"][data-workbench-pane], :disabled',
      )
    ) {
      origin.focus({ preventScroll: true });
      if (document.activeElement === origin) {
        if (successor?.surface === surface) successor.run();
        return;
      }
    }
    const reading = workspace.querySelector<HTMLElement>(
      '[data-workbench-story-reading]:not([hidden], [inert] *)',
    );
    const fallback =
      (fallbackSelector
        ? workspace.querySelector<HTMLElement>(fallbackSelector)
        : undefined) ??
      reading?.querySelector<HTMLElement>('[aria-current="step"]') ??
      reading?.querySelector<HTMLElement>('h1[tabindex]') ??
      workspace.querySelector<HTMLElement>(
        `[data-workbench-trigger="${surface}"]:not(:disabled)`,
      );
    fallback?.focus({ preventScroll: true });
    if (!fallback || document.activeElement !== fallback)
      workspace.focus({ preventScroll: true });
    if (successor?.surface === surface) successor.run();
  };
  const closeChainDebug = useCallback(() => {
    setChainDebugOpen(false);
    setChainSessionOpen(false);
  }, []);
  const hideChainDebug = useCallback(() => setChainDebugOpen(false), []);
  const suspendChainDebug = useCallback(() => {
    restoring.current = false;
    setChainDebugOpen(false);
  }, []);
  const giveUpChainFocus = useCallback(() => {
    restoring.current = false;
    closeChainDebug();
  }, [closeChainDebug]);
  useLayoutEffect(() => {
    if (lens.canvasLens === 'business') closeChainDebug();
  }, [lens.canvasLens, closeChainDebug]);
  const openChainDebug = useCallback(
    (mode: 'sample' | 'execute' = 'execute', fallbackSelector?: string) => {
      if (!chainDebugOpen) {
        rememberFocus('chain');
        chainFallback.current = fallbackSelector;
      }
      restoring.current = true;
      closeDelivery();
      setGlossaryOpen(false);
      showEngineering();
      if (mode === 'execute') setChainSessionOpen(true);
      setChainDebugOpen(true);
    },
    [chainDebugOpen, closeDelivery, rememberFocus, showEngineering],
  );
  const restoreGlossary = useCallback(() => {
    closeDelivery();
    setGlossaryOpen(true);
  }, [closeDelivery]);
  const openGlossary = useCallback(() => {
    rememberFocus('glossary');
    restoreGlossary();
  }, [restoreGlossary, rememberFocus]);
  const { showDelivery: showDeliverySheet } = lens;
  const [deliveryCheckRequest, requestDeliveryCheck] = useState(0);
  const restoreDelivery = useCallback(() => {
    setGlossaryOpen(false);
    showDeliverySheet();
  }, [showDeliverySheet]);
  const showDeliveryWorkspace = useCallback(() => {
    rememberFocus('delivery');
    restoreDelivery();
  }, [rememberFocus, restoreDelivery]);
  const showDelivery = useCallback(() => {
    requestDeliveryCheck((request) => request + 1);
    showDeliveryWorkspace();
  }, [showDeliveryWorkspace]);
  const toggleDelivery = lens.deliveryOpen ? closeDelivery : showDelivery;
  const closeGlossary = useCallback(() => setGlossaryOpen(false), []);
  const cancelHandoff = useCallback(() => {
    modalSuccessor.current = undefined;
  }, []);
  const handoffModal = (run: () => void) => {
    if (lens.deliveryOpen) {
      modalSuccessor.current = { surface: 'delivery', run };
      closeDelivery();
    } else if (glossaryOpen) {
      modalSuccessor.current = { surface: 'glossary', run };
      closeGlossary();
    } else if (stageView.kind === 'variation_compare') {
      modalSuccessor.current = { surface: 'comparison', run };
      exitStageView();
    } else run();
  };
  const [stageView, setStageView] = useState<StoryStageView>({
    kind: 'story',
    flowId: null,
  });
  const selectedFlowId =
    stageView.kind === 'story' ? stageView.flowId : stageView.parentFlowId;
  const domainFocus = stageView.kind === 'domain_zoom' ? stageView : null;
  const domainHistory = useRef<{ past: DomainStage[]; future: DomainStage[] }>({
    past: [],
    future: [],
  });
  const stageOrigin = useRef<{
    lens: typeof lens.canvasLens;
    focus: HTMLElement | null;
    selection: ModelSelection;
  }>(undefined);
  const rememberStageOrigin = () => {
    const focus = document.activeElement;
    stageOrigin.current = {
      lens: lens.canvasLens,
      selection: session.getSelection(),
      focus: focus instanceof HTMLElement ? focus : null,
    };
  };
  const openDomain = (contextRef: string, domainStoryId?: string) => {
    if (
      domainFocus &&
      domainFocus.contextRef === contextRef &&
      domainFocus.domainStoryId === domainStoryId
    )
      return;
    if (domainFocus) {
      domainHistory.current.past.push(domainFocus);
      domainHistory.current.future = [];
    } else {
      rememberStageOrigin();
      domainHistory.current = { past: [], future: [] };
    }
    setStageView({
      kind: 'domain_zoom',
      contextRef,
      parentFlowId: selectedFlowId,
      domainStoryId,
    });
    session.select(contextRef);
  };
  const moveDomain = (direction: 'past' | 'future') => {
    if (!domainFocus) return;
    const target = domainHistory.current[direction].pop();
    if (!target) return;
    domainHistory.current[direction === 'past' ? 'future' : 'past'].push(
      domainFocus,
    );
    setStageView(target);
    session.select(target.contextRef);
  };
  const restoreStageOrigin = () => {
    const origin = stageOrigin.current;
    stageOrigin.current = undefined;
    if (origin) lens.setCanvasLens(origin.lens);
    requestAnimationFrame(() => {
      if (
        origin?.focus?.isConnected &&
        !origin.focus.closest('[hidden], [inert]')
      ) {
        origin.focus.focus({ preventScroll: true });
        return;
      }
      workspaceRef.current
        ?.querySelector<HTMLElement>(
          '[data-workbench-story-reading]:not([hidden]) [aria-current="step"], [data-workbench-story-reading]:not([hidden]) h1[tabindex]',
        )
        ?.focus({ preventScroll: true });
    });
  };
  const exitDomain = () => {
    setStageView({ kind: 'story', flowId: selectedFlowId });
    const selection = stageOrigin.current?.selection;
    const graph = session.getGraph();
    if (selection?.kind === 'entities') {
      const ids = selection.nodeIds.filter((id) => graph.getEntity(id));
      const primary = graph.getEntity(selection.primaryId);
      if (ids.length === 1 && primary && selection.attributeName)
        session.selectAttribute(primary.id, selection.attributeName);
      else session.selectNodes(ids, selection.primaryId);
    } else if (
      selection?.kind === 'relationship' &&
      graph.getRelationship(selection.edgeId)
    )
      session.selectEdge(selection.edgeId);
    else session.clearSelection();
    restoreStageOrigin();
  };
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
    if (stageView.kind !== 'variation_compare') rememberStageOrigin();
    setStageView({
      kind: 'variation_compare',
      baseStoryId,
      variantStoryId,
      parentFlowId: selectedFlowId,
    });
  };
  const exitStageView = useCallback(() => {
    setStageView({ kind: 'story', flowId: selectedFlowId });
  }, [selectedFlowId]);
  const [selectedScope, setSelectedScope] = useState<string | null>(null);
  const [activeFlowStep, setActiveFlowStep] = useState<number | null>(null);
  const [storyLocation, setStoryLocation] = useState<StoryLocationRequest>();
  const clearStoryLocation = useCallback(() => setStoryLocation(undefined), []);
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
    (
      id: string | null,
      step: number | null = null,
      location?: StoryLocationRequest,
    ) => {
      setStoryLocation(location);
      setFocusWhatIf(false);
      setStageView({ kind: 'story', flowId: id });
      setActiveFlowStep(step);
      setStepFocusVersion((version) => version + 1);
      setPreviewFlowStep(null);
      if (id !== null) restoreStepReceipt();
    },
    [restoreStepReceipt],
  );
  const selectFlowStep = useCallback(
    (step: number | null) => {
      setStoryLocation(undefined);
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
    (
      flowId: string,
      step: number | null = null,
      lens: 'business' | 'engineering' = 'business',
      location?: StoryLocationRequest,
    ) => {
      closeDelivery();
      setGlossaryOpen(false);
      if (lens === 'engineering') showEngineering();
      else showReview();
      setSelectedScope(null);
      selectFlow(flowId, step, location);
    },
    [closeDelivery, showEngineering, showReview, selectFlow],
  );
  useLayoutEffect(() => setPreviewFlowStep(null), [layout.sidebarOpen]);
  return {
    ...lens,
    showDelivery,
    showDeliveryWorkspace,
    restoreDelivery,
    restoreGlossary,
    deliveryCheckRequest,
    toggleDelivery,
    chainDebugOpen,
    chainSessionOpen,
    closeChainDebug,
    giveUpChainFocus,
    suspendChainDebug,
    hideChainDebug,
    openChainDebug,
    restoreSurfaceFocus,
    handoffModal,
    cancelHandoff,
    glossaryOpen,
    openGlossary,
    closeGlossary,
    stageView,
    openVariationComparison,
    exitStageView,
    restoreStageOrigin,
    domainFocus,
    moveDomain,
    canMoveDomainBack: domainHistory.current.past.length > 0,
    canMoveDomainForward: domainHistory.current.future.length > 0,
    selectDomainStep,
    openDomain,
    restoreStage: (stage: Exclude<StoryStageView, { kind: 'story' }>) => {
      setStageView(stage);
      if (stage.kind === 'domain_zoom') session.select(stage.contextRef);
    },
    selectDomainStory: (domainStoryId?: string) => {
      if (!domainFocus) return;
      setStageView({ ...domainFocus, domainStoryId, stepRef: undefined });
      session.select(domainFocus.contextRef);
    },
    exitDomain,
    selectedScope,
    setSelectedScope,
    selectedFlowId,
    selectFlow,
    enterStoryReview,
    escapeFlow,
    activeFlowStep,
    stepFocusVersion,
    selectFlowStep,
    storyLocation,
    clearStoryLocation,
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
