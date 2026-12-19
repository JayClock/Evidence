import { useMemo, useState } from 'react';
import { toast, CATEGORY_TOKENS } from '@evidence/desktop-ui-kit';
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

export const useWorkspaceCommands = (
  session: EditorSessionController,
  surfaces: EditorSurfaces,
  modeling: EditorModeling,
  requestZoom: CanvasNavigation['requestZoom'],
  checkAgain: () => void,
  checking: boolean,
  openNextTriage?: () => void,
) => {
  const { state, flush } = session;
  const {
    layout,
    ledgerOpen,
    openLedger,
    closeLedger,
    deliveryOpen,
    toggleCanvasLens,
    toggleDelivery,
    showDelivery,
    selectedFlowId,
    openChainDebug,
    escapeFlow,
    returnToCanvas,
    allowModelAction,
  } = surfaces;
  const { ai, modelActionsBlocked, focusComposer, closeCanvasAi, threadOpen } =
    modeling;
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
      checking,
      hasSelection: state.selection.kind !== 'none',
    }),
    [
      modelActionsBlocked,
      state.canUndo,
      state.canRedo,
      state.selection.kind,
      checking,
    ],
  );

  const { toggleSidebar, toggleCompanionGraph } = layout;
  const commandHandlers = useMemo<CommandHandlers>(
    () => ({
      flush: () => {
        if (allowModelAction()) void flush();
      },
      undo: () => {
        if (allowModelAction())
          void state.session.undo().catch((e) => toast.error(String(e)));
      },
      redo: () => {
        if (allowModelAction())
          void state.session.redo().catch((e) => toast.error(String(e)));
      },
      openLedger,
      openChainDebug,
      openNextTriage,
      toggleCanvasLens,
      toggleSidebar,
      zoomToSelection: () => requestZoom('selection'),
      openDelivery: showDelivery,
      rerunSensors: checkAgain,
      startStorming: focusComposer,
    }),
    [
      openLedger,
      openChainDebug,
      openNextTriage,
      focusComposer,
      showDelivery,
      requestZoom,
      flush,
      checkAgain,
      state.session,
      allowModelAction,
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
  }, [registeredCommands, ai]);

  const { domainFocus, exitDomain } = surfaces;
  const shortcuts = {
    undo: commandHandlers.undo,
    redo: commandHandlers.redo,
    flush: commandHandlers.flush,
    openCommandPalette: () => setPaletteOpen(true),
    focusComposer,
    closeCanvasAi: threadOpen ? closeCanvasAi : undefined,
    rerunSensors: checkAgain,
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
    toggleCompanionGraph,
    toggleCanvasLens,
    toggleSidebar,
    toggleLedger: ledgerOpen ? closeLedger : openLedger,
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
