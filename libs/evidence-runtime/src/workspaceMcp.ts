import {
  EvidenceMcpError,
  startEvidenceMcpHttp,
  type EvidenceMcpAppRequest,
  type EvidenceMcpAppResult,
  type McpScreenshot,
} from '@evidence/mcp';
import type { ModelSelection } from '@evidence/model-session';
import { openEditor, type WorkspaceEditor } from './editor.js';
import { createRuntimeMcpSession } from './mcpSession.js';
import { workspaceFingerprint } from './workspaces.js';

export interface WorkspaceMcpBinding {
  handle(
    sessionId: string,
    request: EvidenceMcpAppRequest,
    signal?: AbortSignal,
  ): Promise<EvidenceMcpAppResult>;
  setCanvasSelection(selection: ModelSelection): void;
  close(): void;
}

export function bindWorkspaceMcp(
  editor: WorkspaceEditor,
  options: {
    capture?: (node?: string) => Promise<McpScreenshot>;
    canWrite?: () => boolean;
  } = {},
): WorkspaceMcpBinding {
  const initial = editor.snapshot();
  let closed = false;
  const model = createRuntimeMcpSession({
    rootPath: editor.root,
    implementationSnapshot: editor.implementationSnapshot,
    getTurn: () => null,
    publishReport: () => undefined,
    onCommit: () => undefined,
  });
  const handle = async (
    sessionId: string,
    request: EvidenceMcpAppRequest,
    signal?: AbortSignal,
  ): Promise<EvidenceMcpAppResult> => {
    if (closed || sessionId !== initial.sessionId)
      throw new EvidenceMcpError('NO_ACTIVE_PROJECT', 'SESSION_CLOSED');
    const { document, revision, readOnly } = editor.snapshot();
    if (request.method === 'get_model_operation')
      return editor.mcpOperations.lookup(
        request,
        readOnly || options.canWrite?.() === false ? undefined : sessionId,
      );
    model.replace({
      rootPath: editor.root,
      document,
      baseDocument: initial.document,
      revision,
    });
    if (request.method === 'get_canvas_screenshot') {
      if (!options.capture)
        throw new EvidenceMcpError('SCREENSHOT_FAILED', 'CANVAS_UNAVAILABLE');
      return options.capture(request.targetNodeId);
    }
    if (request.method === 'commit_model_operator') {
      if (readOnly || options.canWrite?.() === false)
        throw new EvidenceMcpError('PATCH_REJECTED', 'READ_ONLY');
      return editor.mcpOperations.execute(
        request,
        sessionId,
        signal,
        async (operationId) => {
          const settle = model.beginReview();
          let accepted = false;
          try {
            const { transaction, result } = model.stageOperator(
              request.request,
              revision,
              operationId,
            );
            if (transaction) editor.commitTurn([transaction]);
            accepted = result.success;
            settle(accepted);
            // Only an explicitly accepted write can resume a failed save. A gate
            // check or a rejected operator must leave the blocked draft alone.
            if (accepted && (transaction || editor.status().kind === 'failed'))
              await editor.flush(true);
            return result;
          } catch (error) {
            if (!accepted) settle(false);
            throw error;
          }
        },
      );
    }
    if (
      request.method === 'preflight_model_operator' &&
      (readOnly || options.canWrite?.() === false)
    ) {
      return {
        value: {
          success: false,
          revision,
          error: 'READ_ONLY',
          code: 'review.required',
          diagnostic: {
            code: 'review.required',
            requiredAction: '先取得当前工作区的写入权限。',
          },
        },
      };
    }
    if (request.method === 'run_stage_gate') {
      const saved = await editor.flush();
      if (
        (await workspaceFingerprint(editor.root)) !== saved.sourceDigest ||
        editor.state().revision !== revision
      )
        throw Error('SOURCE_CHANGED');
    }
    const data = await model.handleMcpRead(request, {});
    if (data === undefined)
      throw new EvidenceMcpError('INTERNAL_ERROR', 'METHOD_NOT_FOUND');
    return data;
  };
  return {
    handle,
    setCanvasSelection: model.setCanvasSelection,
    close() {
      closed = true;
      model.dispose();
    },
  };
}
export async function openStandaloneMcp(root: string) {
  const editor = await openEditor(root);
  try {
    const binding = bindWorkspaceMcp(editor);
    const { sessionId } = editor.state();
    return {
      handle: (request: EvidenceMcpAppRequest, signal?: AbortSignal) =>
        binding.handle(sessionId, request, signal),
      async close() {
        await editor.close();
        binding.close();
      },
    };
  } catch (error) {
    await editor.close(true);
    throw error;
  }
}
export function startWorkspaceBridge(
  editor: WorkspaceEditor,
  options?: Parameters<typeof bindWorkspaceMcp>[1],
) {
  const binding = bindWorkspaceMcp(editor);
  const { sessionId } = editor.state();
  return startEvidenceMcpHttp({
    recovery: true,
    handleRequest: (request, _context, signal) =>
      binding.handle(sessionId, request, signal),
  }).then(
    (server) => ({
      ...server,
      async close() {
        binding.close();
        await server.close();
      },
    }),
    (error) => {
      binding.close();
      throw error;
    },
  );
}
