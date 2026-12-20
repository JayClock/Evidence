import {
  Button,
  toast,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
} from '@evidence/desktop-ui-kit';
import { ChevronDown, FileText, History } from 'lucide-react';
import type { TriageItem } from '@evidence/desktop-feature-story';
import { useCallback, useId, useMemo, useRef, useState } from 'react';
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
  canvasActionsFor,
} from '@evidence/desktop-feature-canvas';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';
import type { EditorModeling } from './useEditorModeling';
import type { CanvasNavigation } from './useCanvasNavigation';
import { DraftRestore } from '@evidence/desktop-ui-chat';
import {
  EditorReviewProposal,
  type ReviewSource,
} from './EditorReviewProposal';
import { reviewCharacterLimit, type EditorReview } from './useEditorReview';
import type { EditorPlayback } from './useEditorPlayback';
import { StoryConversationMenu } from './StoryConversationMenu';
import { useStoryConversation } from './useStoryConversation';

const canvasFocus = { kind: 'canvas' } as const;
export const EditorAiComposer = ({
  state,
  surfaces,
  modeling,
  review,
  triage,
  locateReviewSource,
  navigation,
  playback,
  initialPrompt,
  startAiDraft = true,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  modeling: EditorModeling;
  review: EditorReview;
  triage?: readonly TriageItem[];
  locateReviewSource: (source: ReviewSource) => void;
  navigation: CanvasNavigation;
  playback: EditorPlayback;
  initialPrompt?: string;
  startAiDraft?: boolean;
}) => {
  const dockRef = useRef<HTMLElement>(null);
  const contextId = useId();
  const [readOnlyScopes, setReadOnlyScopes] = useState(new Set<string>());
  const setReadOnly = (scope: string, enabled: boolean) =>
    setReadOnlyScopes((prev) => {
      const next = new Set(prev);
      if (enabled) next.add(scope);
      else next.delete(scope);
      return next;
    });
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
  const draftFocus = modeling.composerDraft?.focus;
  const variationDraft =
    draftFocus?.kind === 'canvas' &&
    draftFocus.reviewRequest?.kind === 'variation'
      ? draftFocus
      : undefined;
  const whatIfDraft =
    draftFocus?.kind === 'what_if' &&
    activeWhatIfFocus &&
    draftFocus.flowId === activeWhatIfFocus.flowId &&
    draftFocus.storyId === activeWhatIfFocus.storyId &&
    draftFocus.stepId === activeWhatIfFocus.stepId &&
    draftFocus.triggerKind === activeWhatIfFocus.triggerKind &&
    draftFocus.targetedRuleId === activeWhatIfFocus.targetedRuleId
      ? modeling.composerDraft
      : undefined;
  const composerDraft =
    draftFocus?.kind === 'what_if' ? whatIfDraft : modeling.composerDraft;
  const whatIfFocus =
    state.selection.kind === 'none' &&
    activeWhatIfFocus !== dismissedWhatIfFocus
      ? activeWhatIfFocus
      : null;
  const flow = state.flows.find(
    ({ flowId }) => flowId === surfaces.selectedFlowId,
  );
  const step =
    flow?.source === 'authored'
      ? flow.steps.find(({ sequence }) => sequence === surfaces.activeFlowStep)
      : undefined;
  const receiptId = step?.entityId;
  const explicitFocus = useMemo(
    () =>
      whatIfFocus ??
      variationDraft ??
      (composerDraft?.intent
        ? composerDraft.focus
        : focusOfSelection(state.selection)),
    [state.selection, variationDraft, whatIfFocus, composerDraft],
  );
  const activeFocus = useMemo(
    () =>
      explicitFocus ??
      (receiptId
        ? { kind: 'entities' as const, nodeIds: [receiptId] }
        : canvasFocus),
    [explicitFocus, receiptId],
  );
  const actions = useMemo(
    () =>
      canvasActionsFor(
        state.graph,
        explicitFocus ?? canvasFocus,
        canvasLens === 'engineering',
        playback.story.projection,
        playback.story.scene,
      ).map((suggestion) =>
        explicitFocus || !receiptId || suggestion.focus
          ? suggestion
          : { ...suggestion, focus: canvasFocus },
      ),
    [
      state.graph,
      explicitFocus,
      receiptId,
      canvasLens,
      playback.story.projection,
      playback.story.scene,
    ],
  );
  const label = review.subject
    ? `${review.subject.label}${review.subject.sequence ? ` · 第 ${review.subject.sequence} 步` : ''}`
    : variationDraft && activeFocus === variationDraft
      ? '双例对照草稿'
      : canvasFocusLabel(state.graph, activeFocus);
  const reviewBlocked =
    !!review.subject &&
    (state.persistence.kind === 'conflict' || !!state.reloadError);
  const storyConversation = useStoryConversation({
    state,
    surfaces,
    modeling,
    playback,
    review,
    triage,
    otherLabel: label,
    ordinary:
      !explicitFocus ||
      (!composerDraft?.intent &&
        explicitFocus.kind === 'entities' &&
        explicitFocus.nodeIds.length === 1 &&
        explicitFocus.nodeIds[0] === receiptId),
  });
  const storyQuestion = storyConversation.question;
  const scope = review.scope ?? storyConversation.currentScope;
  const readOnlyStory = !!scope && !review.subject && readOnlyScopes.has(scope);
  const blocked =
    modelActionsBlocked ||
    reviewBlocked ||
    state.persistence.kind === 'conflict' ||
    !!state.reloadError;
  const revision = state.persistenceRevision;
  const current = () =>
    !blocked && state.session.revision() === revision && !agent.running;
  const toolDraft = !!(composerDraft?.intent || variationDraft || whatIfFocus);
  const target = review.subject?.target;
  const hasStory = !!storyQuestion;
  const questions = useMemo(() => {
    if (
      !scope ||
      (!target && (!hasStory || toolDraft)) ||
      agent.messages.some(
        (m) => m.role === 'user' && m.metadata?.custom?.composerScope === scope,
      )
    )
      return [];
    const labels = target
      ? [
          '这项审阅有哪些凭证依据？',
          target.kind === 'assumption'
            ? '为什么需要确认？'
            : target.kind === 'dispute'
              ? '还缺哪些证据？'
              : '这个字段来自哪里？',
        ]
      : [
          '这一步由谁办理，目的是什么？',
          ...(storyConversation.hasFields ? ['这些字段来自哪里？'] : []),
        ];
    return labels.map((question) => ({ id: crypto.randomUUID(), question }));
  }, [
    scope,
    target,
    hasStory,
    toolDraft,
    agent.messages,
    storyConversation.hasFields,
  ]);
  const selecting = useRef(false);
  const onQuestion = async (id: string) => {
    const item = questions.find((q) => q.id === id);
    if (!item || !scope || selecting.current || !current()) return;
    selecting.current = true;
    try {
      if (review.subject) {
        await review.send(item.question);
        return;
      }
      if (!storyQuestion || toolDraft) return;
      setReadOnly(scope, true);
      await dispatchIntent(
        {
          prompt: item.question,
          focus: { kind: 'canvas', readOnly: true, storyQuestion },
          readOnly: true,
          sketch: false,
        },
        '',
        scope,
      );
    } finally {
      selecting.current = false;
    }
  };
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
    (focus: AgentTurnFocus) => {
      if (focus.kind === 'canvas' && focus.storyQuestion) {
        const { flowId, origin } = focus.storyQuestion;
        const flow = playback.localFlows.find(
          (entry) => entry.flowId === flowId,
        );
        const step = flow?.steps.find(
          ({ sequence, storyId, stepId }) =>
            sequence === origin.sequence &&
            storyId === origin.storyId &&
            stepId === origin.stepId,
        );
        return [
          flow?.flowTitle,
          '第 ' + origin.sequence + ' 步',
          step?.entityLabel,
        ]
          .filter(Boolean)
          .join(' · ');
      }
      const discussion = focus.kind === 'canvas' && focus.reviewDiscussion;
      if (!discussion) return canvasFocusLabel(state.graph, focus);
      const { target, sequence } = discussion;
      const label =
        target.kind === 'assumption'
          ? state.document.assumptions?.find(({ id }) => id === target.id)
              ?.summary
          : target.kind === 'dispute'
            ? state.document.disputes?.find(({ id }) => id === target.id)?.title
            : '业务步骤';
      return `${label ?? '业务审阅'}${sequence ? ` · 第 ${sequence} 步` : ''}`;
    },
    [state.document, state.graph, playback.localFlows],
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
      agent={review.subject ? { ...agent, stop: review.stop } : agent}
      activeFocus={review.subject ? canvasFocus : activeFocus}
      label={label}
      emptyModel={!state.document.entities.length}
      suggestions={current() ? questions : undefined}
      onQuestion={onQuestion}
      renderModeling={(hasDraft) =>
        !review.subject &&
        !composerDraft?.intent &&
        !variationDraft &&
        actions.length > 0 && (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={blocked || ai?.aiConfigured === false}
              >
                建模操作
                <ChevronDown aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent aria-label="建模操作" align="start">
              {hasDraft && (
                <DropdownMenuLabel>保留当前草稿并执行</DropdownMenuLabel>
              )}
              {actions.map((action) => (
                <DropdownMenuItem
                  key={action.title}
                  onSelect={() => {
                    if (!current() || selecting.current) return;
                    selecting.current = true;
                    void dispatchIntent({
                      ...action,
                      focus: action.focus ?? activeFocus,
                    }).finally(() => {
                      selecting.current = false;
                    });
                  }}
                >
                  {action.title}
                </DropdownMenuItem>
              ))}
              {hasDraft && <DropdownMenuItem>取消</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      }
      dispatchIntent={(intent) => {
        const draft =
          composerDraft?.intent && activeFocus === composerDraft.focus
            ? composerDraft
            : undefined;
        if (readOnlyStory && !draft && (!storyQuestion || !current()))
          return Promise.resolve(false);
        if (storyQuestion && readOnlyStory && !draft)
          return dispatchIntent(
            {
              ...intent,
              sketch: false,
              focus: { kind: 'canvas', readOnly: true, storyQuestion },
              readOnly: true,
            },
            '',
            storyConversation.currentScope,
          );
        if (!draft || review.subject)
          return dispatchIntent(intent, '', storyConversation.currentScope);
        if (draft.revision !== state.session.revision()) {
          modeling.dismissComposerDraft();
          toast.info('模型已更新，请重新检查后准备修复草稿。');
          return Promise.resolve(false);
        }
        return dispatchIntent({ ...intent, ...draft.intent }).then((sent) => {
          if (sent) modeling.dismissComposerDraft();
          return sent;
        });
      }}
      retryLastTurn={retryLastTurn}
      error={dock.error}
      modelActionsBlocked={modelActionsBlocked || reviewBlocked}
      commandBarRef={surfaces.commandBarRef}
      threadOpen={threadOpen}
      openCanvasAi={openCanvasAi}
      closeCanvasAi={closeCanvasAi}
      expandConversation={modeling.expandConversation}
      focusComposer={modeling.focusComposer}
      onDismissFocus={
        review.subject
          ? () => review.exit(true)
          : whatIfFocus
            ? () => dismissWhatIfFocus(whatIfFocus)
            : variationDraft
              ? modeling.dismissComposerDraft
              : composerDraft?.intent
                ? modeling.dismissComposerDraft
                : state.selection.kind !== 'none'
                  ? () => state.session.clearSelection()
                  : undefined
      }
      checkpoints={checkpoints}
      onOpenStory={surfaces.enterStoryReview}
      initialPrompt={initialPrompt}
      composerDraft={
        review.subject ||
        (whatIfDraft && !whatIfFocus) ||
        (variationDraft && activeFocus !== variationDraft)
          ? undefined
          : composerDraft
      }
      draftScope={
        whatIfFocus
          ? JSON.stringify([
              'what_if',
              whatIfFocus.flowId,
              whatIfFocus.storyId,
              whatIfFocus.stepId,
              whatIfFocus.triggerKind,
              whatIfFocus.targetedRuleId,
            ])
          : variationDraft
            ? JSON.stringify(variationDraft.reviewRequest)
            : storyConversation.receiptScope
      }
      reviewDraft={review.restoreDraft}
      reviewScope={review.scope}
      reviewCharacterLimit={reviewCharacterLimit}
      sendReview={review.subject ? review.send : undefined}
      onReviewDraftEdit={review.subject ? review.editDraft : undefined}
      renderAssistantMessageFooter={(messageId) => {
        const receipt = review.receipts.get(messageId);
        const source = storyConversation.answerSource(messageId);
        if (source) {
          const go = (destination: 'receipt' | 'contract' | 'delivery') => {
            if (!storyConversation.answerSource(messageId)) return;
            if (
              !playback.locate({
                flowId: source.flowId,
                stepKey: source.stepKey,
                source: source.source,
                engineering: destination === 'contract',
                fieldName:
                  destination === 'receipt' ? source.fieldName : undefined,
              })
            )
              return;
            closeCanvasAi(false);
            if (destination === 'delivery') surfaces.showDelivery();
          };
          return (
            <div className="flex min-w-0 flex-wrap items-center gap-1">
              <Button
                type="button"
                size="xs"
                variant="outline"
                title={source.label}
                className="min-w-0 max-w-full"
                onClick={() => go('receipt')}
              >
                <FileText aria-hidden />{' '}
                <span className="truncate">{source.label}</span>
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => go('contract')}
              >
                查看契约
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => go('delivery')}
              >
                交付检查
              </Button>
            </div>
          );
        }
        return (
          receipt && (
            <EditorReviewProposal
              receipt={receipt}
              onApprove={review.approve}
              onDeny={review.deny}
              blocked={
                modelActionsBlocked ||
                reviewBlocked ||
                (!!receipt.proposal.preview && !review.aiAvailable)
              }
              revision={state.persistenceRevision}
              onLocate={locateReviewSource}
            />
          )
        );
      }}
      startAiDraft={startAiDraft}
      ready={ai?.status !== null}
      startImportedSketch={modeling.startImportedSketch}
      engineeringLens={canvasLens === 'engineering'}
      canLocateMessage={canLocate}
      onLocateMessage={locate}
      resolveFocusLabel={resolveLabel}
      onSelectFocus={selectFocus}
      aiConfigured={review.subject ? review.aiAvailable : ai?.aiConfigured}
      onConfigureAi={ai?.openBuiltinSettings}
      onConfigureExternal={ai?.openExternalSettings}
      settings={
        <>
          {storyQuestion && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              aria-pressed={readOnlyStory}
              onClick={() => scope && setReadOnly(scope, !readOnlyStory)}
            >
              只读提问
            </Button>
          )}
          {review.subject && (
            <div className="w-full min-w-0 space-y-1 wrap-anywhere text-xs">
              {!storyConversation.context && (
                <p className="font-medium">{label}</p>
              )}
              <p className="text-muted-foreground">
                关闭工作区会丢弃本次讨论的原话和未发草稿。
              </p>
              {review.unsupportedAgent && (
                <p role="status">受控审阅需要支持 Evidence MCP 的对话引擎。</p>
              )}
              {review.questionText && (
                <Button
                  size="xs"
                  variant="outline"
                  onClick={review.recordQuestion}
                >
                  记录为待核实问题
                </Button>
              )}
              {review.notice && <p role="status">{review.notice}</p>}
              {review.recentInput && (
                <DraftRestore
                  draft={review.recentInput}
                  onRestore={() => review.restore(review.recentInput!)}
                  onDiscard={review.discardRecentInput}
                />
              )}
            </div>
          )}
          {ai && (
            <>
              <AiModelStatusPill size="xs" />
              <AgentSwitch />
            </>
          )}
        </>
      }
      renderDock={(id, content, { drafts, clearDrafts }) => (
        <CanvasConversationDock
          inline
          ref={dockRef}
          id={id}
          session={{
            hasMessages: agent.messages.length > 0,
            hasDrafts: [...drafts.values()].some(({ text }) => !!text.trim()),
            onClose: closeCanvasAi,
            onClear: () => {
              clearDrafts();
              storyConversation.clear();
              setReadOnlyScopes(new Set());
              modeling.dismissComposerDraft();
              review.clear();
              agent.reset();
            },
            content,
          }}
          focusLabel={label}
          headerActions={
            <StoryConversationMenu
              label="最近对话"
              trigger={
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  title="最近对话"
                  aria-label="最近对话"
                >
                  <History aria-hidden />
                </Button>
              }
              rows={storyConversation.recent(drafts)}
              currentScope={storyConversation.currentScope}
              onSelect={storyConversation.selectRecent}
            />
          }
          context={
            storyConversation.context && (
              <div className="min-w-0 shrink-0 border-b border-border px-2 py-1">
                <StoryConversationMenu
                  label="选择讨论对象"
                  trigger={
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label="选择讨论对象"
                      aria-describedby={contextId}
                      title={storyConversation.context}
                      className="w-full min-w-0 justify-between"
                    >
                      <span id={contextId} className="min-w-0 truncate">
                        {storyConversation.context}
                      </span>
                      <ChevronDown aria-hidden className="shrink-0" />
                    </Button>
                  }
                  rows={storyConversation.choices}
                  status={storyConversation.fieldNotice}
                  currentScope={storyConversation.currentScope}
                  onSelect={storyConversation.selectChoice}
                />
              </div>
            )
          }
          whatIf={!review.subject && activeFocus.kind === 'what_if'}
          busy={agent.running}
          onStop={review.subject ? review.stop : agent.stop}
        />
      )}
    />
  );
};
