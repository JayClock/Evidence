import { useMemo, useState } from 'react';
import { ENTITY_CATEGORY_LABELS } from '@evidence-poc/evidence-schema';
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
    toggleRightRail,
  } = surfaces;
  const {
    ai,
    agent,
    startStorming,
    closeStorming,
    stormingOpen,
    reviewInInquiry,
    patchReview,
    canKeepPatch,
    canRevertPatch,
  } = modeling;
  const { openFlow, canPlayStory } = playback;
  const [paletteOpen, setPaletteOpen] = useState(false);
  const commandTargets = useMemo<readonly CommandTarget[]>(
    () =>
      state.layout.nodes.map((node) => ({
        id: node.nodeId,
        label: node.entity.label,
        category: ENTITY_CATEGORY_LABELS[node.entity.category],
        path:
          node.contextId === null
            ? []
            : state.graph
                .contextPath(node.contextId)
                .map((context) => context.label),
      })),
    [state.layout.nodes, state.graph],
  );

  const commandCapabilities = useMemo<CommandCapabilities>(
    () => ({
      canUndo: !agent.running && state.canUndo,
      canRedo: !agent.running && state.canRedo,
      surface: workspaceView.surface,
      flowActive: selectedFlowId !== null,
      simulating: activeFlowStep !== null,
      canPlayStory,
      hasSelection: state.selection.nodeId !== null,
    }),
    [
      agent.running,
      state.canUndo,
      state.canRedo,
      state.selection.nodeId,
      workspaceView.surface,
      selectedFlowId,
      activeFlowStep,
      canPlayStory,
    ],
  );

  const commandHandlers = useMemo<CommandHandlers>(
    () => ({
      flush: () => void flush(),
      undo: () => {
        state.session.undo();
      },
      redo: () => {
        state.session.redo();
      },
      returnToGraph: workspaceView.returnToGraph,
      openFlow,
      clearFlow,
      zoomToSelection: () => requestZoom('selection'),
      openDelivery: layout.openDelivery,
      rerunSensors: () => void refreshSensors(),
      startStorming,
      openProblems: layout.openProblemsPanel,
      toggleProblems: layout.toggleProblemsPanel,
    }),
    [
      openFlow,
      clearFlow,
      startStorming,
      layout.openDelivery,
      layout.openProblemsPanel,
      layout.toggleProblemsPanel,
      requestZoom,
      flush,
      refreshSensors,
      state.session,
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
      undo: () => {
        state.session.undo();
      },
      redo: () => {
        state.session.redo();
      },
      flush: () => void flush(),
      openCommandPalette: () => setPaletteOpen(true),
      startStorming,
      ...(stormingOpen ? { closeStorming } : {}),
      rerunSensors: () => void refreshSensors(),
      openDelivery: layout.openDelivery,
      // The canvas handles Escape for an active flow. Preserve the inspected object.
      clearSelection: () => {
        if (!selectedFlowId || surfaces.ledgerActive)
          state.session.clearSelection();
      },
      zoomIn: () => requestZoom('in'),
      zoomOut: () => requestZoom('out'),
      resetZoom: () => requestZoom('reset'),
      fitCanvas: () => requestZoom('fit'),
      zoomToSelection: () => requestZoom('selection'),
      toggleRightRail,
      toggleProblems: layout.toggleProblemsPanel,
      ...(selectedFlowId && !surfaces.ledgerActive ? { clearFlow } : {}),
      ...(!reviewInInquiry && canKeepPatch ? { acceptPatch } : {}),
      ...(!reviewInInquiry && canRevertPatch ? { revertPatch } : {}),
    }),
    [
      acceptPatch,
      canKeepPatch,
      canRevertPatch,
      closeStorming,
      startStorming,
      stormingOpen,
      reviewInInquiry,
      requestZoom,
      revertPatch,
      layout.openDelivery,
      layout.toggleProblemsPanel,
      flush,
      refreshSensors,
      state.session,
      toggleRightRail,
      surfaces.ledgerActive,
      selectedFlowId,
      clearFlow,
    ],
  );

  useEditorShortcuts(shortcuts);

  return { commands, commandTargets, paletteOpen, setPaletteOpen };
};
