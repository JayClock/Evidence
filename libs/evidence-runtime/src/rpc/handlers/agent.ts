import type { ModelSelection } from '@evidence/model-session';
import type { Params } from '@evidence/protocol';
import { equalJsonData } from '@evidence/schema';
import { workspaceAgentSessionDirectory } from '../../agentRuntimeService.js';
import { createWorkspaceAgent, type AgentPorts } from '../../workspaceAgent.js';
import {
  operationHandler,
  type SessionHandlers,
  type WorkspaceCall,
} from '../request.js';
import type { WorkspaceSession } from '../session.js';

export function createAgentHandlers(options: {
  agent?: AgentPorts;
  automated?: boolean;
  acceptsFollowUps?: () => boolean;
}) {
  function getAgent(session: WorkspaceSession) {
    if (!options.agent) throw Error('AI_NOT_CONFIGURED');
    const { editor } = session;
    return (session.agent ??= createWorkspaceAgent(
      editor,
      {
        ...options.agent,
        ...(options.automated && {
          sessionDirectory: workspaceAgentSessionDirectory(editor.root),
        }),
      },
      (id, data) =>
        session.emit(
          editor.state().revision,
          id ? 'progress' : 'agentState',
          data,
          id || undefined,
        ),
      (ticket) =>
        session.emit(ticket.revision, 'approval', ticket, ticket.taskId),
    ));
  }

  function startTurn(
    call: WorkspaceCall,
    { taskId, focus }: Pick<Params<'agent.start'>, 'taskId' | 'focus'>,
    prompt: string,
    retryOf?: string,
  ) {
    const { session } = call;
    const { revision } = call.snapshot;
    if (session.turn) throw Error('TURN_BUSY');
    if (retryOf) {
      const original = session.originalTurn(retryOf);
      if (
        !original ||
        original.prompt !== prompt ||
        !equalJsonData(original.focus, focus)
      )
        throw Error('INVALID_AGENT_RETRY');
    }
    const controlled =
      focus &&
      (('readOnly' in focus && focus.readOnly) ||
        (focus.kind === 'canvas' &&
          (focus.reviewRequest || focus.storyReviewFocus)));
    const agent = getAgent(session);
    session.startTurn(
      taskId,
      call.signal,
      async (signal) => {
        const result = await agent.run(taskId, prompt, signal, focus, retryOf);
        if (
          result.followUps &&
          (!options.acceptsFollowUps?.() || result.revision !== revision)
        )
          delete result.followUps;
        return result;
      },
      controlled ? null : { focus, prompt },
    );
    return { data: { taskId, accepted: true } };
  }

  return {
    'agent.start': operationHandler<'agent.start'>((call, { params }) =>
      startTurn(call, params, params.prompt, params.retryOfTurnId),
    ),
    'agent.reply': operationHandler<'agent.reply'>((call, { params }) =>
      startTurn(call, params, params.message),
    ),
    'agent.reviewDiscard': (call, { params }) => {
      call.session.agent?.discardReviewPreview(params.previewId);
      return call.view({});
    },
    'agent.state': (call) => call.view(getAgent(call.session).state()),
    'agent.warm': async (call) => {
      if (call.snapshot.readOnly) throw Error('READ_ONLY');
      const agent = getAgent(call.session);
      return call.view(call.session.turn ? agent.state() : await agent.warm());
    },
    'agent.reset': async (call) => {
      if (call.snapshot.readOnly || call.session.turn) throw Error('TURN_BUSY');
      await call.session.agent?.close();
      call.session.agent = undefined;
      return call.view({});
    },
    'agent.configure': async (call, { params }) => {
      if (call.snapshot.readOnly) throw Error('READ_ONLY');
      if (call.session.turn)
        return call.view({
          success: false,
          error: '当前对话尚未结束，请结束后再切换模型或配置。',
          state: getAgent(call.session).state(),
        });
      return call.view(
        await getAgent(call.session).configure(params.configId, params.value),
      );
    },
    'agent.selection': (call, { params }) => {
      const selection = params.selection as ModelSelection;
      call.session.mcp().setCanvasSelection(selection);
      getAgent(call.session).setCanvasSelection(selection);
      return call.view({});
    },
    'sensors.run': async (call, { params }) => {
      if (call.session.turn) throw Error('TURN_BUSY');
      return call.view({
        report: (await getAgent(call.session).runSensors(params.scope)).report,
      });
    },
    'sensors.latest': (call) =>
      call.view({ report: call.session.agent?.latestReport() ?? null }),
  } satisfies Partial<SessionHandlers>;
}
