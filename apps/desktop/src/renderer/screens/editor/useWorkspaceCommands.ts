import { useMemo, useState } from 'react';
import { CATEGORY_TOKENS } from '@evidence-poc/desktop-ui-kit';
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
    workspaceView,
    selectedFlowId,
    activeFlowStep,
    clearFlow,
    devMode,
    toggleDevMode,
    toggleRightRail,
    allowModelAction,
  } = surfaces;
  const {
    ai,
    modelActionsBlocked,
    focusComposer,
    closeCanvasAi,
    threadOpen,
    patchReview,
    canKeepPatch,
    canRevertPatch,
  } = modeling;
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
      devMode,
      canUndo: !modelActionsBlocked && state.canUndo,
      canRedo: !modelActionsBlocked && state.canRedo,
      surface: workspaceView.surface,
      flowActive: selectedFlowId !== null,
      simulating: activeFlowStep !== null,
      canPlayStory,
      hasSelection: state.selection.kind !== 'none',
    }),
    [
      devMode,
      modelActionsBlocked,
      state.canUndo,
      state.canRedo,
      state.selection.kind,
      workspaceView.surface,
      selectedFlowId,
      activeFlowStep,
      canPlayStory,
    ],
  );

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
      returnToGraph: workspaceView.returnToGraph,
      openFlow,
      clearFlow,
      zoomToSelection: () => requestZoom('selection'),
      openDelivery: layout.openDelivery,
      rerunSensors: () => void refreshSensors(),
      startStorming: focusComposer,
      openProblems: layout.openProblemsPanel,
      toggleProblems: layout.toggleProblemsPanel,
    }),
    [
      openFlow,
      clearFlow,
      focusComposer,
      layout.openDelivery,
      layout.openProblemsPanel,
      layout.toggleProblemsPanel,
      requestZoom,
      flush,
      refreshSensors,
      state.session,
      allowModelAction,
      workspaceView.returnToGraph,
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

  const { accept: acceptPatch, revert: revertPatch } = patchReview;
  const shortcuts = useMemo(
    () => ({
      undo: commandHandlers.undo,
      redo: commandHandlers.redo,
      flush: commandHandlers.flush,
      openCommandPalette: () => setPaletteOpen(true),
      focusComposer,
      closeCanvasAi: threadOpen ? closeCanvasAi : undefined,
      rerunSensors: devMode ? () => void refreshSensors() : undefined,
      openDelivery: devMode ? layout.openDelivery : undefined,
      // The canvas handles Escape for an active flow. Preserve the inspected object.
      clearSelection: () => {
        if (!selectedFlowId && !surfaces.ledgerActive && !layout.isDeliveryOpen)
          state.session.clearSelection();
      },
      zoomIn: () => requestZoom('in'),
      zoomOut: () => requestZoom('out'),
      resetZoom: () => requestZoom('reset'),
      fitCanvas: () => requestZoom('fit'),
      zoomToSelection: () => requestZoom('selection'),
      toggleRightRail,
      toggleProblems: devMode ? layout.toggleProblemsPanel : undefined,
      toggleDevMode,
      ...(selectedFlowId && !surfaces.ledgerActive ? { clearFlow } : {}),
      ...(canKeepPatch ? { acceptPatch } : {}),
      ...(canRevertPatch ? { revertPatch } : {}),
    }),
    [
      acceptPatch,
      canKeepPatch,
      canRevertPatch,
      closeCanvasAi,
      threadOpen,
      focusComposer,
      requestZoom,
      revertPatch,
      layout.openDelivery,
      layout.isDeliveryOpen,
      layout.toggleProblemsPanel,
      commandHandlers.flush,
      refreshSensors,
      state.session,
      commandHandlers.undo,
      commandHandlers.redo,
      toggleRightRail,
      surfaces.ledgerActive,
      selectedFlowId,
      devMode,
      toggleDevMode,
      clearFlow,
    ],
  );

  useEditorShortcuts(shortcuts);

  return { commands, commandTargets, paletteOpen, setPaletteOpen };
};
