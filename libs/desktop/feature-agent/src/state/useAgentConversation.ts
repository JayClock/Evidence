import type { ThreadMessageLike } from '@evidence-poc/desktop-ui-chat';
import type {
  AgentPermissionOutcome,
  AgentPermissionRequest,
  AgentPromptInput,
  AgentPromptResult,
  AgentTurnFocus,
  EvidenceAgentApi,
} from '@evidence-poc/desktop-contracts/agentIpc';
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
}

const emptyTranscript: Transcript = {
  messages: [],
  focusByMessageId: new Map(),
};

/** One in-flight IPC turn per editor, with its original canvas focus. */
export const useAgentConversation = (
  api: Pick<
    EvidenceAgentApi,
    'onEvent' | 'abort' | 'onPermissionRequest' | 'resolvePermission'
  >,
  rootPath: string,
  executePrompt: ExecutePrompt,
) => {
  const [transcript, setTranscript] = useState(emptyTranscript);
  const [permissions, setPermissions] = useState<
    readonly AgentPermissionRequest[]
  >([]);
  const [running, setRunning] = useState(false);
  const [stopError, setStopError] = useState<string | null>(null);
  const active = useRef<(AgentTurnMessages & { id: string }) | null>(null);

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
    setPermissions([]);
    const unsubscribePermission = api.onPermissionRequest((request) => {
      if (
        request.rootPath === rootPath &&
        active.current &&
        !active.current.interrupted
      ) {
        setPermissions((current) => [...current, request]);
      }
    });
    const unsubscribe = api.onEvent(({ rootPath: root, turnId, event }) => {
      const turn = active.current;
      if (root !== rootPath || !turn || (turnId && turnId !== turn.id)) return;
      turn.receive(event);
      update(turn, { type: 'running' });
    });
    return () => {
      active.current = null;
      unsubscribe();
      unsubscribePermission();
    };
  }, [api, rootPath, update]);

  const submit = useCallback(
    async (
      text: string,
      focus?: AgentTurnFocus,
      promptPrefix = '',
    ): Promise<AgentPromptResult> => {
      const trimmed = text.trim();
      if (!trimmed || active.current)
        return { success: false, error: '请等待当前问询结束并输入业务内容。' };
      const turn = Object.assign(new AgentTurnMessages(), {
        id: crypto.randomUUID(),
      });
      active.current = turn;
      setRunning(true);
      setStopError(null);
      const userId = `${turn.id}:user`;
      setTranscript((current) => ({
        messages: [
          ...current.messages,
          { id: userId, role: 'user', content: trimmed },
          {
            id: turn.id,
            role: 'assistant',
            content: [],
            status: { type: 'running' },
          },
        ],
        focusByMessageId: focus
          ? new Map(current.focusByMessageId).set(userId, focus)
          : current.focusByMessageId,
      }));

      let result: AgentPromptResult;
      try {
        // The live-model bridge supplies editorId/revision and replays any
        // missed transactions before releasing the document write lock.
        result = await executePrompt(
          { rootPath, text: promptPrefix + trimmed, focus, turnId: turn.id },
          () => turn.interrupted,
        );
      } catch (error) {
        result = {
          success: false,
          error: error instanceof Error ? error.message : '访谈请求失败。',
        };
      }
      if (active.current !== turn)
        return { success: false, error: '项目已切换。' };
      const settled = result.events
        ? Object.assign(new AgentTurnMessages(), {
            id: turn.id,
            interrupted: turn.interrupted,
          })
        : turn;
      for (const event of result.events ?? []) settled.receive(event);
      const error = result.success ? settled.failure : result.error;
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
      setPermissions([]);
      if (!result.success) return result;
      if (settled.interrupted) return { success: false, error: '本轮已取消。' };
      return error === null ? result : { success: false, error };
    },
    [executePrompt, rootPath, update],
  );

  const stop = useCallback(async () => {
    const turn = active.current;
    if (turn === null || turn.interrupted) return;
    turn.interrupted = true;
    setPermissions([]);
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

  const resolvePermission = useCallback(
    async (requestId: string, outcome: AgentPermissionOutcome) => {
      const turn = active.current;
      const result = await api.resolvePermission({
        rootPath,
        requestId,
        outcome,
      });
      setPermissions((current) =>
        current.filter((entry) => entry.requestId !== requestId),
      );
      if (!result.success && active.current === turn)
        setStopError(result.error);
    },
    [api, rootPath],
  );

  return {
    ...transcript,
    running,
    submit,
    stop,
    stopError,
    reset,
    permissions,
    resolvePermission,
  };
};

export type AgentConversation = ReturnType<typeof useAgentConversation>;
