import type { LocalReviewQuestion } from '@evidence/desktop-feature-story';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createActor, type ActorRefFrom, type SnapshotFrom } from 'xstate';
import type { ReviewProposal } from '@evidence/desktop-contracts/agentIpc';
import type { DisputePlayback } from '@evidence/schema';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorModeling } from './useEditorModeling';
import type { EditorSurfaces } from './useEditorSurfaces';
import {
  editorReviewMachine,
  emptyReview,
  reviewScopeOf,
  type ReviewSubject,
} from './editorReviewMachine';

export {
  reviewScopeOf,
  type ReviewReceipt,
  type ReviewSubject,
} from './editorReviewMachine';

const proofResultText = {
  unchanged: '暂未找到新增可核实凭证，可继续核对来源。',
  incomplete: '已补充凭证，仍有缺口，请核对举证链。',
  ready: '凭证已可核对。请查看实际来源后确认举证。',
};

export const reviewCharacterLimit = 4000;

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
  const workspace = useMemo(
    () => ({ rootPath, persistenceId }),
    [rootPath, persistenceId],
  );
  const actor = useRef<ActorRefFrom<typeof editorReviewMachine>>(null);
  const [review, setReview] =
    useState<SnapshotFrom<typeof editorReviewMachine>>();
  const { subject, receipts, notice, restoreDraft, inputs, draftText } =
    review?.context ?? emptyReview;
  const [questions, setQuestions] = useState<LocalReviewQuestion[]>([]);
  const nextQuestionId = useRef(0);
  const afterNavigation = useRef<ReviewSubject | undefined>(undefined);
  const origin = useRef<HTMLElement | null>(null);
  const disputeAction = useRef<object>(null);

  useLayoutEffect(() => {
    const next = createActor(editorReviewMachine);
    const subscription = next.subscribe(setReview);
    actor.current = next.start();
    return () => {
      actor.current = null;
      subscription.unsubscribe();
      next.send({ type: 'CLEAR' });
      next.stop();
    };
  }, []);

  useLayoutEffect(() => {
    actor.current?.send({ type: 'WORKSPACE', workspace });
    afterNavigation.current = undefined;
    origin.current = null;
    disputeAction.current = null;
    setDisputeFeedback((previous) => (previous.size ? new Map() : previous));
  }, [workspace]);

  const { focusComposer } = modeling;
  const { selectedFlowId, activeFlowStep, stepFocusVersion } = surfaces;
  useLayoutEffect(() => {
    const next = afterNavigation.current;
    afterNavigation.current = undefined;
    if (
      next &&
      next.flowId === selectedFlowId &&
      next.sequence === activeFlowStep
    ) {
      actor.current?.send({ type: 'SUBJECT', subject: next });
      origin.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      focusComposer();
    } else {
      actor.current?.send({ type: 'SUBJECT' });
    }
  }, [
    activeFlowStep,
    focusComposer,
    selectedFlowId,
    stepFocusVersion,
    surfaces.stageView.kind,
    workspace,
  ]);

  const blocked = persistence.kind === 'conflict' || !!state.reloadError;
  useLayoutEffect(() => {
    actor.current?.send({
      type: 'CHECK',
      signals: { blocked, aiAvailable, revision: persistenceRevision },
    });
  }, [persistenceRevision, blocked, aiAvailable]);

  const lastAssistantId = agent.messages.findLast(
    ({ role }) => role === 'assistant',
  )?.id;
  useLayoutEffect(() => {
    actor.current?.send({ type: 'ASSISTANT_CHANGED', id: lastAssistantId });
  }, [lastAssistantId]);

  const currentActor = () => {
    const current = actor.current;
    return current?.getSnapshot().context.workspace === workspace
      ? current
      : undefined;
  };
  const subjectActor = () => {
    const current = currentActor();
    return current?.getSnapshot().context.subject === subject
      ? current
      : undefined;
  };
  const open = (next: ReviewSubject) => {
    const current = currentActor();
    if (!current) return;
    current.send({ type: 'SUBJECT', subject: next });
    origin.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    focusComposer();
  };
  const exit = (restoreFocus = false) => {
    const current = currentActor();
    if (!current) return;
    afterNavigation.current = undefined;
    current.send({ type: 'SUBJECT' });
    if (restoreFocus && origin.current?.isConnected)
      origin.current.focus({ preventScroll: true });
  };

  const allowed = () =>
    !modeling.modelActionsBlocked && !blocked && surfaces.allowModelAction();

  const actOnDispute = async (
    id: string,
    action: DisputePlayback['status'] | 'supplement',
  ) => {
    const current = currentActor();
    if (!current || disputeAction.current || !allowed()) return;
    const revision = session.revision();
    const dispute = session
      .getDocument()
      .disputes?.find((item) => item.id === id);
    const report = (text: string, busy = false, error = false) => {
      if (currentActor() === current)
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

    const operation = {};
    disputeAction.current = operation;
    report(action === 'supplement' ? '正在补证…' : '正在保存…', true);
    try {
      if (action === 'supplement') {
        current.send({ type: 'INVALIDATE' });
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
      if (disputeAction.current === operation) disputeAction.current = null;
    }
  };

  const send = async (original: string) => {
    const current = currentActor();
    if (!current || !subject || !allowed() || !aiAvailable) return false;
    if (original.length > reviewCharacterLimit) {
      current.send({
        type: 'NOTICE',
        notice: `审阅问题最多可输入 ${reviewCharacterLimit} 个字符。`,
      });
      return false;
    }
    const { inputs } = current.getSnapshot().context;
    const event = {
      type: 'SEND' as const,
      request: {
        workspace,
        subject,
        original,
        revision: session.revision(),
        previous: inputs.get(reviewScopeOf(subject)) ?? [],
        session,
        submit: agent.submit,
      },
    };
    if (!current.getSnapshot().can(event)) return false;
    current.send(event);
    return true;
  };

  const approve = async (proposal: ReviewProposal) => {
    const current = currentActor();
    if (!current || !allowed() || proposal.target.kind !== 'assumption') return;
    current.send({
      type: 'APPROVE',
      submission: {
        workspace,
        proposal,
        assumptionId: proposal.target.id,
        session,
        submit: agent.submit,
      },
      aiAvailable,
    });
  };

  const scope = subject && reviewScopeOf(subject);
  const recentInput = scope && inputs.get(scope)?.at(-1);

  const questionText =
    subject?.target.kind === 'step'
      ? (scope && draftText.get(scope)?.trim()) || recentInput
      : undefined;
  const recordQuestion = () => {
    const current = subjectActor();
    if (!current || subject?.target.kind !== 'step' || !questionText) return;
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
    current.send({
      type: 'NOTICE',
      notice: '问题已保存到本地会话的审阅清单。',
    });
  };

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
    scope,
    receipts,
    notice,
    restoreDraft,
    open,
    openAfterNavigation: (next: ReviewSubject) => {
      if (!currentActor()) return;
      exit();
      afterNavigation.current = next;
    },
    exit,
    send,
    approve,
    blockedAssumptions,
    disputeFeedback,
    actOnDispute,
    editDraft: (text: string) => subjectActor()?.send({ type: 'EDIT', text }),
    deny: (proposal: ReviewProposal) =>
      currentActor()?.send({ type: 'DENY', proposal }),
    recentInput,
    clear: () => {
      afterNavigation.current = undefined;
      currentActor()?.send({ type: 'CLEAR' });
    },
    discardRecentInput: () => subjectActor()?.send({ type: 'DROP_INPUT' }),
    restore: (text: string) => {
      const current = subjectActor();
      if (!current) return;
      current.send({ type: 'RESTORE', text });
      focusComposer();
    },
  };
}

export type EditorReview = ReturnType<typeof useEditorReview>;
