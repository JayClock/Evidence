import { canonicalStepRef } from '@evidence/schema';
import type { CanvasQuickMutatorActions } from '@evidence/desktop-contracts/canvas';
import {
  type AgentTurnFocus,
  type InquiryFocus,
} from '@evidence/desktop-contracts/agentIpc';
import { AgentSwitch } from '../../components/settings/AgentSwitch';
import { CanvasFloatingHud } from '../../components/canvas/CanvasFloatingHud';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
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
} from '@evidence/desktop-feature-agent';
import {
  CanvasViewport,
  canvasFocusLabel,
  focusOfSelection,
  canvasSuggestionsFor,
  type CanvasAiControls,
} from '@evidence/desktop-feature-canvas';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';
import type { EditorModeling } from './useEditorModeling';
import type { CanvasNavigation } from './useCanvasNavigation';
import type { DiagnosticIndex } from '@evidence/model-core';
import type { EditorPlayback } from './useEditorPlayback';

const canvasFocus = { kind: 'canvas' } as const;
const convertMessage = (message: ThreadMessageLike) => message;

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

export const EditorCanvasStage = ({
  state,
  initialPrompt,
  startAiDraft = true,
  surfaces,
  navigation,
  modeling,
  playback,
  diagnostics,
  quickMutate,
  problemsPanel,
  domainFocus,
}: {
  state: EditorSessionState;
  initialPrompt?: string;
  startAiDraft?: boolean;
  surfaces: EditorSurfaces;
  navigation: CanvasNavigation;
  modeling: EditorModeling;
  playback: EditorPlayback;
  diagnostics: DiagnosticIndex;
  quickMutate?: CanvasQuickMutatorActions;
  problemsPanel: ReactNode;
  domainFocus?: ReactNode;
}) => {
  const {
    layout,
    canvasStageRef,
    canvasMemory,
    viewMode,
    canvasLens,
    toggleCanvasLens,
  } = surfaces;
  const {
    changeScope,
    scope,
    focusIssue,
    focusEdge,
    focusInquiry,
    focusRequest,
    zoomCommand,
    foldContext,
    focusedContractId,
    revealOnGraph,
  } = navigation;
  const {
    ai,
    agent,
    patchReview,
    pendingPatchMessageId,
    changedTargetsByMessageId,
    dock,
    threadOpen,
    modelActionsBlocked,
    clearFrame,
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
  const composerSlot = (
    <>
      <ThreadFollowupSuggestions aria-label="AI 意图" />
      <ThreadComposer
        ComposerExtra={ai ? AgentSwitch : undefined}
        formLabel="画布意图"
        aria-label="业务场景"
        aria-keyshortcuts="/ Meta+Shift+K Control+Shift+K"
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
            ? '请先完成当前澄清或确认待审修改。'
            : multiline
              ? 'Enter 提交 · Shift+Enter 换行'
              : undefined
        }
      />
    </>
  );
  const { review, accept: acceptPatch, revert: revertPatch } = patchReview;
  const isAgentPatch = review?.transactions[0].source === 'agent';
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
  const reviewBusy = agent.running || state.session.isDocumentLocked();
  const pending = state.session.getPendingReview();
  const [progressSummary, setProgressSummary] = useState<{
    pending: typeof pending;
    summaries: string[];
  }>();
  useEffect(() => {
    if (!pending || reviewBusy) return;
    let active = true;
    const rootPath = state.project.rootPath;
    void Promise.all(
      [pending.before, pending.after].map((document) =>
        window.evidenceAPI.story.load({ rootPath, document }),
      ),
    )
      .then(([before, after]) => {
        if (!active || !before || !after) return;
        const summaries = after.flows.flatMap((flow) => {
          if (flow.source !== 'authored' || !flow.prefixProgress) return [];
          const prior = before.flows.find(
            ({ flowId }) => flowId === flow.flowId,
          )?.prefixProgress;
          const next = flow.prefixProgress;
          if (
            prior?.compiledCount === next.compiledCount &&
            prior.totalCount === next.totalCount
          )
            return [];
          return [
            `${flow.flowTitle}：验收前缀 ${prior?.compiledCount ?? 0}/${prior?.totalCount ?? 0} → ${next.compiledCount}/${next.totalCount} 步`,
          ];
        });
        setProgressSummary({ pending, summaries });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [pending, reviewBusy, state.project.rootPath]);
  const storyProgressSummary =
    progressSummary?.pending === pending
      ? progressSummary?.summaries
      : undefined;
  const reviewCard = useMemo(
    () =>
      review ? (
        <InlinePatchCard
          review={review}
          storyProgressSummary={storyProgressSummary}
          busy={reviewBusy}
          placement={isAgentPatch ? 'thread' : 'bar'}
          focusOnMount={review.transactions[0].source === 'ui'}
          onAccept={acceptPatch}
          onSyncStoryDrift={
            unconfigured
              ? undefined
              : (drifts) => {
                  const details = drifts.map(
                    ({ storyId, storyTitle, stepId, summary }) =>
                      `- ${storyTitle}（${stepId ? canonicalStepRef(storyId, stepId) : storyId}）：${summary}`,
                  );
                  void ask({
                    focus: { kind: 'canvas' },
                    sketch: false,
                    prompt: `请根据刚才保留的模型修改，同步以下受影响的领域故事。按故事和步骤 ID 核对 steps、fixtures 与 narration，只更新有事实依据的内容。缺少业务取值时先追问。完成后运行 run_sensors。\n${details.join('\n')}`,
                  });
                }
          }
          onRevert={revertPatch}
          onFocusEntity={revealOnGraph}
          onFocusEdge={focusEdge}
        />
      ) : null,
    [
      review,
      storyProgressSummary,
      reviewBusy,
      isAgentPatch,
      acceptPatch,
      unconfigured,
      ask,
      revertPatch,
      revealOnGraph,
      focusEdge,
    ],
  );
  const aiSession: CanvasAiControls = {
    open: threadOpen,
    hasMessages: agent.messages.length > 0,
    hasPendingPatch: isAgentPatch,
    onOpen: openCanvasAi,
    onClose: closeCanvasAi,
    onClear: agent.reset,
    content: (
      <EvidenceAgentThread
        conversation={agent}
        pendingPatch={isAgentPatch ? reviewCard : null}
        pendingPatchMessageId={pendingPatchMessageId}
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
      {!surfaces.ledgerActive && (
        <div
          ref={canvasStageRef}
          data-region="canvas-stage"
          tabIndex={-1}
          onKeyDown={(event) => {
            if (
              event.defaultPrevented ||
              event.nativeEvent.isComposing ||
              event.nativeEvent.keyCode === 229 ||
              event.metaKey ||
              event.ctrlKey ||
              event.altKey ||
              event.shiftKey ||
              event.repeat
            )
              return;
            if (event.key !== 'Delete' && event.key !== 'Backspace') return;
            const target = event.target;
            if (
              !(target instanceof Element) ||
              !event.currentTarget.contains(target) ||
              target.closest(
                'input, textarea, select, [contenteditable], [role="dialog"], [role="menu"], [data-canvas-control], [data-patch-review]',
              )
            )
              return;
            const selection = state.session.getSelection();
            if (selection.kind === 'relationship' && quickMutate) {
              event.preventDefault();
              quickMutate.deleteSelection(selection);
            }
          }}
          className="relative flex h-full min-h-0 flex-1 flex-col"
        >
          {state.canvas.layoutError !== null ? (
            <div
              role="alert"
              className="absolute top-24 left-5 z-40 rounded bg-surface px-3 py-2 text-sm shadow"
            >
              画布布局失败：{state.canvas.layoutError}
            </div>
          ) : null}
          <div className="relative min-h-0 flex-1">
            <CanvasViewport
              graph={state.graph}
              layout={state.canvas.layout}
              projection={state.canvas.projection}
              focusedContractId={focusedContractId}
              domainFocus={domainFocus}
              onOpenDomain={surfaces.openDomain}
              onFoldContext={foldContext}
              onQuickMutate={quickMutate}
              onDispatchIntent={modelActionsBlocked ? undefined : ask}
              onViewLedger={() => surfaces.workspaceView.setSurface('ledger')}
              onInspect={surfaces.expandRightRail}
              document={state.document}
              viewMode={viewMode}
              selection={state.selection}
              playback={playback.controls}
              activeWhatIfFocus={whatIfFocus}
              onDismissWhatIfFocus={dismissWhatIfFocus}
              flowHighlight={domainFocus ? null : navigation.flowHighlight}
              activeFlowStep={surfaces.activeFlowStep}
              previewFlowStep={surfaces.previewFlowStep}
              onSelectFlowStep={playback.chooseStep}
              onPreviewFlowStep={surfaces.setPreviewFlowStep}
              onClearFlow={surfaces.escapeFlow}
              onEscapeFlow={surfaces.escapeFlow}
              focusRequest={focusRequest}
              zoomCommand={zoomCommand}
              viewportMemory={canvasMemory}
              frameRequest={review ? dock.frameAddedIds : null}
              onFrameComplete={clearFrame}
              hud={(controls) => (
                <CanvasFloatingHud
                  {...controls}
                  canvasLens={canvasLens}
                  onToggleCanvasLens={toggleCanvasLens}
                  hasSelection={state.selection.kind !== 'none'}
                  onClearSelection={() => state.session.clearSelection()}
                />
              )}
              diagnostics={
                canvasLens === 'engineering' ? diagnostics : undefined
              }
              composerSlot={composerSlot}
              agentBusy={agent.running}
              onStopAgent={agent.stop}
              aiSession={aiSession}
              onOpenIssues={(issues) => {
                if (issues[0] === undefined) return;
                layout.openProblemsWithIssue(issues[0].issueId);
                focusIssue(issues[0]);
              }}
              overlay={review?.overlay ?? null}
              hideComposer={review !== null && !isAgentPatch}
              scope={scope}
              scopeGroups={state.layout.contextGroups}
              onScopeChange={changeScope}
              onSelectNode={(id, additive) =>
                additive
                  ? state.session.toggleSelectNode(id)
                  : state.session.select(id)
              }
              onSelectEdge={state.session.selectEdge}
              onClearSelection={() => state.session.clearSelection()}
            />

            {problemsPanel}
          </div>
          {reviewCard && !isAgentPatch && (
            <div
              data-canvas-control=""
              data-evidence-capture-hide=""
              data-region="patch-review-bar"
              className="flex max-h-[40%] shrink-0 justify-center overflow-y-auto border-t border-border bg-background px-3 py-2"
            >
              {reviewCard}
            </div>
          )}
        </div>
      )}
    </ExternalThreadProvider>
  );
};
