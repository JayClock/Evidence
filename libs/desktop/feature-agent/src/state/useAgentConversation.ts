import type { ThreadMessageLike } from '@evidence/desktop-ui-chat';
import type {
  AgentPromptInput,
  AgentPromptResult,
  AgentTurnFocus,
  EvidenceAgentApi,
  StoryAnswerSource,
  FollowUps,
} from '@evidence/desktop-contracts/agentIpc';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AgentTurnMessages } from './agentTurnMessages';
import { agentReplayBlock, findAgentPrompt } from './agentReplay';

type ExecutePrompt = (
  input: AgentPromptInput,
  isCancelled?: () => boolean,
) => Promise<AgentPromptResult>;
type Status = NonNullable<ThreadMessageLike['status']>;

interface ActiveTurn {
  id: string;
  messages: AgentTurnMessages;
  stopRequested: boolean;
}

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
  persistenceId: string,
) => {
  const workspace = useMemo(
    () => ({ api, rootPath, persistenceId }),
    [api, rootPath, persistenceId],
  );
  const currentWorkspace = useRef<typeof workspace | null>(null);
  const [transcriptWorkspace, setTranscriptWorkspace] = useState(workspace);
  const [transcript, setTranscript] = useState(emptyTranscript);
  const [running, setRunning] = useState(false);
  const [stopError, setStopError] = useState<string | null>(null);
  const active = useRef<ActiveTurn | null>(null);
  const pendingFrame = useRef<number | null>(null);

  if (transcriptWorkspace !== workspace) {
    setTranscriptWorkspace(workspace);
    setTranscript(emptyTranscript);
    setRunning(false);
    setStopError(null);
  }

  const cancelFrame = useCallback(() => {
    if (pendingFrame.current !== null) {
      cancelAnimationFrame(pendingFrame.current);
      pendingFrame.current = null;
    }
  }, []);

  const update = useCallback(
    (
      id: string,
      messages: AgentTurnMessages,
      status: Status,
      notStarted = false,
    ) => {
      const content = messages.content();
      setTranscript((current) => {
        const index = current.messages.findLastIndex(
          (message) => message.id === id,
        );
        const message = current.messages[index];
        if (!message) return current;
        const next = current.messages.slice();
        if (notStarted) {
          const user = next[index - 1];
          next[index - 1] = {
            ...user,
            metadata: {
              ...user.metadata,
              custom: { ...user.metadata?.custom, notStarted: true },
            },
          };
        }
        next[index] = {
          ...message,
          content,
          status,
        };
        return { ...current, messages: next };
      });
    },
    [],
  );

  useLayoutEffect(() => {
    currentWorkspace.current = workspace;
    const unsubscribe = workspace.api.onEvent(
      ({ rootPath, persistenceId, turnId, event }) => {
        const turn = active.current;
        if (
          currentWorkspace.current !== workspace ||
          rootPath !== workspace.rootPath ||
          persistenceId !== workspace.persistenceId ||
          !turn ||
          turnId !== turn.id
        )
          return;
        if (!turn.messages.receive(event) || pendingFrame.current !== null)
          return;
        pendingFrame.current = requestAnimationFrame(() => {
          if (active.current !== turn) return;
          pendingFrame.current = null;
          update(turn.id, turn.messages, { type: 'running' });
        });
      },
    );
    return () => {
      currentWorkspace.current = null;
      active.current = null;
      cancelFrame();
      unsubscribe();
    };
  }, [workspace, update, cancelFrame]);

  const submit = useCallback(
    async (
      text: string,
      requestedFocus?: AgentTurnFocus,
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
      if (currentWorkspace.current !== workspace)
        return { success: false, error: '项目已切换。' };
      const trimmed = text.trim();
      if (!trimmed || active.current)
        return { success: false, error: '请等待当前问询结束并输入业务内容。' };
      if (
        readOnlyContextId !== undefined &&
        (revision === undefined ||
          requestedFocus?.kind !== 'entities' ||
          requestedFocus.readOnly !== true ||
          requestedFocus.rehearsal ||
          requestedFocus.inquiry)
      )
        return { success: false, error: '只读提问需要有效的词条和模型版本。' };
      const focus = requestedFocus && structuredClone(requestedFocus);
      const turn: ActiveTurn = {
        id: crypto.randomUUID(),
        messages: new AgentTurnMessages(),
        stopRequested: false,
      };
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

      const { api, rootPath, persistenceId } = workspace;
      let result: AgentPromptResult;
      try {
        result = await executePrompt(
          {
            rootPath,
            persistenceId,
            text: promptPrefix + trimmed,
            focus,
            turnId: turn.id,
            ...(revision !== undefined && { revision }),
            ...(retryOfTurnId && { retryOfTurnId }),
          },
          () => active.current !== turn || turn.stopRequested,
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
      let messages = turn.messages;
      if (
        result.events?.some(
          (event) =>
            event.type !== 'turn-usage' && event.type !== 'agent-settled',
        )
      ) {
        messages = new AgentTurnMessages();
        for (const event of result.events) messages.receive(event);
      }
      update(
        turn.id,
        messages,
        result.cancelled
          ? { type: 'incomplete', reason: 'cancelled' }
          : result.success
            ? { type: 'complete', reason: 'stop' }
            : { type: 'incomplete', reason: 'error', error: result.error },
        result.notStarted,
      );
      active.current = null;
      setRunning(false);
      setStopError(null);
      if (
        !result.success ||
        result.cancelled ||
        readOnlyContextId !== undefined
      )
        discardPreview();
      if (result.cancelled)
        return { success: false, cancelled: true, error: '本轮已取消。' };
      if (!result.success) return result;
      if (readOnlyContextId !== undefined)
        return { success: true, turnId: turn.id };
      const group = result.followUps;
      if (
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
      if (result.storyAnswerSource) {
        const source = result.storyAnswerSource;
        setTranscript((current) => ({
          ...current,
          storyAnswerSources: new Map(current.storyAnswerSources).set(
            turn.id,
            source,
          ),
        }));
      }
      return { ...result, turnId: turn.id };
    },
    [workspace, executePrompt, update, cancelFrame],
  );

  const reload = useCallback(
    async (parentId: string | null) => {
      if (currentWorkspace.current !== workspace) return;
      const user = findAgentPrompt(transcript.messages, parentId);
      if (
        !user?.id ||
        typeof user.content !== 'string' ||
        user.attachments?.length
      )
        return;
      const focus = transcript.focusByMessageId.get(user.id);
      const block = agentReplayBlock(user, focus);
      if (block === 'story-review')
        return {
          success: false as const,
          error: '请返回故事审阅，重新核对修改意见后提交。',
        };
      if (block) return;
      const { promptPrefix, composerScope, revision } =
        user.metadata?.custom ?? {};
      return submit(
        user.content,
        focus,
        typeof promptPrefix === 'string' ? promptPrefix : '',
        {
          retryOfTurnId: user.metadata?.custom?.notStarted
            ? undefined
            : user.id.slice(0, -':user'.length),
          composerScope:
            typeof composerScope === 'string' ? composerScope : undefined,
          revision: typeof revision === 'number' ? revision : undefined,
        },
      );
    },
    [workspace, submit, transcript],
  );

  const stop = useCallback(async () => {
    const turn = active.current;
    if (currentWorkspace.current !== workspace || !turn || turn.stopRequested)
      return;
    turn.stopRequested = true;
    setStopError(null);
    const { api, rootPath, persistenceId } = workspace;
    try {
      const result = await api.abort({
        rootPath,
        persistenceId,
        turnId: turn.id,
      });
      if (!result.success) throw new Error(result.error);
    } catch (error) {
      if (active.current === turn) {
        turn.stopRequested = false;
        setStopError(error instanceof Error ? error.message : '停止请求失败。');
      }
    }
  }, [workspace]);

  const reset = useCallback(() => {
    if (currentWorkspace.current === workspace && active.current === null) {
      setTranscript(emptyTranscript);
      setStopError(null);
    }
  }, [workspace]);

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
