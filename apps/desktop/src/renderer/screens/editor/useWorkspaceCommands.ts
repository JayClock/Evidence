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
import type { DeliveryTab } from '@evidence/desktop-feature-delivery';
import type { EditorPlayback } from './useEditorPlayback';

interface WorkspaceCommandPorts {
  checkAgain: () => void;
  checking: boolean;
  openDeliveryArtifact: (tab: DeliveryTab) => void;
  openGlossary: () => void;
  closeGlossary: () => void;
  openTriageInbox: () => void;
  openComments?: () => void;
  openWhatIf?: () => void;
  openStoryTools?: () => void;
  openNextTriage?: () => void;
  openChainDebug?: () => void;
  searchFlows: () => void;
  openComparison?: () => void;
  openLifecycle?: () => void;
}

export const useWorkspaceCommands = (
  session: EditorSessionController,
  surfaces: EditorSurfaces,
  modeling: EditorModeling,
  requestZoom: CanvasNavigation['requestZoom'],
  playback: EditorPlayback,
  ports: WorkspaceCommandPorts,
) => {
  const { state, flush } = session;
  const {
    checkAgain,
    checking,
    openDeliveryArtifact,
    openGlossary,
    closeGlossary,
    openTriageInbox,
    openComments,
    openWhatIf,
    openStoryTools,
    openNextTriage,
    openChainDebug,
    searchFlows,
    openComparison,
    openLifecycle,
  } = ports;
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const {
    layout,
    glossaryOpen,
    deliveryOpen,
    toggleCanvasLens,
    toggleDelivery,
    showDelivery,
    selectedFlowId,
    escapeFlow,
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
      canFlush: !modelActionsBlocked && state.persistence.kind !== 'conflict',
      hasSelection: state.selection.kind !== 'none',
    }),
    [
      modelActionsBlocked,
      state.canUndo,
      state.canRedo,
      state.selection.kind,
      state.persistence.kind,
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
      openGlossary,
      openChainDebug,
      openTriageInbox,
      openComments,
      openWhatIf,
      openStoryTools,
      openNextTriage,
      toggleCanvasLens,
      toggleSidebar,
      toggleCompanionGraph,
      searchFlows,
      openComparison,
      openLifecycle,
      showShortcuts: () => setShortcutsOpen(true),
      openSettings: ai?.openUnifiedSettings,
      zoomToSelection: () => requestZoom('selection'),
      openDelivery: showDelivery,
      rerunSensors: checkAgain,
      startStorming: focusComposer,
    }),
    [
      openGlossary,
      openChainDebug,
      openTriageInbox,
      openComments,
      openWhatIf,
      openStoryTools,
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
      toggleCompanionGraph,
      searchFlows,
      openComparison,
      openLifecycle,
      ai?.openUnifiedSettings,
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
    commands.push(
      ...(
        [
          ['openapi', 'OpenAPI 3.1 契约'],
          ['diff', '会话变更 (Diff)'],
          ['bruno', 'Bruno 黑盒验收'],
        ] as const
      ).map(
        ([tab, title]): CommandItem => ({
          id: `delivery.${tab}`,
          title,
          category: 'delivery',
          perform: () => openDeliveryArtifact(tab),
        }),
      ),
    );
    return commands;
  }, [registeredCommands, ai, openDeliveryArtifact]);

  const available = (id: string) => {
    const command = commands.find((item) => item.id === id);
    return command?.disabled ? undefined : command?.perform;
  };
  const { domainFocus, exitDomain } = surfaces;
  const readingStory = surfaces.stageView.kind === 'story';
  const shortcuts = {
    undo: available('model.undo'),
    redo: available('model.redo'),
    flush: available('model.flush'),
    openCommandPalette: () => setPaletteOpen(true),
    openSettings: available('view.settings'),
    handoffModal: surfaces.handoffModal,
    focusComposer: available('model.storming'),
    closeTemporaryPane:
      layout.sidebarOverlay || layout.companionOverlay
        ? layout.closeOverlay
        : undefined,
    closeCanvasAi: threadOpen ? closeCanvasAi : undefined,
    rerunSensors: available('diagnostics.rerun'),
    toggleDelivery: deliveryOpen
      ? toggleDelivery
      : available('delivery.contract'),
    clearSelection: () => {
      if (!selectedFlowId && !glossaryOpen && !deliveryOpen)
        state.session.clearSelection();
    },
    zoomIn: () => requestZoom('in'),
    zoomOut: () => requestZoom('out'),
    resetZoom: () => requestZoom('reset'),
    fitCanvas: () => requestZoom('fit'),
    zoomToSelection: available('view.zoom-selection'),
    toggleCompanionGraph: available('view.companion'),
    toggleCanvasLens: available('view.canvas-lens'),
    toggleSidebar: available('view.sidebar'),
    toggleGlossary: glossaryOpen
      ? closeGlossary
      : available('view.concept-glossary'),
    previousStep:
      readingStory && playback.story.canPrevious
        ? playback.story.previous
        : undefined,
    nextStep:
      readingStory && playback.story.canNext ? playback.story.next : undefined,
    back: playback.controls.navigation?.back,
    forward: playback.controls.navigation?.forward,
    escapeFlow: domainFocus
      ? exitDomain
      : surfaces.stageView.kind === 'variation_compare'
        ? surfaces.exitStageView
        : selectedFlowId
          ? escapeFlow
          : undefined,
  };

  useEditorShortcuts(shortcuts);

  return {
    commands,
    commandTargets,
    paletteOpen,
    setPaletteOpen,
    shortcutsOpen,
    setShortcutsOpen,
    recheckCommand: commands.find(({ id }) => id === 'diagnostics.rerun')!,
  };
};
