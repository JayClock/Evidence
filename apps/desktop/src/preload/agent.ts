import type {
  StoryQuestion,
  EvidenceAgentApi,
  AgentPromptResult,
  AgentStreamEvent,
  AgentEventPayload,
  SensorReportPayload,
  AgentSessionState,
  ReviewDiscussion,
} from '@evidence/desktop-contracts/agentIpc';
import type { RuntimeEvent } from '../main/cliHost';
import type { workspaceBridge } from '../workspaceBridge';
function listeners<T>() {
  const callbacks = new Set<(v: T) => void>();
  return {
    subscribe(fn: (v: T) => void) {
      callbacks.add(fn);
      return () => {
        callbacks.delete(fn);
      };
    },
    emit(v: T) {
      for (const cb of callbacks) cb(v);
    },
  };
}
export function agentClient(bridge: ReturnType<typeof workspaceBridge>) {
  let current:
    | { rootPath: string; handle: string; revision: number }
    | undefined;
  let turn:
    | {
        id: string;
        usage?: AgentStreamEvent;
        revision?: number;
        discussion?: ReviewDiscussion;
        storyQuestion?: StoryQuestion;
        original?: string;
        resolve: (value: AgentPromptResult) => void;
      }
    | undefined;
  const states = listeners<AgentSessionState>(),
    events = listeners<AgentEventPayload>(),
    reports = listeners<SensorReportPayload>();
  function owner(root: string) {
    if (!current || root !== current.rootPath)
      throw Error('INVALID_WORKSPACE_HANDLE');
    return current;
  }
  const activeId = () => turn?.id;
  function settle(value: AgentPromptResult) {
    turn?.resolve(turn.usage ? { ...value, events: [turn.usage] } : value);
    turn = undefined;
  }
  bridge.subscribe((raw) => {
    const message = raw as RuntimeEvent | { type: 'disconnected' };
    if (message.type === 'disconnected') {
      current = undefined;
      settle({ success: false, error: 'CLI 连接已断开，操作结果未知。' });
      return;
    }
    if (!current || message.sessionId !== current.handle) return;
    const { rootPath } = current;
    if (message.type === 'applied')
      current.revision = Math.max(current.revision, message.revision);
    const data = message.data;
    if (message.type === 'agentState')
      states.emit(data.state as unknown as AgentSessionState);
    if (!turn || message.taskId !== turn.id) return;
    if (message.type === 'progress') {
      if ((data.event as { type?: string })?.type === 'turn-usage')
        turn.usage = data.event as unknown as AgentStreamEvent;
      if (data.event)
        events.emit({
          rootPath,
          turnId: turn.id,
          event: data.event as unknown as AgentStreamEvent,
        });
      if (data.report)
        reports.emit({
          rootPath,
          persistenceId: message.sessionId,
          report: data.report as unknown as SensorReportPayload['report'],
        });
    }
    if (message.type === 'completed') {
      // The host validates the wire event. The renderer checks the active
      // discussion target and step before offering a preview for approval.
      const candidate =
        data.reviewProposal as AgentPromptResult['reviewProposal'];
      const proposal =
        candidate &&
        turn.discussion &&
        candidate.original === turn.original &&
        candidate.flowId === turn.discussion.flowId &&
        candidate.sequence === turn.discussion.sequence &&
        candidate.requestId === turn.id &&
        candidate.rootPath === rootPath &&
        candidate.revision === message.revision &&
        candidate.revision === turn.revision &&
        current.revision <= candidate.revision
          ? candidate
          : undefined;
      const { proofOutcome, checkpointId } = data;
      const source =
        data.storyAnswerSource as AgentPromptResult['storyAnswerSource'];
      const question = turn.storyQuestion;
      const storyAnswerSource =
        source?.origin &&
        question &&
        source.revision === message.revision &&
        current.revision <= source.revision &&
        source.revision === question.revision &&
        source.flowId === question.flowId &&
        source.origin.storyId === question.origin.storyId &&
        source.origin.stepId === question.origin.stepId &&
        source.origin.sequence === question.origin.sequence &&
        source.origin.fieldName === question.origin.fieldName
          ? source
          : undefined;
      const group = data.followUps as AgentPromptResult['followUps'];
      const followUps =
        group &&
        group.requestId === turn.id &&
        group.revision === message.revision &&
        (storyAnswerSource ||
          (proposal &&
            !proposal.preview &&
            (proposal.suggestion.kind === 'explain' ||
              proposal.suggestion.kind === 'clarify')))
          ? group
          : undefined;
      settle({
        success: true,
        ...(followUps && { followUps }),
        ...(storyAnswerSource && { storyAnswerSource }),
        ...(proposal && { reviewProposal: proposal }),
        ...((proofOutcome === 'unchanged' ||
          proofOutcome === 'incomplete' ||
          proofOutcome === 'ready') && { proofOutcome }),
        ...(typeof checkpointId === 'string' && { checkpointId }),
      });
    }
    if (message.type === 'failed' || message.type === 'cancelled')
      settle({
        success: false,
        error:
          message.type === 'cancelled'
            ? '访谈已取消。'
            : '助手执行失败，请检查配置和工作区状态。',
      });
  });
  async function query<T>(
    root: string,
    method: Parameters<typeof bridge.request>[1],
    params: Record<string, unknown> = {},
    expectedRevision?: number,
  ) {
    const binding = owner(root);
    if (expectedRevision !== undefined && binding.revision !== expectedRevision)
      throw Error('REVISION_CONFLICT');
    const result = (await bridge.request(binding.handle, method, params)) as {
      revision: number;
      data: T;
    };
    if (
      current !== binding ||
      result.revision < binding.revision ||
      (expectedRevision !== undefined &&
        (binding.revision !== expectedRevision ||
          result.revision !== expectedRevision))
    )
      throw Error('STALE_RESPONSE');
    return result.data;
  }
  const api: EvidenceAgentApi = {
    getSessionState: ({ rootPath }) => query(rootPath, 'agent.state'),
    warmSession: ({ rootPath }) => query(rootPath, 'agent.warm'),
    setConfigOption: ({ rootPath, configId, value }) =>
      query(rootPath, 'agent.configure', { configId, value }),
    onSessionStateChanged: states.subscribe,
    onEvent: events.subscribe,
    onReport: reports.subscribe,
    async prompt({ rootPath, revision, focus, text, turnId, retryOfTurnId }) {
      const { handle } = owner(rootPath);
      if (turn) throw Error('TURN_BUSY');
      const taskId = turnId ?? crypto.randomUUID();
      const done = new Promise<AgentPromptResult>((resolve) => {
        const discussion =
          focus?.kind === 'canvas' ? focus.reviewDiscussion : undefined;
        turn = {
          id: taskId,
          revision,
          discussion,
          storyQuestion:
            focus?.kind === 'canvas' ? focus.storyQuestion : undefined,
          original: discussion ? text.trim() : undefined,
          resolve,
        };
      });
      try {
        await bridge.request(handle, 'agent.start', {
          taskId,
          operationId: crypto.randomUUID(),
          expectedRevision: revision,
          prompt: text,
          focus,
          retryOfTurnId,
        });
      } catch (error) {
        if (activeId() === taskId)
          settle({ success: false, error: String(error) });
      }
      return done;
    },
    async abort({ rootPath }) {
      if (turn)
        await bridge.request(owner(rootPath).handle, 'agent.cancel', {
          taskId: turn.id,
        });
      return { success: true };
    },
    async discardReviewPreview({ rootPath, previewId }) {
      await bridge.request(owner(rootPath).handle, 'agent.reviewDiscard', {
        previewId,
      });
    },
    async triggerSensors({ rootPath, persistenceId, revision, scopeRefs }) {
      if (owner(rootPath).handle !== persistenceId)
        throw Error('INVALID_WORKSPACE_HANDLE');
      return (
        await query<{ report: SensorReportPayload['report'] }>(
          rootPath,
          'sensors.run',
          { revision, scope: scopeRefs },
          revision,
        )
      ).report;
    },
    async latestReport({ rootPath, persistenceId }) {
      if (owner(rootPath).handle !== persistenceId)
        throw Error('INVALID_WORKSPACE_HANDLE');
      return (
        await query<{ report: SensorReportPayload['report'] | null }>(
          rootPath,
          'sensors.latest',
        )
      ).report;
    },
    async publishCanvasContext({ rootPath, selection }) {
      await query(rootPath, 'agent.selection', { selection });
    },
  };
  return {
    api,
    owner,
    query,
    bind(rootPath: string, handle: string, revision: number) {
      if (current?.handle !== handle)
        settle({ success: false, error: '工作区已关闭。' });
      current = { rootPath, handle, revision };
      void api.warmSession({ rootPath }).catch(() => undefined);
    },
  };
}
