import { useCallback, useMemo, useState } from 'react';
import { CATEGORY_TOKENS } from '@evidence/desktop-ui-kit';
import type { CommandTarget } from '../../components/command/CommandPalette';
import type {
  CommandCapabilities,
  CommandHandlers,
  CommandItem,
} from '../../state/commandRegistry';
import { useCommandRegistry } from '../../state/useCommandRegistry';
import { useEditorShortcuts } from '../../state/useEditorShortcuts';
import type { EditorSessionController } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';
import type { EditorModeling } from './useEditorModeling';
import type { CanvasNavigation } from './useCanvasNavigation';
import type { EditorPlayback } from './useEditorPlayback';
import type { SensorsController } from '../../state/useSensorsState';

export const useWorkspaceCommands = (
  session: EditorSessionController,
  surfaces: EditorSurfaces,
  modeling: EditorModeling,
  playback: EditorPlayback,
  requestZoom: CanvasNavigation['requestZoom'],
  sensors: SensorsController,
  reviewPending?: () => void,
) => {
  const { state, flush } = session;
  const { refresh: refreshSensors } = sensors;
  const {
    layout,
    canvasLens,
    ledgerOpen,
    openLedger,
    closeLedger,
    deliveryOpen,
    inspectEngineering,
    toggleCanvasLens,
    toggleDelivery,
    showDelivery,
    selectedFlowId,
    activeFlowStep,
    escapeFlow,
    returnToCanvas,
    allowModelAction,
  } = surfaces;
  const { ai, modelActionsBlocked, focusComposer, closeCanvasAi, threadOpen } =
    modeling;
  const { openFlow, canPlayStory } = playback;
  const [paletteOpen, setPaletteOpen] = useState(false);
  const commandTargets = useMemo<readonly CommandTarget[]>(
    () =>
      state.layout.nodes.map((node) => {
        const context = node.contextId && state.graph.getEntity(node.contextId);
        return {
          id: node.nodeId,
          label: node.entity.label,
          category: CATEGORY_TOKENS[node.entity.category].label,
          path:
            context && context.category === 'context' ? [context.label] : [],
        };
      }),
    [state.layout.nodes, state.graph],
  );

  const commandCapabilities = useMemo<CommandCapabilities>(
    () => ({
      canUndo: !modelActionsBlocked && state.canUndo,
      canRedo: !modelActionsBlocked && state.canRedo,
      surface: ledgerOpen ? 'ledger' : 'canvas',
      flowActive: selectedFlowId !== null,
      simulating: activeFlowStep !== null,
      canPlayStory,
      hasSelection: state.selection.kind !== 'none',
    }),
    [
      modelActionsBlocked,
      state.canUndo,
      state.canRedo,
      state.selection.kind,
      ledgerOpen,
      selectedFlowId,
      activeFlowStep,
      canPlayStory,
    ],
  );

  const {
    isProblemsPanelOpen,
    openProblemsPanel,
    closeProblemsPanel,
    toggleSidebar,
    toggleCompanionGraph,
  } = layout;
  const openProblems = useCallback(() => {
    inspectEngineering('health');
    openProblemsPanel();
  }, [inspectEngineering, openProblemsPanel]);
  const toggleProblems = useCallback(() => {
    if (
      canvasLens === 'engineering' &&
      surfaces.engineeringTab === 'health' &&
      surfaces.chainDebugOpen &&
      isProblemsPanelOpen
    ) {
      closeProblemsPanel();
      surfaces.setChainDebugOpen(false);
    } else openProblems();
  }, [
    canvasLens,
    surfaces.engineeringTab,
    surfaces.chainDebugOpen,
    surfaces.setChainDebugOpen,
    isProblemsPanelOpen,
    closeProblemsPanel,
    openProblems,
  ]);
  const commandHandlers = useMemo<CommandHandlers>(
    () => ({
      flush: () => {
        if (allowModelAction()) void flush();
      },
      undo: () => {
        if (allowModelAction()) state.session.undo();
      },
      redo: () => {
        if (allowModelAction()) state.session.redo();
      },
      returnToGraph: closeLedger,
      openFlow,
      clearFlow: escapeFlow,
      toggleCanvasLens,
      toggleSidebar,
      zoomToSelection: () => requestZoom('selection'),
      openDelivery: showDelivery,
      rerunSensors: () => void refreshSensors(),
      startStorming: focusComposer,
      openProblems,
      toggleProblems,
    }),
    [
      openFlow,
      escapeFlow,
      focusComposer,
      showDelivery,
      openProblems,
      toggleProblems,
      requestZoom,
      flush,
      refreshSensors,
      state.session,
      allowModelAction,
      closeLedger,
      toggleCanvasLens,
      toggleSidebar,
    ],
  );

  const registeredCommands = useCommandRegistry(
    commandCapabilities,
    commandHandlers,
  );
  const commands = useMemo(() => {
    const commands: CommandItem[] = [...registeredCommands];
    if (reviewPending)
      commands.push({
        id: 'story.review-pending',
        title: '跳转下一项待确认（假设 / 争议）',
        category: 'view',
        perform: reviewPending,
      });
    if (ai)
      commands.push({
        id: 'ai-settings',
        title: '配置大模型 / AI Settings',
        category: 'agent',
        shortcut: '⌘+,',
        keywords: ['Pi', '模型', 'provider'],
        perform: ai.openSettings,
      });
    return commands;
  }, [registeredCommands, ai, reviewPending]);

  const { domainFocus, exitDomain } = surfaces;
  const shortcuts = {
    undo: commandHandlers.undo,
    redo: commandHandlers.redo,
    flush: commandHandlers.flush,
    openCommandPalette: () => setPaletteOpen(true),
    focusComposer,
    closeCanvasAi: threadOpen ? closeCanvasAi : undefined,
    rerunSensors: () => void refreshSensors(),
    toggleDelivery,
    focusCanvas: returnToCanvas,
    clearSelection: () => {
      if (!selectedFlowId && !ledgerOpen && !deliveryOpen)
        state.session.clearSelection();
    },
    zoomIn: () => requestZoom('in'),
    zoomOut: () => requestZoom('out'),
    resetZoom: () => requestZoom('reset'),
    fitCanvas: () => requestZoom('fit'),
    zoomToSelection: () => requestZoom('selection'),
    toggleInspector: toggleCompanionGraph,
    toggleProblems,
    toggleCanvasLens,
    toggleSidebar,
    toggleLedger: ledgerOpen ? closeLedger : openLedger,
    returnToGraph: ledgerOpen ? closeLedger : undefined,
    escapeFlow: domainFocus
      ? exitDomain
      : surfaces.stageView.kind === 'variation_compare'
        ? surfaces.exitStageView
        : selectedFlowId
          ? escapeFlow
          : undefined,
  };

  useEditorShortcuts(shortcuts);

  return { commands, commandTargets, paletteOpen, setPaletteOpen };
};
