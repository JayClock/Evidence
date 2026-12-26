import type { AgentStreamEvent } from '@evidence/agent';
import { randomUUID } from 'node:crypto';
import { startEvidenceMcpHttp, EvidenceMcpError } from '@evidence/mcp';
import type {
  LiveModelInput,
  AgentTurnFocus,
  PatchTransaction,
} from '@evidence/protocol/agent';
import type { WorkspaceEditor } from './editor.js';
import {
  AgentTurnCancelledError,
  createAgentRuntime,
  type AgentRuntime,
  type AgentRuntimeOptions,
} from './agentRuntimeService.js';
import { createApprovals, type Approval } from './approvals.js';

export type AgentPorts = Pick<
  AgentRuntimeOptions,
  | 'resolveLaunchSpec'
  | 'sessionFactory'
  | 'mcpLaunch'
  | 'sessionDirectory'
  | 'version'
  | 'sensors'
  | 'writePolicy'
>;
export interface WorkspaceAgent {
  synchronize(feedback?: LiveModelInput['feedback']): void;
  runSensors: AgentRuntime['runSensors'];
  latestReport: AgentRuntime['latestReport'];
  state: AgentRuntime['getSessionState'];
  setCanvasSelection: AgentRuntime['setCanvasSelection'];
  configure: AgentRuntime['setConfigOption'];
  discardReviewPreview: AgentRuntime['discardReviewPreview'];
  canCancelTurn(id: string): boolean;
  warm(): ReturnType<AgentRuntime['warm']>;
  resolve(
    approvalId: string,
    taskId: string,
    expectedRevision: number,
    allow: boolean,
  ): void;
  run(
    taskId: string,
    prompt: string,
    signal: AbortSignal,
    focus?: AgentTurnFocus,
    retryOfTurnId?: string,
  ): Promise<WorkspaceAgentTurnResult>;
  close(): Promise<void>;
}

type WorkspaceAgentTurnResult = NonNullable<
  Awaited<ReturnType<AgentRuntime['prompt']>>
> & { revision: number; checkpointId: string | undefined };

export function createWorkspaceAgent(
  editor: WorkspaceEditor,
  ports: AgentPorts,
  notify: (taskId: string, data: unknown) => void,
  ask: (ticket: Approval) => void,
): WorkspaceAgent {
  const baseline = editor.snapshot().document;
  const approvals = createApprovals(ask);
  type Turn = {
    id: string;
    operationOwner: string;
    retryOfTurnId?: string;
    review: boolean;
    connecting: boolean;
    writeError?: unknown;
  };
  let active: Turn | undefined;
  // After a synchronous projection, ACP can deliver hundreds of cumulative
  // snapshots in one turn. Collapse them before assigning RPC sequence numbers.
  let pending:
    | Extract<AgentStreamEvent, { type: 'assistant-message' }>
    | undefined;
  let scheduled: NodeJS.Immediate | undefined;
  function flushMessage() {
    clearImmediate(scheduled);
    scheduled = undefined;
    const event = pending;
    pending = undefined;
    if (active && event) notify(active.id, { event });
  }
  let bridge: Awaited<ReturnType<typeof startEvidenceMcpHttp>> | undefined;
  const runtime = createAgentRuntime({
    ...ports,
    rootPath: editor.root,
    implementationSnapshot: editor.implementationSnapshot,
    approve: approvals.request,
    mcpEndpoint: () => bridge?.endpoint,
    transport: {
      publishSessionState: (state) => notify('', { state }),
      publishReport: (report) => {
        flushMessage();
        if (active) notify(active.id, { report });
      },
      publishEvent(event) {
        if (!active) return;
        if (event.type === 'assistant-message') {
          pending = event;
          if (event.done) flushMessage();
          else scheduled ??= setImmediate(flushMessage);
          return;
        }
        flushMessage();
        notify(active.id, { event });
      },
      publishPatch(transaction) {
        if (!active || active.id !== transaction.turnId) return;
        flushMessage();
        try {
          editor.commitTurn([transaction]);
        } catch (error) {
          active.writeError = error;
        }
      },
    },
  });
  async function connect() {
    bridge ??= await startEvidenceMcpHttp({
      recovery: true,
      ownsSessionToken: runtime.ownsToken,
      async handleRequest(request, context, signal) {
        const token = context.sessionToken;
        if (!token || !runtime.ownsToken(token))
          throw new EvidenceMcpError('NO_ACTIVE_PROJECT', 'SESSION_CLOSED');
        if (request.method === 'get_model_operation')
          return editor.mcpOperations.lookup(
            request,
            active?.operationOwner,
            active?.retryOfTurnId,
          );
        if (!active)
          throw new EvidenceMcpError('NO_ACTIVE_PROJECT', 'SESSION_CLOSED');
        if (request.method === 'commit_model_operator') {
          const turn = active;
          if (turn.writeError) throw turn.writeError;
          return editor.mcpOperations.execute(
            request,
            turn.operationOwner,
            signal,
            async (operationId) => {
              const result = await runtime.requestSessionPatch(
                request.request,
                token,
                signal,
                operationId,
              );
              if (turn.writeError) throw turn.writeError;
              if (!turn.review && result.success && result.undoable)
                await editor.flush();
              return result;
            },
            turn.retryOfTurnId,
          );
        }
        if (request.method === 'get_canvas_screenshot')
          throw new EvidenceMcpError('SCREENSHOT_FAILED', 'CANVAS_UNAVAILABLE');
        const value = await runtime.handleMcpRead(request, context);
        if (value === undefined) throw Error('METHOD_NOT_FOUND');
        return value;
      },
    });
  }
  function synchronize(feedback?: LiveModelInput['feedback']) {
    const { document, revision } = editor.snapshot();
    runtime.notifyModelChanged(
      { rootPath: editor.root, document, revision, baseDocument: baseline },
      feedback,
    );
  }
  synchronize();
  return {
    synchronize,
    runSensors: runtime.runSensors,
    latestReport: runtime.latestReport,
    state: runtime.getSessionState,
    setCanvasSelection: runtime.setCanvasSelection,
    configure: runtime.setConfigOption,
    canCancelTurn: (id: string) =>
      active?.id === id && (active.connecting || runtime.canCancelTurn(id)),
    async warm() {
      await connect();
      return runtime.warm({ force: true });
    },
    resolve: approvals.resolve,
    discardReviewPreview: runtime.discardReviewPreview,
    async run(
      taskId: string,
      prompt: string,
      signal: AbortSignal,
      focus?: AgentTurnFocus,
      retryOfTurnId?: string,
    ) {
      if (active) throw Error('TURN_BUSY');
      const { readOnly, document, revision } = editor.snapshot();
      if (readOnly) throw Error('READ_ONLY');
      const turn: Turn = {
        id: taskId,
        operationOwner: randomUUID(),
        retryOfTurnId,
        connecting: true,
        review: focus?.kind === 'canvas' && !!focus.reviewRequest,
      };
      active = turn;
      const abort = () => {
        void runtime.resetModel({ turnId: taskId }).catch(() => undefined);
      };
      const committed: PatchTransaction[] = [];
      try {
        if (signal.aborted) throw new AgentTurnCancelledError();
        await connect();
        if (signal.aborted) throw new AgentTurnCancelledError();
        turn.connecting = false;
        signal.addEventListener('abort', abort, { once: true });
        runtime.notifyModelChanged({
          rootPath: editor.root,
          document,
          revision,
          baseDocument: baseline,
        });
        const result = await runtime.prompt(
          prompt,
          focus,
          revision,
          committed,
          taskId,
          retryOfTurnId,
          (transactions) => {
            signal.throwIfAborted();
            editor.commitTurn(transactions);
          },
        );
        if (turn.writeError) throw turn.writeError;
        const saved =
          focus && 'readOnly' in focus && focus.readOnly
            ? editor.snapshot()
            : await editor.flush();
        return {
          ...result,
          revision: saved.revision,
          checkpointId: committed[0]?.turnId,
        };
      } finally {
        editor.mcpOperations.finish(turn.operationOwner, signal.aborted);
        flushMessage();
        active = undefined;
        signal.removeEventListener('abort', abort);
        approvals.close();
      }
    },
    async close() {
      approvals.close();
      await runtime.resetModel();
      runtime.dispose();
      await bridge?.close();
    },
  };
}
