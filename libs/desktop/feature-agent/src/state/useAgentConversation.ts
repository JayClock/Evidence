import type { ThreadMessageLike } from '@evidence/desktop-ui-chat';
import type {
  AgentPromptInput,
  AgentPromptResult,
  AgentTurnFocus,
  EvidenceAgentApi,
  StoryAnswerSource,
  FollowUps,
} from '@evidence/desktop-contracts/agentIpc';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AgentTurnMessages } from './agentTurnMessages';

type ExecutePrompt = (
  input: AgentPromptInput,
  isCancelled: () => boolean,
) => Promise<AgentPromptResult>;
type Status = NonNullable<ThreadMessageLike['status']>;

interface Transcript {
  messages: readonly ThreadMessageLike[];
  focusByMessageId: ReadonlyMap<string, AgentTurnFocus>;
  followUps: ReadonlyMap<string, FollowUps>;
  storyAnswerSources: ReadonlyMap<string, StoryAnswerSource>;
}

const emptyTranscript: Transcript = {
  messages: [],
  focusByMessageId: new Map(),
  storyAnswerSources: new Map(),
  followUps: new Map(),
};

/** One in-flight IPC turn per editor, with its original canvas focus. */
export const useAgentConversation = (
  api: Pick<EvidenceAgentApi, 'onEvent' | 'abort'> &
    Partial<Pick<EvidenceAgentApi, 'discardReviewPreview'>>,
  rootPath: string,
  executePrompt: ExecutePrompt,
) => {
  const [transcript, setTranscript] = useState(emptyTranscript);
  const [running, setRunning] = useState(false);
  const [stopError, setStopError] = useState<string | null>(null);
  const active = useRef<(AgentTurnMessages & { id: string }) | null>(null);
  const pendingFrame = useRef<number | null>(null);

  const cancelFrame = useCallback(() => {
    if (pendingFrame.current !== null) {
      cancelAnimationFrame(pendingFrame.current);
      pendingFrame.current = null;
    }
  }, []);

  const update = useCallback(
    (turn: AgentTurnMessages & { id: string }, status: Status) => {
      const content = turn.content();
      setTranscript((current) => ({
        ...current,
        messages: current.messages.map((message) =>
          message.id === turn.id ? { ...message, content, status } : message,
        ),
      }));
    },
    [],
  );

  useEffect(() => {
    setTranscript(emptyTranscript);
    setRunning(false);
    setStopError(null);
    const unsubscribe = api.onEvent(({ rootPath: root, turnId, event }) => {
      const turn = active.current;
      if (root !== rootPath || !turn || (turnId && turnId !== turn.id)) return;
      turn.receive(event);
      if (pendingFrame.current === null) {
        pendingFrame.current = requestAnimationFrame(() => {
          pendingFrame.current = null;
          update(turn, { type: 'running' });
        });
      }
    });
    return () => {
      cancelFrame();
      active.current = null;
      unsubscribe();
    };
  }, [api, rootPath, update, cancelFrame]);

  const submit = useCallback(
    async (
      text: string,
      focus?: AgentTurnFocus,
      promptPrefix = '',
      {
        retryOfTurnId,
        composerScope,
        revision,
        readOnlyContextId,
      }: {
        retryOfTurnId?: string;
        composerScope?: string;
        revision?: number;
        readOnlyContextId?: string;
      } = {},
    ): Promise<AgentPromptResult & { turnId?: string }> => {
      const trimmed = text.trim();
      if (!trimmed || active.current)
        return { success: false, error: '请等待当前问询结束并输入业务内容。' };
      if (
        readOnlyContextId !== undefined &&
        (revision === undefined ||
          focus?.kind !== 'entities' ||
          focus.readOnly !== true ||
          focus.rehearsal ||
          focus.inquiry)
      )
        return { success: false, error: '只读提问需要有效的词条和模型版本。' };
      const turn = Object.assign(new AgentTurnMessages(), {
        id: crypto.randomUUID(),
      });
      active.current = turn;
      setRunning(true);
      setStopError(null);
      const userId = `${turn.id}:user`;
      setTranscript((current) => ({
        ...current,
        messages: [
          ...current.messages,
          {
            id: userId,
            role: 'user',
            content: trimmed,
            createdAt: new Date(),
            ...((promptPrefix || composerScope || revision !== undefined) && {
              metadata: {
                custom: {
                  promptPrefix,
                  composerScope,
                  revision,
                  ...(readOnlyContextId !== undefined && { readOnlyContextId }),
                },
              },
            }),
          },
          {
            id: turn.id,
            role: 'assistant',
            content: [],
            status: { type: 'running' },
            ...(readOnlyContextId !== undefined && {
              metadata: { custom: { readOnlyContextId } },
            }),
          },
        ],
        focusByMessageId: focus
          ? new Map(current.focusByMessageId).set(userId, focus)
          : current.focusByMessageId,
      }));

      let result: AgentPromptResult;
      try {
        result = await executePrompt(
          {
            rootPath,
            text: promptPrefix + trimmed,
            focus,
            turnId: turn.id,
            ...(revision !== undefined && { revision }),
            ...(retryOfTurnId && { retryOfTurnId }),
          },
          () => turn.interrupted,
        );
      } catch (error) {
        result = {
          success: false,
          error: error instanceof Error ? error.message : '访谈请求失败。',
        };
      }
      const discardPreview = () => {
        const previewId = result.reviewProposal?.preview?.id;
        if (previewId)
          void api
            .discardReviewPreview?.({ rootPath, previewId })
            .catch(() => undefined);
      };
      if (active.current !== turn) {
        discardPreview();
        return { success: false, error: '项目已切换。' };
      }
      cancelFrame();
      const settled = result.events?.some(
        (event) => event.type !== 'turn-usage',
      )
        ? Object.assign(new AgentTurnMessages(), {
            id: turn.id,
            interrupted: turn.interrupted,
          })
        : turn;
      for (const event of result.events ?? []) settled.receive(event);
      const error = result.success
        ? (turn.failure ?? settled.failure)
        : result.error;
      update(
        settled,
        settled.interrupted
          ? { type: 'incomplete', reason: 'cancelled' }
          : error !== null
            ? { type: 'incomplete', reason: 'error', error }
            : { type: 'complete', reason: 'stop' },
      );
      active.current = null;
      setRunning(false);
      if (!result.success || settled.interrupted || error !== null)
        discardPreview();
      if (settled.interrupted) return { success: false, error: '本轮已取消。' };
      if (!result.success) return result;
      if (readOnlyContextId !== undefined) {
        if (error === null) discardPreview();
        return error === null
          ? { success: true, turnId: turn.id }
          : { success: false, error };
      }
      const group = result.followUps;
      if (
        error === null &&
        group?.requestId === turn.id &&
        focus?.kind === 'canvas' &&
        focus.readOnly &&
        ((focus.storyQuestion &&
          result.storyAnswerSource?.revision === group.revision &&
          focus.storyQuestion.revision === group.revision) ||
          (focus.reviewDiscussion &&
            result.reviewProposal?.requestId === turn.id &&
            result.reviewProposal.revision === group.revision &&
            focus.reviewDiscussion.revision === group.revision))
      ) {
        setTranscript((current) => ({
          ...current,
          followUps: new Map(current.followUps).set(turn.id, group),
        }));
      }
      if (error === null && result.storyAnswerSource) {
        const source = result.storyAnswerSource;
        setTranscript((current) => ({
          ...current,
          storyAnswerSources: new Map(current.storyAnswerSources).set(
            turn.id,
            source,
          ),
        }));
      }
      return error === null
        ? { ...result, turnId: turn.id }
        : { success: false, error };
    },
    [api, executePrompt, rootPath, update, cancelFrame],
  );

  const reload = useCallback(
    async (parentId: string | null) => {
      const user =
        parentId === null
          ? transcript.messages.findLast((message) => message.role === 'user')
          : transcript.messages.find(
              (message) => message.id === parentId && message.role === 'user',
            );
      if (
        !user?.id ||
        typeof user.content !== 'string' ||
        user.metadata?.custom?.readOnlyContextId !== undefined
      )
        return;
      const focus = transcript.focusByMessageId.get(user.id);
      if (
        focus?.kind === 'canvas' &&
        (focus.reviewDiscussion || focus.reviewExecution)
      )
        return;
      if (
        focus?.kind === 'canvas' &&
        focus.storyReviewFocus &&
        user.metadata?.custom?.revision !== undefined
      )
        return {
          success: false as const,
          error: '请在输入区重试，或从修改意见重新生成草稿。',
        };
      const prefix = user.metadata?.custom?.promptPrefix;
      const composerScope = user.metadata?.custom?.composerScope;
      return submit(
        user.content,
        focus,
        typeof prefix === 'string' ? prefix : '',
        {
          retryOfTurnId: user.id.slice(0, -':user'.length),
          composerScope:
            typeof composerScope === 'string' ? composerScope : undefined,
        },
      );
    },
    [submit, transcript],
  );

  const stop = useCallback(async () => {
    const turn = active.current;
    if (turn === null || turn.interrupted) return;
    turn.interrupted = true;
    try {
      const result = await api.abort({ rootPath });
      if (!result.success) throw new Error(result.error);
    } catch (error) {
      if (active.current === turn) {
        turn.interrupted = false;
        setStopError(error instanceof Error ? error.message : '停止请求失败。');
      }
    }
  }, [api, rootPath]);

  const reset = useCallback(() => {
    if (active.current === null) {
      setTranscript(emptyTranscript);
      setStopError(null);
    }
  }, []);

  return {
    ...transcript,
    running,
    submit,
    reload,
    stop,
    stopError,
    reset,
  };
};

export type AgentConversation = ReturnType<typeof useAgentConversation>;
