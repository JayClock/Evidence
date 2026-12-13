import { domainContextOf } from '@evidence/canvas-interaction';
import { primaryNodeIdOf } from '@evidence/model-session';
import { useCallback, useMemo, useState } from 'react';
import { CATEGORY_TOKENS } from '@evidence/desktop-ui-kit';
import type { CommandTarget } from '../../components/command/CommandPalette';
import type {
  CommandCapabilities,
  CommandHandlers,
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
) => {
  const { state, flush } = session;
  const { refresh: refreshSensors } = sensors;
  const {
    layout,
    workbenchMode,
    ledgerActive,
    showEngineering,
    showDelivery,
    selectedFlowId,
    activeFlowStep,
    escapeFlow,
    toggleLedger,
    toggleRightRail,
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
      surface: ledgerActive ? 'ledger' : 'canvas',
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
      ledgerActive,
      selectedFlowId,
      activeFlowStep,
      canPlayStory,
    ],
  );

  const { openProblemsPanel, toggleProblemsPanel, toggleSidebar } = layout;
  const openProblems = useCallback(() => {
    if (workbenchMode !== 'engineering') showEngineering();
    openProblemsPanel();
  }, [workbenchMode, showEngineering, openProblemsPanel]);
  const toggleProblems = useCallback(() => {
    if (workbenchMode !== 'engineering') openProblems();
    else toggleProblemsPanel();
  }, [workbenchMode, openProblems, toggleProblemsPanel]);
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
      returnToGraph: showEngineering,
      openFlow,
      clearFlow: escapeFlow,
      toggleCanvasLens: showEngineering,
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
      showEngineering,
    ],
  );

  const registeredCommands = useCommandRegistry(
    commandCapabilities,
    commandHandlers,
  );
  const commands = useMemo(
    () =>
      ai
        ? [
            ...registeredCommands,
            {
              id: 'ai-settings',
              title: '配置大模型 / AI Settings',
              category: 'agent' as const,
              shortcut: '⌘+,',
              keywords: ['Pi', '模型', 'provider'],
              perform: ai.openSettings,
            },
          ]
        : registeredCommands,
    [registeredCommands, ai],
  );

  const selectedDomain = domainContextOf(
    state.graph,
    primaryNodeIdOf(state.selection),
  );
  const { domainFocus, openDomain, exitDomain } = surfaces;
  const shortcuts = useMemo(
    () => ({
      undo: commandHandlers.undo,
      redo: commandHandlers.redo,
      flush: commandHandlers.flush,
      openCommandPalette: () =>
        selectedDomain && !domainFocus && !surfaces.ledgerActive
          ? openDomain(selectedDomain.id)
          : setPaletteOpen(true),
      focusComposer,
      closeCanvasAi: threadOpen ? closeCanvasAi : undefined,
      rerunSensors: () => void refreshSensors(),
      openDelivery: showDelivery,
      clearSelection: () => {
        if (
          !selectedFlowId &&
          !surfaces.ledgerActive &&
          workbenchMode !== 'delivery'
        )
          state.session.clearSelection();
      },
      zoomIn: () => requestZoom('in'),
      zoomOut: () => requestZoom('out'),
      resetZoom: () => requestZoom('reset'),
      fitCanvas: () => requestZoom('fit'),
      zoomToSelection: () => requestZoom('selection'),
      toggleRightRail,
      toggleProblems,
      showEngineering,
      toggleSidebar,
      toggleLedger,
      returnToGraph: ledgerActive ? showEngineering : undefined,
      ...(!surfaces.ledgerActive && domainFocus
        ? { escapeFlow: exitDomain }
        : selectedFlowId && !surfaces.ledgerActive
          ? { escapeFlow }
          : {}),
    }),
    [
      selectedDomain,
      domainFocus,
      openDomain,
      exitDomain,
      closeCanvasAi,
      threadOpen,
      focusComposer,
      requestZoom,
      showDelivery,
      workbenchMode,
      toggleProblems,
      toggleSidebar,
      toggleLedger,
      ledgerActive,
      commandHandlers.flush,
      refreshSensors,
      state.session,
      commandHandlers.undo,
      commandHandlers.redo,
      toggleRightRail,
      surfaces.ledgerActive,
      selectedFlowId,
      showEngineering,
      escapeFlow,
    ],
  );

  useEditorShortcuts(shortcuts);

  return { commands, commandTargets, paletteOpen, setPaletteOpen };
};
