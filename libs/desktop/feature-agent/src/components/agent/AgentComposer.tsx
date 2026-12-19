import { MessageSquare, Sparkles, X } from 'lucide-react';
import { Button, cn } from '@evidence/desktop-ui-kit';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  ExternalThreadProvider,
  ThreadComposer,
  ThreadFollowupSuggestions,
  useAui,
} from '@evidence/desktop-ui-chat';
import {
  useAgentThreadAdapter,
  type AgentThreadOptions,
} from '../../state/useAgentThreadAdapter';
import type { useTurnCheckpoints } from '../../state/useTurnCheckpoints';
import {
  EvidenceAgentThread,
  type EvidenceAgentThreadProps,
} from './EvidenceAgentThread';
import { InlinePatchCard } from './InlinePatchCard';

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
  start: (prompt: string) => Promise<boolean>;
}) {
  const aui = useAui();
  const pending = useRef(true);
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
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

function ComposerScope({
  scope,
  drafts,
}: {
  scope: string | undefined;
  drafts: Map<string | undefined, string>;
}) {
  const aui = useAui();
  const current = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    if (current.current === scope) return;
    const composer = aui.composer();
    drafts.set(current.current, composer.getState().text);
    current.current = scope;
    composer.setText(drafts.get(scope) ?? '');
  }, [aui, drafts, scope]);
  return null;
}

function ComposerDraft({ draft }: { draft?: { text: string } }) {
  const aui = useAui();
  const applied = useRef<typeof draft>(undefined);
  useLayoutEffect(() => {
    if (!draft || applied.current === draft) return;
    applied.current = draft;
    const composer = aui.composer();
    const previous = composer.getState().text;
    if (previous === draft.text || previous.endsWith(`\n\n${draft.text}`))
      return;
    composer.setText(
      previous.trim() ? `${previous}\n\n${draft.text}` : draft.text,
    );
  }, [aui, draft]);
  return null;
}

interface AgentComposerProps
  extends AgentThreadOptions,
    Omit<EvidenceAgentThreadProps, 'conversation'> {
  commandBarRef: RefObject<HTMLDivElement | null>;
  renderDock: (id: string, content: ReactNode) => ReactNode;
  settings?: ReactNode;
  label: string;
  emptyModel: boolean;
  threadOpen: boolean;
  openCanvasAi: () => void;
  expandConversation: () => void;
  closeCanvasAi: () => void;
  focusComposer: () => void;
  onDismissFocus?: () => void;
  reviewScope?: string;
  reviewDraft?: { text: string };
  onReviewDraftEdit?: (text: string) => void;
  error: string | null;
  checkpoints: ReturnType<typeof useTurnCheckpoints>;
  onOpenStory: (flowId: string) => void;
  initialPrompt?: string;
  composerDraft?: { text: string };
  draftScope?: string;
  startAiDraft?: boolean;
  ready: boolean;
  startImportedSketch: (prompt: string) => Promise<boolean>;
}

export function AgentComposer(props: AgentComposerProps) {
  const {
    agent,
    threadOpen,
    modelActionsBlocked,
    activeFocus,
    label,
    emptyModel,
    initialPrompt,
    startAiDraft = true,
    commandBarRef,
    settings,
    openCanvasAi,
    closeCanvasAi,
    expandConversation,
    checkpoints,
    onOpenStory,
    focusComposer,
    onDismissFocus,
    startImportedSketch,
    ready,
    engineeringLens,
    error,
    renderDock,
  } = props;
  const { reviewScope, onReviewDraftEdit } = props;
  const drafts = useRef(new Map<string | undefined, string>());
  const adapter = useAgentThreadAdapter(props);
  const panelId = useId();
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
  const empty = emptyModel && !agent.messages.length;
  const placeholder = reviewScope
    ? '补充业务条件或询问依据…'
    : empty
      ? '输入业务流程、核心单据或角色，例如：采购订单分批收货与对账…'
      : activeFocus.kind === 'what_if'
        ? '讲出接下来的异常故事，或说明为何不算违约…'
        : activeFocus.kind === 'canvas'
          ? '描述业务变化或提问，AI 将辅助建模…'
          : activeFocus.kind === 'entities' && activeFocus.nodeIds.length > 1
            ? `围绕${label}继续提问…`
            : `围绕「${label}」提问或描述修改…`;
  const [dismissedPatch, setDismissedPatch] = useState<string>();
  const patch = checkpoints.latest;
  const latestResponse = agent.messages.findLast(
    ({ role }) => role === 'assistant',
  );
  const status = latestResponse?.status;
  const submissionError =
    status?.type === 'incomplete' &&
    status.reason === 'error' &&
    status.error === error
      ? null
      : error;
  return (
    <ExternalThreadProvider adapter={adapter}>
      <ComposerScope
        scope={reviewScope ?? props.draftScope}
        drafts={drafts.current}
      />
      <ComposerDraft draft={props.composerDraft} />
      <ComposerDraft draft={props.reviewDraft} />
      {initialPrompt && (
        <ImportedSketch
          key={initialPrompt}
          prompt={initialPrompt}
          autoStart={startAiDraft}
          showComposer={focusComposer}
          ready={ready && !modelActionsBlocked && !reviewScope}
          start={startImportedSketch}
        />
      )}
      <div
        role="region"
        aria-label="AI 指令"
        data-region="editor-ai-composer"
        ref={commandBarRef}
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
              {renderDock(
                `${panelId}-body`,
                <EvidenceAgentThread
                  conversation={agent}
                  renderAssistantMessageFooter={
                    props.renderAssistantMessageFooter
                  }
                  engineeringLens={engineeringLens}
                  canLocateMessage={props.canLocateMessage}
                  onLocateMessage={props.onLocateMessage}
                  resolveFocusLabel={props.resolveFocusLabel}
                  onSelectFocus={props.onSelectFocus}
                  aiConfigured={props.aiConfigured}
                  onConfigureAi={props.onConfigureAi}
                  onConfigureExternal={props.onConfigureExternal}
                />,
              )}
              <div className="max-h-40 shrink-0 space-y-1 overflow-auto border-t border-border p-2">
                <ThreadFollowupSuggestions aria-label="AI 意图" />
                <div className="flex flex-wrap items-center gap-1 empty:hidden">
                  {settings}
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
              onOpenStory={onOpenStory}
              onRevert={checkpoints.revert}
              onRestore={checkpoints.restore}
              onDismiss={() => {
                setDismissedPatch(patch.turnId);
                commandBarRef.current
                  ?.querySelector<HTMLElement>('[data-canvas-thread-toggle]')
                  ?.focus();
              }}
            />
          </div>
        )}
        <div
          className={cn(
            'pointer-events-auto flex h-11 w-full min-w-0 items-center gap-2 rounded-full border border-border bg-surface pr-2 pl-3 shadow-hud focus-within:border-primary',
            engineeringLens && 'border-dev-border',
          )}
        >
          <Sparkles
            aria-hidden="true"
            className="size-4 shrink-0 text-primary"
          />
          {(reviewScope ||
            props.draftScope ||
            activeFocus.kind !== 'canvas') && (
            <div className="flex min-h-6 min-w-0 shrink-0 items-center rounded-full bg-accent text-xs font-medium text-primary">
              <span title={label} className="max-w-[6rem] truncate px-2">
                {label}
              </span>
              {onDismissFocus && (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={reviewScope ? '退出审阅讨论' : '移除对话对象'}
                  onClick={() => {
                    onDismissFocus();
                    if (!reviewScope) focusComposer();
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
            onChange={(event) => onReviewDraftEdit?.(event.currentTarget.value)}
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
            onClick={threadOpen ? closeCanvasAi : expandConversation}
          >
            <MessageSquare aria-hidden="true" className="size-3.5" />
          </Button>
        </div>
      </div>
    </ExternalThreadProvider>
  );
}
