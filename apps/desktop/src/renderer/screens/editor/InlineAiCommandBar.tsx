import type { CanvasQuickMutatorActions } from '@evidence/desktop-contracts/canvas';
import {
  type AgentTurnFocus,
  type InquiryFocus,
} from '@evidence/desktop-contracts/agentIpc';
import { AiModelStatusPill } from '../../components/settings/AiModelStatusPill';
import { AgentSwitch } from '../../components/settings/AgentSwitch';
import { useCallback, useEffect, useId, useMemo, useRef } from 'react';
import {
  ExternalThreadProvider,
  MessageNotSentError,
  ThreadComposer,
  ThreadFollowupSuggestions,
  useAui,
  type ExternalThreadAdapter,
  type ThreadMessageLike,
} from '@evidence/desktop-ui-chat';
import {
  EvidenceAgentThread,
  InlinePatchCard,
  stripStorySuggestions,
} from '@evidence/desktop-feature-agent';
import {
  CanvasIntentBar,
  CanvasConversationDock,
  canvasFocusLabel,
  focusOfSelection,
  canvasSuggestionsFor,
  type CanvasAiControls,
} from '@evidence/desktop-feature-canvas';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';
import type { EditorModeling } from './useEditorModeling';
import type { CanvasNavigation } from './useCanvasNavigation';
import type { EditorPlayback } from './useEditorPlayback';

const canvasFocus = { kind: 'canvas' } as const;
const convertMessage = (message: ThreadMessageLike): ThreadMessageLike => {
  if (message.role !== 'assistant') return message;
  const content =
    typeof message.content === 'string'
      ? stripStorySuggestions(message.content)
      : message.content.map((part) =>
          part.type === 'text'
            ? { ...part, text: stripStorySuggestions(part.text) }
            : part,
        );
  return { ...message, content };
};

/** Seed the runtime once, then start only if the original text is still in the composer. */
function ImportedSketch({
  prompt,
  ready,
  autoStart,
  showComposer,
  start,
}: {
  prompt: string;
  ready: boolean;
  autoStart: boolean;
  showComposer: () => void;
  start: EditorModeling['startImportedSketch'];
}) {
  const aui = useAui();
  const pending = useRef(true);
  useEffect(() => {
    aui.composer().setText(prompt);
    if (!autoStart) showComposer();
  }, [aui, prompt, autoStart, showComposer]);
  useEffect(() => {
    if (!autoStart || !ready || !pending.current) return;
    // The live-model bridge subscribes in the parent editor's mount effect.
    const timer = setTimeout(async () => {
      pending.current = false;
      const composer = aui.composer();
      if (composer.getState().text !== prompt) return;
      if ((await start(prompt)) && composer.getState().text === prompt)
        composer.setText('');
    }, 0);
    return () => clearTimeout(timer);
  }, [aui, prompt, ready, autoStart, start]);
  return null;
}

export const InlineAiCommandBar = ({
  state,
  surfaces,
  modeling,
  navigation,
  playback,
  quickMutate,
  initialPrompt,
  startAiDraft = true,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  modeling: EditorModeling;
  navigation: CanvasNavigation;
  playback: EditorPlayback;
  quickMutate?: CanvasQuickMutatorActions;
  initialPrompt?: string;
  startAiDraft?: boolean;
}) => {
  const panelId = useId();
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
  const { pause, activeWhatIfFocus } = playback.story;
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
  const ask = useCallback(
    (intent: Parameters<typeof dispatchIntent>[0]) => {
      pause();
      return dispatchIntent(intent);
    },
    [dispatchIntent, pause],
  );
  const unconfigured = ai?.aiConfigured === false;
  const adapter = useMemo<ExternalThreadAdapter>(
    () => ({
      messages: agent.messages,
      convertMessage,
      isRunning: agent.running,
      isDisabled: modelActionsBlocked && !agent.running,
      isSendDisabled: modelActionsBlocked || unconfigured,
      suggestions,
      onNew: async (message) => {
        const prompt = message.content
          .filter((part) => part.type === 'text')
          .map((part) => part.text)
          .join('\n')
          .trim();
        const suggestion = suggestions.find((item) => item.prompt === prompt);
        if (
          prompt &&
          !(await ask({
            focus: activeFocus,
            prompt,
            readOnly: suggestion?.readOnly,
            rehearsal: suggestion?.rehearsal,
          }))
        )
          throw new MessageNotSentError();
      },
      onCancel: agent.stop,
      onReload: unconfigured
        ? undefined
        : async (parentId) => {
            pause();
            await retryLastTurn(parentId);
          },
    }),
    [
      agent.messages,
      agent.running,
      agent.stop,
      modelActionsBlocked,
      unconfigured,
      suggestions,
      ask,
      activeFocus,
      pause,
      retryLastTurn,
    ],
  );
  const multiline = !state.document.entities.length && !agent.messages.length;
  const label = canvasFocusLabel(state.graph, activeFocus);
  const placeholder = multiline
    ? '输入业务流程、核心单据或角色，例如：采购订单分批收货与对账…'
    : activeFocus.kind === 'what_if'
      ? '讲出接下来的异常故事，或说明为何不算违约…'
      : activeFocus.kind === 'canvas'
        ? '描述业务变化或提问，AI 将辅助建模…'
        : activeFocus.kind === 'entities' && activeFocus.nodeIds.length > 1
          ? `围绕${label}继续提问…`
          : `围绕「${label}」提问或描述修改…`;
  const ComposerControls = ai ? AgentSwitch : undefined;
  const composerSlot = (
    <>
      <ThreadFollowupSuggestions aria-label="AI 意图" />
      <ThreadComposer
        ComposerExtra={ComposerControls}
        formLabel="画布意图"
        aria-label="业务场景"
        aria-keyshortcuts="/ Meta+L Control+L"
        data-canvas-composer=""
        multiline={multiline}
        placeholder={placeholder}
        disabled={modelActionsBlocked && !agent.running}
        onFocus={() => {
          pause();
          if (unconfigured) openCanvasAi();
        }}
        error={dock.error || (!threadOpen ? agent.stopError : null)}
        hint={
          modelActionsBlocked && !agent.running
            ? '当前模型正在更新。'
            : multiline
              ? 'Enter 提交 · Shift+Enter 换行'
              : undefined
        }
      />
    </>
  );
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
  const aiSession: CanvasAiControls = {
    open: threadOpen,
    hasMessages: agent.messages.length > 0,
    onOpen: openCanvasAi,
    onClose: closeCanvasAi,
    onClear: agent.reset,
    content: (
      <EvidenceAgentThread
        conversation={agent}
        canLocateMessage={canLocate}
        onLocateMessage={locate}
        resolveFocusLabel={resolveLabel}
        onSelectFocus={selectFocus}
        aiConfigured={ai?.aiConfigured}
        onConfigureAi={ai?.openBuiltinSettings}
        onConfigureExternal={ai?.openExternalSettings}
      />
    ),
  };
  return (
    <ExternalThreadProvider adapter={adapter}>
      {initialPrompt && (
        <ImportedSketch
          prompt={initialPrompt}
          autoStart={startAiDraft}
          showComposer={openCanvasAi}
          ready={ai?.status !== null && !modelActionsBlocked}
          start={modeling.startImportedSketch}
        />
      )}
      <div
        data-region="inline-ai-command-bar"
        ref={surfaces.commandBarRef}
        className="relative flex min-h-0 max-h-[45vh] w-full shrink-0 flex-col border-t border-border bg-surface"
      >
        <CanvasConversationDock
          inline
          ref={dockRef}
          id={panelId}
          session={aiSession}
          focusLabel={label}
          whatIf={activeFocus.kind === 'what_if'}
          busy={agent.running}
          onStop={agent.stop}
        />
        {checkpoints.latest && (
          <div data-region="turn-checkpoint-bar" className="shrink-0 px-3 py-1">
            <InlinePatchCard
              compact={!threadOpen}
              checkpoint={checkpoints.latest}
              history={checkpoints.history}
              busy={modelActionsBlocked}
              canRevert={checkpoints.canRevert}
              onOpenStory={surfaces.enterStoryReview}
              onRevert={checkpoints.revert}
              onRestore={checkpoints.restore}
            />
          </div>
        )}
        <CanvasIntentBar
          inline
          accessory={ai && <AiModelStatusPill size="xs" />}
          composerSlot={composerSlot}
          panelId={panelId}
          threadOpen={threadOpen}
          hasMessages={aiSession.hasMessages}
          onToggleThread={
            threadOpen ? closeCanvasAi : modeling.expandConversation
          }
          graph={state.graph}
          selection={state.selection}
          engineeringLens={canvasLens === 'engineering'}
          onQuickMutate={quickMutate}
          onViewLedger={() => surfaces.setEngineeringSubView('ledger')}
          activeWhatIfFocus={whatIfFocus}
          onDismissWhatIfFocus={dismissWhatIfFocus}
        />
      </div>
    </ExternalThreadProvider>
  );
};
