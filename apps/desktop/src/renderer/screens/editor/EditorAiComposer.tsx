import { MessageSquare, Sparkles, X } from 'lucide-react';
import { Button, cn } from '@evidence/desktop-ui-kit';
import {
  type AgentTurnFocus,
  type InquiryFocus,
} from '@evidence/desktop-contracts/agentIpc';
import { AiModelStatusPill } from '../../components/settings/AiModelStatusPill';
import { AgentSwitch } from '../../components/settings/AgentSwitch';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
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
  const panel = useRef<HTMLDivElement>(null);
  const [retained, setRetained] = useState(threadOpen);
  if (threadOpen && !retained) setRetained(true);
  useLayoutEffect(() => {
    if (threadOpen || !retained) return;
    // Only the shell owns the exit. Streaming indicators inside may never end.
    const exits = panel.current
      ?.getAnimations?.()
      .filter(
        (animation) =>
          'transitionProperty' in animation &&
          Number.isFinite(animation.effect?.getComputedTiming().endTime),
      );
    if (!exits?.length) {
      setRetained(false);
      return;
    }
    let current = true;
    void Promise.allSettled(exits.map((exit) => exit.finished)).then(() => {
      if (current && panel.current?.dataset.state === 'closed')
        setRetained(false);
    });
    return () => {
      current = false;
    };
  }, [threadOpen, retained]);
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
          !(await dispatchIntent({
            focus: suggestion?.focus ?? activeFocus,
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
      dispatchIntent,
      activeFocus,
      retryLastTurn,
    ],
  );
  const empty = !state.document.entities.length && !agent.messages.length;
  const label = canvasFocusLabel(state.graph, activeFocus);
  const placeholder = empty
    ? '输入业务流程、核心单据或角色，例如：采购订单分批收货与对账…'
    : activeFocus.kind === 'what_if'
      ? '讲出接下来的异常故事，或说明为何不算违约…'
      : activeFocus.kind === 'canvas'
        ? '描述业务变化或提问，AI 将辅助建模…'
        : activeFocus.kind === 'entities' && activeFocus.nodeIds.length > 1
          ? `围绕${label}继续提问…`
          : `围绕「${label}」提问或描述修改…`;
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
  const [dismissedPatch, setDismissedPatch] = useState<string>();
  const patch = checkpoints.latest;
  const latestResponse = agent.messages.findLast(
    ({ role }) => role === 'assistant',
  );
  const status = latestResponse?.status;
  const submissionError =
    status?.type === 'incomplete' &&
    status.reason === 'error' &&
    status.error === dock.error
      ? null
      : dock.error;
  const aiSession: CanvasAiControls = {
    hasMessages: agent.messages.length > 0,
    onClose: closeCanvasAi,
    onClear: agent.reset,
    content: (
      <EvidenceAgentThread
        conversation={agent}
        engineeringLens={canvasLens === 'engineering'}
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
          showComposer={modeling.focusComposer}
          ready={ai?.status !== null && !modelActionsBlocked}
          start={modeling.startImportedSketch}
        />
      )}
      <div
        role="region"
        aria-label="AI 指令"
        data-region="editor-ai-composer"
        ref={surfaces.commandBarRef}
        className="relative mx-auto flex w-full max-w-3xl flex-col items-center"
      >
        <div
          ref={panel}
          id={panelId}
          data-surface-motion="dock"
          data-persistent-surface=""
          data-state={threadOpen ? 'open' : 'closed'}
          inert={!threadOpen}
          aria-hidden={!threadOpen || undefined}
          className="pointer-events-auto absolute inset-x-0 bottom-full mb-2 flex max-h-[min(54vh,520px)] origin-bottom flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-overlay"
        >
          {retained && (
            <>
              <CanvasConversationDock
                inline
                ref={dockRef}
                id={`${panelId}-body`}
                session={aiSession}
                focusLabel={label}
                whatIf={activeFocus.kind === 'what_if'}
                busy={agent.running}
                onStop={agent.stop}
              />
              <div className="max-h-40 shrink-0 space-y-1 overflow-auto border-t border-border p-2">
                <ThreadFollowupSuggestions aria-label="AI 意图" />
                <div className="flex flex-wrap items-center gap-1 empty:hidden">
                  {ai && (
                    <>
                      <AiModelStatusPill size="xs" />
                      <AgentSwitch />
                    </>
                  )}
                </div>
                {submissionError && (
                  <p role="alert" className="text-xs text-destructive">
                    {submissionError}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
        {patch && dismissedPatch !== patch.turnId && (
          <div
            data-region="turn-checkpoint-bar"
            className="mb-2 max-h-[25vh] w-full overflow-auto rounded-lg border border-border bg-surface p-2 shadow-hud"
          >
            <InlinePatchCard
              checkpoint={patch}
              history={checkpoints.history}
              busy={modelActionsBlocked}
              canRevert={checkpoints.canRevert}
              onOpenStory={surfaces.enterStoryReview}
              onRevert={checkpoints.revert}
              onRestore={checkpoints.restore}
              onDismiss={() => {
                setDismissedPatch(patch.turnId);
                surfaces.commandBarRef.current
                  ?.querySelector<HTMLElement>('[data-canvas-thread-toggle]')
                  ?.focus();
              }}
            />
          </div>
        )}
        <div
          className={cn(
            'pointer-events-auto flex h-11 w-full min-w-0 items-center gap-2 rounded-full border border-border bg-surface pr-2 pl-3 shadow-hud focus-within:border-primary',
            canvasLens === 'engineering' && 'border-dev-border',
          )}
        >
          <Sparkles
            aria-hidden="true"
            className="size-4 shrink-0 text-primary"
          />
          {activeFocus.kind !== 'canvas' && (
            <div className="flex min-h-6 min-w-0 shrink-0 items-center rounded-full bg-accent text-xs font-medium text-primary">
              <span title={label} className="max-w-[6rem] truncate px-2">
                {label}
              </span>
              {whatIfFocus && (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label="移除对话对象"
                  onClick={() => {
                    dismissWhatIfFocus(whatIfFocus);
                    modeling.focusComposer();
                  }}
                >
                  <X aria-hidden="true" />
                </Button>
              )}
            </div>
          )}
          <ThreadComposer
            compact
            formLabel="AI 指令"
            aria-label="业务场景"
            aria-keyshortcuts="/ Meta+L Control+L"
            data-canvas-composer=""
            placeholder={placeholder}
            disabled={modelActionsBlocked && !agent.running}
            onFocus={openCanvasAi}
          />
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            aria-label={threadOpen ? '收起对话' : '展开对话'}
            title={threadOpen ? '收起对话' : '展开对话'}
            aria-controls={panelId}
            aria-expanded={threadOpen}
            data-canvas-thread-toggle=""
            onPointerDown={(event) => {
              if (threadOpen) event.preventDefault();
            }}
            onClick={threadOpen ? closeCanvasAi : modeling.expandConversation}
          >
            <MessageSquare aria-hidden="true" className="size-3.5" />
          </Button>
        </div>
      </div>
    </ExternalThreadProvider>
  );
};
