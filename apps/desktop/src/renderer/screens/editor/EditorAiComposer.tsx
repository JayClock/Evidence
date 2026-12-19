import { useCallback, useMemo, useRef } from 'react';
import { AgentComposer } from '@evidence/desktop-feature-agent';
import {
  type AgentTurnFocus,
  type InquiryFocus,
} from '@evidence/desktop-contracts/agentIpc';
import { AiModelStatusPill } from '../../components/settings/AiModelStatusPill';
import { AgentSwitch } from '../../components/settings/AgentSwitch';
import {
  CanvasConversationDock,
  canvasFocusLabel,
  focusOfSelection,
  canvasSuggestionsFor,
} from '@evidence/desktop-feature-canvas';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';
import type { EditorModeling } from './useEditorModeling';
import type { CanvasNavigation } from './useCanvasNavigation';
import type { EditorPlayback } from './useEditorPlayback';

const canvasFocus = { kind: 'canvas' } as const;
export const EditorAiComposer = ({
  state,
  surfaces,
  modeling,
  navigation,
  playback,
  initialPrompt,
  startAiDraft = true,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  modeling: EditorModeling;
  navigation: CanvasNavigation;
  playback: EditorPlayback;
  initialPrompt?: string;
  startAiDraft?: boolean;
}) => {
  const dockRef = useRef<HTMLElement>(null);
  const { focusInquiry } = navigation;
  const { canvasLens } = surfaces;
  const {
    ai,
    agent,
    checkpoints,
    changedTargetsByMessageId,
    dock,
    threadOpen,
    modelActionsBlocked,
    dispatchIntent,
    retryLastTurn,
    openCanvasAi,
    closeCanvasAi,
    dismissedWhatIfFocus,
    dismissWhatIfFocus,
  } = modeling;
  const { activeWhatIfFocus } = playback.story;
  const whatIfFocus =
    state.selection.kind === 'none' &&
    activeWhatIfFocus !== dismissedWhatIfFocus
      ? activeWhatIfFocus
      : null;
  const activeFocus = useMemo(
    () => whatIfFocus ?? focusOfSelection(state.selection) ?? canvasFocus,
    [state.selection, whatIfFocus],
  );
  const suggestions = useMemo(
    () =>
      canvasSuggestionsFor(
        state.graph,
        activeFocus,
        canvasLens === 'engineering',
        playback.story.projection,
        playback.story.scene,
      ),
    [
      state.graph,
      activeFocus,
      canvasLens,
      playback.story.projection,
      playback.story.scene,
    ],
  );
  const label = canvasFocusLabel(state.graph, activeFocus);
  const focusForMessage = useCallback(
    (messageId: string): InquiryFocus | undefined => {
      const targets = changedTargetsByMessageId.get(messageId);
      if (!targets) return;
      const nodeIds = targets.nodeIds.filter((id) => state.graph.getEntity(id));
      if (nodeIds.length > 0) return { kind: 'entities', nodeIds };
      const edgeId = targets.edgeIds.find((id) =>
        state.graph.getRelationship(id),
      );
      return edgeId ? { kind: 'relationship', edgeId } : undefined;
    },
    [changedTargetsByMessageId, state.graph],
  );
  const canLocate = useCallback(
    (id: string) => focusForMessage(id) !== undefined,
    [focusForMessage],
  );
  const locate = useCallback(
    (id: string) => {
      const focus = focusForMessage(id);
      if (focus) focusInquiry(focus);
    },
    [focusForMessage, focusInquiry],
  );
  const resolveLabel = useCallback(
    (focus: AgentTurnFocus) => canvasFocusLabel(state.graph, focus),
    [state.graph],
  );
  const selectFocus = useCallback(
    (focus: AgentTurnFocus) => {
      if (focus.kind === 'what_if')
        focusInquiry({ kind: 'entities', nodeIds: [focus.entityId] });
      else if (focus.kind !== 'canvas') focusInquiry(focus);
    },
    [focusInquiry],
  );
  return (
    <AgentComposer
      agent={agent}
      activeFocus={activeFocus}
      label={label}
      emptyModel={!state.document.entities.length}
      suggestions={suggestions}
      dispatchIntent={dispatchIntent}
      retryLastTurn={retryLastTurn}
      error={dock.error}
      modelActionsBlocked={modelActionsBlocked}
      commandBarRef={surfaces.commandBarRef}
      threadOpen={threadOpen}
      openCanvasAi={openCanvasAi}
      closeCanvasAi={closeCanvasAi}
      expandConversation={modeling.expandConversation}
      focusComposer={modeling.focusComposer}
      onDismissFocus={
        whatIfFocus ? () => dismissWhatIfFocus(whatIfFocus) : undefined
      }
      checkpoints={checkpoints}
      onOpenStory={surfaces.enterStoryReview}
      initialPrompt={initialPrompt}
      composerDraft={modeling.composerDraft}
      startAiDraft={startAiDraft}
      ready={ai?.status !== null}
      startImportedSketch={modeling.startImportedSketch}
      engineeringLens={canvasLens === 'engineering'}
      canLocateMessage={canLocate}
      onLocateMessage={locate}
      resolveFocusLabel={resolveLabel}
      onSelectFocus={selectFocus}
      aiConfigured={ai?.aiConfigured}
      onConfigureAi={ai?.openBuiltinSettings}
      onConfigureExternal={ai?.openExternalSettings}
      settings={
        ai && (
          <>
            <AiModelStatusPill size="xs" />
            <AgentSwitch />
          </>
        )
      }
      renderDock={(id, content) => (
        <CanvasConversationDock
          inline
          ref={dockRef}
          id={id}
          session={{
            hasMessages: agent.messages.length > 0,
            onClose: closeCanvasAi,
            onClear: agent.reset,
            content,
          }}
          focusLabel={label}
          whatIf={activeFocus.kind === 'what_if'}
          busy={agent.running}
          onStop={agent.stop}
        />
      )}
    />
  );
};
