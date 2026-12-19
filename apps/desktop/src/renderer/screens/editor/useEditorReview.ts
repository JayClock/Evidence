import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import {
  ReviewProposalSchema,
  type ReviewDiscussion,
  type ReviewProposal,
} from '@evidence/desktop-contracts/agentIpc';
import { equalJsonData } from '@evidence/schema';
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

const keyOf = ({ target }: ReviewSubject) => JSON.stringify(target);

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
  const [subject, setSubject] = useState<ReviewSubject>();
  const [receipts, setReceipts] = useState<ReadonlyMap<string, ReviewReceipt>>(
    () => new Map(),
  );
  const [notice, setNotice] = useState<string>();
  const [restoreDraft, setRestoreDraft] = useState<{ text: string }>();
  const [inputs, setInputs] = useState<ReadonlyMap<string, string[]>>(
    () => new Map(),
  );
  const active = useRef<ReviewSubject | undefined>(undefined);
  const current = useRef<ReviewReceipt | undefined>(undefined);
  const mounted = useRef(false);
  const origin = useRef<HTMLElement | null>(null);
  const generation = useRef(0);
  const sending = useRef(false);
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

  const open = (next: ReviewSubject) => {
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
    modeling.focusComposer();
  };

  // Navigation clears the active scope while the composer retains drafts by target.
  useLayoutEffect(() => {
    exit();
  }, [exit, surfaces.stepFocusVersion, surfaces.stageView.kind, persistenceId]);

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

  const send = async (original: string) => {
    const item = active.current;
    if (
      !item ||
      item !== subject ||
      sending.current ||
      !allowed() ||
      !aiAvailable
    )
      return false;
    if (original.length > 4000) {
      setNotice('审阅问题最多可输入 4000 个字符。');
      return false;
    }
    invalidate();
    current.current = undefined;
    setNotice(undefined);
    const ticket = generation.current;
    const key = keyOf(item);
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
    setInputs((current) =>
      new Map(current).set(key, [...previous, original].slice(-8)),
    );
    sending.current = true;
    try {
      const result = await agent.submit(original, {
        kind: 'canvas',
        readOnly: true,
        reviewDiscussion: {
          ...binding,
          ...(previous.length && { context: previous }),
        },
      });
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
        if (stillCurrent)
          setNotice(
            result.success
              ? '本轮没有可核对的结构化建议。原话已保留。'
              : result.error,
          );
      }
      return true;
    } finally {
      sending.current = false;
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
      const settled = { ...running, status: 'done' } as const;
      if (current.current === running) record(settled);
      else saveReceipt(settled);
    } catch (error) {
      discard(preview?.id);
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

  const stop = async () => {
    invalidate();
    await agent.stop();
  };

  const recentInput = subject && inputs.get(keyOf(subject))?.at(-1);

  return {
    subject,
    aiAvailable,
    unsupportedAgent,
    scope: subject && keyOf(subject),
    receipts,
    notice,
    restoreDraft,
    open,
    exit,
    stop,
    send,
    approve,
    editDraft: () => invalidate(),
    deny: () => invalidate('denied'),
    recentInput,
    clear: () => {
      exit();
      setReceipts(new Map());
      setInputs(new Map());
    },
    discardRecentInput: () => {
      invalidate('denied');
      if (subject)
        setInputs((previous) => {
          const next = new Map(previous);
          next.delete(keyOf(subject));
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
