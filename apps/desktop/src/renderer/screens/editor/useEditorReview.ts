import type { LocalReviewQuestion } from '@evidence/desktop-feature-story';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import {
  ReviewProposalSchema,
  type ReviewDiscussion,
  type ReviewProposal,
} from '@evidence/desktop-contracts/agentIpc';
import { equalJsonData, type DisputePlayback } from '@evidence/schema';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorModeling } from './useEditorModeling';
import type { EditorSurfaces } from './useEditorSurfaces';

export type ReviewSubject = Pick<
  ReviewDiscussion,
  'target' | 'flowId' | 'step' | 'sequence'
> & { label: string };

export type ReviewReceipt = {
  proposal: ReviewProposal;
  status: 'request' | 'running' | 'done' | 'denied' | 'stale' | 'failed';
  error?: string;
};

const proofResultText = {
  unchanged: '暂未找到新增可核实凭证，可继续核对来源。',
  incomplete: '已补充凭证，仍有缺口，请核对举证链。',
  ready: '凭证已可核对。请查看实际来源后确认举证。',
};

export const reviewCharacterLimit = 4000;

export const reviewScopeOf = ({
  target,
  flowId,
  step,
  sequence,
}: Omit<ReviewSubject, 'label'>) =>
  JSON.stringify([target, flowId, step?.storyId, step?.stepId, sequence]);

export function useEditorReview(
  state: EditorSessionState,
  surfaces: EditorSurfaces,
  modeling: EditorModeling,
) {
  const { rootPath, session, persistenceId, persistenceRevision, persistence } =
    state;
  const { agent, ai } = modeling;
  const activeAgent = ai?.status?.agents.find(
    ({ id }) => id === ai.status?.activeAgentId,
  );
  const unsupportedAgent =
    activeAgent?.kind === 'external' && !activeAgent.supportsMcpPassthrough;
  const aiAvailable = ai?.aiConfigured !== false && !unsupportedAgent;
  const [disputeFeedback, setDisputeFeedback] = useState<
    ReadonlyMap<string, { busy: boolean; text: string; error?: boolean }>
  >(() => new Map());
  const disputeAction = useRef(false);
  const [subject, setSubject] = useState<ReviewSubject>();
  const [receipts, setReceipts] = useState<ReadonlyMap<string, ReviewReceipt>>(
    () => new Map(),
  );
  const [notice, setNotice] = useState<string>();
  const [restoreDraft, setRestoreDraft] = useState<{ text: string }>();
  const [inputs, setInputs] = useState<ReadonlyMap<string, string[]>>(
    () => new Map(),
  );
  const [draftText, setDraftText] = useState<ReadonlyMap<string, string>>(
    () => new Map(),
  );
  const [questions, setQuestions] = useState<LocalReviewQuestion[]>([]);
  const nextQuestionId = useRef(0);
  const blockedAssumptions = new Set<string>();
  for (const [key, text] of draftText) {
    const [target] = JSON.parse(key) as [ReviewSubject['target']];
    if (target.kind === 'assumption' && text.trim())
      blockedAssumptions.add(target.id);
  }
  for (const [key, values] of inputs) {
    const [target] = JSON.parse(key) as [ReviewSubject['target']];
    if (target.kind === 'assumption' && values.length)
      blockedAssumptions.add(target.id);
  }
  const active = useRef<ReviewSubject | undefined>(undefined);
  const afterNavigation = useRef<ReviewSubject | undefined>(undefined);
  const current = useRef<ReviewReceipt | undefined>(undefined);
  const mounted = useRef(false);
  const origin = useRef<HTMLElement | null>(null);
  const generation = useRef(0);
  const sending = useRef<string>(undefined);
  const discard = useCallback(
    (previewId?: string) => {
      if (previewId)
        void window.evidenceAPI.agent
          .discardReviewPreview({ rootPath, previewId })
          .catch(() => undefined);
    },
    [rootPath],
  );

  const saveReceipt = useCallback((value: ReviewReceipt) => {
    if (mounted.current)
      setReceipts((previous) =>
        new Map(previous).set(value.proposal.requestId, value),
      );
  }, []);

  const record = useCallback(
    (value: ReviewReceipt) => {
      current.current = value;
      saveReceipt(value);
    },
    [saveReceipt],
  );

  const invalidate = useCallback(
    (status: 'stale' | 'denied' = 'stale') => {
      generation.current++;
      const value = current.current;
      if (value?.status === 'request') {
        discard(value.proposal.preview?.id);
        record({ ...value, status });
      }
    },
    [discard, record],
  );

  const exit = useCallback(
    (restoreFocus = false) => {
      invalidate();
      afterNavigation.current = undefined;
      active.current = undefined;
      current.current = undefined;
      setSubject(undefined);
      setNotice(undefined);
      setRestoreDraft(undefined);
      if (restoreFocus && origin.current?.isConnected)
        origin.current.focus({ preventScroll: true });
    },
    [invalidate],
  );

  const { focusComposer } = modeling;
  const open = useCallback(
    (next: ReviewSubject) => {
      invalidate();
      if (!active.current || !equalJsonData(active.current, next)) {
        current.current = undefined;
        setNotice(undefined);
        setRestoreDraft(undefined);
      }
      active.current = next;
      setSubject(next);
      origin.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      focusComposer();
    },
    [invalidate, focusComposer],
  );

  const reviewPersistenceId = useRef(persistenceId);
  useLayoutEffect(() => {
    if (reviewPersistenceId.current === persistenceId) return;
    reviewPersistenceId.current = persistenceId;
    setInputs(new Map());
    setReceipts(new Map());
  }, [persistenceId]);

  // Navigation clears the active scope while the composer retains drafts by target.
  const { selectedFlowId, activeFlowStep, stepFocusVersion } = surfaces;
  useLayoutEffect(() => {
    const next = afterNavigation.current;
    exit();
    if (
      next &&
      next.flowId === selectedFlowId &&
      next.sequence === activeFlowStep
    )
      open(next);
  }, [
    exit,
    open,
    stepFocusVersion,
    surfaces.stageView.kind,
    persistenceId,
    selectedFlowId,
    activeFlowStep,
  ]);

  useLayoutEffect(() => {
    const value = current.current;
    if (
      persistence.kind === 'conflict' ||
      state.reloadError ||
      (value?.status === 'request' &&
        (value.proposal.revision !== persistenceRevision ||
          (!!value.proposal.preview && !aiAvailable)))
    )
      invalidate();
  }, [
    persistenceRevision,
    persistence.kind,
    state.reloadError,
    aiAvailable,
    invalidate,
  ]);

  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      generation.current++;
      if (current.current?.status === 'request')
        discard(current.current.proposal.preview?.id);
    };
  }, [discard]);

  const allowed = () =>
    !modeling.modelActionsBlocked &&
    persistence.kind !== 'conflict' &&
    !state.reloadError &&
    surfaces.allowModelAction();

  const actOnDispute = async (
    id: string,
    action: DisputePlayback['status'] | 'supplement',
  ) => {
    if (disputeAction.current || !allowed()) return;
    const revision = session.revision();
    const dispute = session
      .getDocument()
      .disputes?.find((item) => item.id === id);
    const report = (text: string, busy = false, error = false) => {
      if (mounted.current)
        setDisputeFeedback((previous) =>
          new Map(previous).set(id, { text, busy, error }),
        );
    };
    const expectedStatus =
      action === 'pending_review'
        ? 'accepted'
        : action === 'gap_reported'
          ? 'pending_review'
          : undefined;
    if (
      !dispute ||
      persistenceRevision !== revision ||
      (expectedStatus && dispute.status !== expectedStatus) ||
      (action === 'accepted' && dispute.status === 'accepted') ||
      (action === 'supplement' &&
        (dispute.status !== 'gap_reported' || !aiAvailable))
    ) {
      report('争议状态已变化，请重新核对。', false, true);
      return;
    }

    disputeAction.current = true;
    report(action === 'supplement' ? '正在补证…' : '正在保存…', true);
    try {
      if (action === 'supplement') {
        invalidate();
        modeling.openCanvasAi();
        const result = await agent.submit(
          '请核对这条争议的缺失凭证，有可靠依据时补齐并更新举证链。',
          {
            kind: 'canvas',
            reviewRequest: { kind: 'dispute', disputeId: id },
            reviewExecution: { kind: 'dispute', revision },
          },
        );
        if (!result.success) throw Error(result.error);
        report(proofResultText[result.proofOutcome ?? 'unchanged']);
      } else {
        await session.requestEdit(
          {
            operator: 'review_dispute',
            input: { id, status: action },
          },
          { expectedRevision: revision },
        );
        report(
          action === 'gap_reported'
            ? '缺口已报告，可单独授权 AI 补证。'
            : action === 'accepted'
              ? '举证已确认。'
              : '已重新进入待审。',
        );
      }
    } catch (error) {
      report(
        error instanceof Error ? error.message : '争议核对未完成。',
        false,
        true,
      );
    } finally {
      disputeAction.current = false;
    }
  };

  const send = async (original: string) => {
    const item = active.current;
    if (
      !item ||
      item !== subject ||
      sending.current === persistenceId ||
      !allowed() ||
      !aiAvailable
    )
      return false;
    if (original.length > reviewCharacterLimit) {
      setNotice('审阅问题最多可输入 ' + reviewCharacterLimit + ' 个字符。');
      return false;
    }
    invalidate();
    current.current = undefined;
    setNotice(undefined);
    const ticket = generation.current;
    const key = reviewScopeOf(item);
    const previous = inputs.get(key) ?? [];
    const { target, flowId, step, sequence } = item;
    const revision = session.revision();
    const binding: ReviewDiscussion = {
      target,
      flowId,
      step,
      sequence,
      revision,
    };
    setDraftText((current) =>
      current.get(key)?.trim() === original
        ? new Map(current).set(key, '')
        : current,
    );
    setInputs((current) =>
      new Map(current).set(key, [...previous, original].slice(-8)),
    );
    sending.current = persistenceId;
    try {
      const result = await agent.submit(
        original,
        {
          kind: 'canvas',
          readOnly: true,
          reviewDiscussion: {
            ...binding,
            ...(previous.length && { context: previous }),
          },
        },
        '',
        { composerScope: key },
      );
      if (reviewPersistenceId.current !== persistenceId) return false;
      const parsed = ReviewProposalSchema.safeParse(result.reviewProposal);
      const proposal = parsed.success ? parsed.data : undefined;
      const stillCurrent =
        ticket === generation.current &&
        active.current === item &&
        revision === session.revision();
      if (
        result.success &&
        proposal &&
        proposal.requestId === result.turnId &&
        proposal.rootPath === rootPath &&
        proposal.revision === revision &&
        proposal.original === original &&
        equalJsonData(proposal.target, target) &&
        proposal.flowId === flowId &&
        equalJsonData(proposal.step, step) &&
        proposal.sequence === sequence
      ) {
        if (stillCurrent) {
          record({ proposal, status: 'request' });
        } else {
          discard(proposal.preview?.id);
          saveReceipt({ proposal, status: 'stale' });
        }
      } else {
        discard(proposal?.preview?.id);
        if (stillCurrent && !result.cancelled)
          setNotice(
            result.success
              ? '本轮没有可核对的结构化建议。原话已保留。'
              : result.error,
          );
      }
      return true;
    } finally {
      if (sending.current === persistenceId) sending.current = undefined;
    }
  };

  const approve = async (proposal: ReviewProposal) => {
    const value = current.current;
    if (
      !value ||
      value.proposal !== proposal ||
      value.status !== 'request' ||
      proposal.target.kind !== 'assumption' ||
      !active.current ||
      !equalJsonData(active.current.target, proposal.target) ||
      !allowed()
    )
      return;
    const { id } = proposal.target;
    const assumption = session
      .getDocument()
      .assumptions?.find((item) => item.id === id);
    if (
      session.revision() !== proposal.revision ||
      assumption?.status !== 'ai_assumed' ||
      assumption.currentChoice !== proposal.currentChoice
    ) {
      invalidate();
      return;
    }

    const { preview } = proposal;
    if (preview) {
      if (
        !aiAvailable ||
        proposal.suggestion.kind !== 'revise' ||
        proposal.suggestion.unresolved.length ||
        preview.resolution.id !== id ||
        preview.beforeChoice !== assumption.currentChoice ||
        preview.choice !== proposal.suggestion.choice ||
        (preview.resolution.action !== 'override' &&
          preview.resolution.action !== 'select_alternative')
      )
        return;
    } else if (proposal.suggestion.kind !== 'keep') return;

    const running: ReviewReceipt = { ...value, status: 'running' };
    record(running);
    try {
      if (preview) {
        const result = await agent.submit(
          '请按已确认的完整业务口径和预览修订，完成后记录决议。',
          {
            kind: 'canvas',
            reviewRequest: {
              kind: 'assumption',
              resolution: preview.resolution,
            },
            reviewExecution: {
              kind: 'assumption',
              revision: proposal.revision,
              previewId: preview.id,
            },
          },
        );
        const updated = session
          .getDocument()
          .assumptions?.find((item) => item.id === id);
        if (!result.success) throw Error(result.error);
        if (
          updated?.status !== 'user_overridden' ||
          updated.currentChoice !== preview.choice
        )
          throw Error('尚未读到已提交的业务口径，请重新核对当前版本。');
      } else {
        await session.requestEdit(
          {
            operator: 'resolve_assumptions',
            input: { resolutions: [{ id, action: 'confirm' }] },
          },
          { expectedRevision: proposal.revision },
        );
      }
      if (reviewPersistenceId.current !== persistenceId) return;
      const settled = { ...running, status: 'done' } as const;
      if (current.current === running) record(settled);
      else saveReceipt(settled);
    } catch (error) {
      discard(preview?.id);
      if (reviewPersistenceId.current !== persistenceId) return;
      const settled = {
        ...running,
        status: 'failed',
        error: error instanceof Error ? error.message : '审阅未完成。',
      } as const;
      if (current.current === running) record(settled);
      else saveReceipt(settled);
    }
  };

  const lastAssistantId = agent.messages.findLast(
    ({ role }) => role === 'assistant',
  )?.id;
  useLayoutEffect(() => {
    const value = current.current;
    if (
      value?.status === 'request' &&
      value.proposal.requestId !== lastAssistantId
    )
      invalidate();
  }, [lastAssistantId, invalidate]);

  const recentInput = subject && inputs.get(reviewScopeOf(subject))?.at(-1);

  const questionText =
    subject?.target.kind === 'step'
      ? draftText.get(reviewScopeOf(subject))?.trim() || recentInput
      : undefined;
  const recordQuestion = () => {
    if (subject?.target.kind !== 'step' || !questionText) return;
    const {
      target: { storyId, stepId, fieldName },
      flowId,
      sequence,
    } = subject;
    const id = nextQuestionId.current++;
    setQuestions((previous) => {
      if (
        previous.some(
          (item) =>
            item.flowId === flowId &&
            item.storyId === storyId &&
            item.stepId === stepId &&
            item.fieldName === fieldName &&
            item.text === questionText,
        )
      )
        return previous;
      return [
        ...previous,
        {
          id,
          flowId,
          storyId,
          stepId,
          fieldName,
          sequence,
          text: questionText,
          verified: false,
        },
      ];
    });
    setNotice('问题已保存到本地会话的审阅清单。');
  };

  return {
    subject,
    questions,
    questionText,
    recordQuestion,
    verifyQuestion: (id: number) =>
      setQuestions((previous) =>
        previous.map((item) =>
          item.id === id ? { ...item, verified: true } : item,
        ),
      ),

    aiAvailable,
    unsupportedAgent,
    scope: subject && reviewScopeOf(subject),
    receipts,
    notice,
    restoreDraft,
    open,
    openAfterNavigation: (next: ReviewSubject) => {
      exit();
      afterNavigation.current = next;
    },
    exit,
    send,
    approve,
    blockedAssumptions,
    disputeFeedback,
    actOnDispute,
    editDraft: (text: string) => {
      invalidate();
      const item = active.current;
      if (item)
        setDraftText((previous) =>
          new Map(previous).set(reviewScopeOf(item), text),
        );
    },
    deny: () => invalidate('denied'),
    recentInput,
    clear: () => {
      exit();
      setReceipts(new Map());
      setInputs(new Map());
      setDraftText(new Map());
    },
    discardRecentInput: () => {
      invalidate('denied');
      if (subject)
        setInputs((previous) => {
          const next = new Map(previous);
          next.delete(reviewScopeOf(subject));
          return next;
        });
    },
    restore: (text: string) => {
      invalidate();
      setRestoreDraft({ text });
      modeling.focusComposer();
    },
  };
}

export type EditorReview = ReturnType<typeof useEditorReview>;
