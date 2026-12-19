import { startEvidenceMcpHttp, EvidenceMcpError } from '@evidence/mcp';
import type {
  AgentTurnFocus,
  PatchTransaction,
} from '@evidence/protocol/agent';
import type { WorkspaceEditor } from './editor.js';
import {
  createAgentRuntime,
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
>;
export function createWorkspaceAgent(
  editor: WorkspaceEditor,
  ports: AgentPorts,
  notify: (taskId: string, data: unknown) => void,
  ask: (ticket: Approval) => void,
) {
  const baseline = editor.snapshot().document;
  const approvals = createApprovals(ask);
  let active: string | undefined;
  let bridge: Awaited<ReturnType<typeof startEvidenceMcpHttp>> | undefined;
  const runtime = createAgentRuntime({
    ...ports,
    atomicTurn: true,
    rootPath: editor.root,
    approve: approvals.request,
    mcpEndpoint: () => bridge?.endpoint,
    transport: {
      publishSessionState: () => undefined,
      publishReport: (report) => {
        if (active) notify(active, { report });
      },
      publishEvent: (event) => {
        if (active) notify(active, { event });
      },
      publishPatch: () => undefined,
    },
  });
  return {
    resolve: approvals.resolve,
    async run(
      taskId: string,
      prompt: string,
      signal: AbortSignal,
      focus?: AgentTurnFocus,
    ) {
      if (active) throw Error('TURN_BUSY');
      const { readOnly, document, revision } = editor.snapshot();
      if (readOnly) throw Error('READ_ONLY');
      active = taskId;
      const abort = () => {
        void runtime.resetModel().catch(() => undefined);
      };
      const committed: PatchTransaction[] = [];
      try {
        signal.throwIfAborted();
        signal.addEventListener('abort', abort, { once: true });
        bridge ??= await startEvidenceMcpHttp({
          ownsSessionToken: runtime.ownsToken,
          async handleRequest(request, context) {
            if (
              !context.sessionToken ||
              !runtime.ownsToken(context.sessionToken) ||
              !active
            )
              throw new EvidenceMcpError('NO_ACTIVE_PROJECT', 'SESSION_CLOSED');
            if (request.method === 'commit_model_operator')
              return runtime.requestSessionPatch(
                request.request,
                context.sessionToken,
              );
            if (request.method === 'get_canvas_screenshot')
              throw new EvidenceMcpError(
                'SCREENSHOT_FAILED',
                'CANVAS_UNAVAILABLE',
              );
            const value = await runtime.handleMcpRead(request, context);
            if (value === undefined) throw Error('METHOD_NOT_FOUND');
            return value;
          },
        });
        signal.throwIfAborted();
        runtime.notifyModelChanged({
          rootPath: editor.root,
          document,
          revision,
          baseDocument: baseline,
        });
        await runtime.prompt(prompt, focus, revision, committed, taskId);
        signal.throwIfAborted();
        const receipt = committed.length
          ? editor.commitTurn(committed)
          : undefined;
        const saved = await editor.flush();
        return {
          revision: saved.revision,
          checkpointId: receipt?.checkpointId,
        };
      } finally {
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
