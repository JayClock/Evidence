import { useEffect, useRef } from 'react';

import type { ModelSession } from '@evidence-poc/evidence-model-session';
import type { McpWriteSettlement } from '@evidence-poc/desktop-contracts/agentIpc';
import type {
  McpRendererRequest,
  McpRendererResponse,
} from '@evidence-poc/desktop-contracts/mcpIpc';

import { resolveCaptureRect, type CaptureRect } from './mcpCapture';

/** The canvas fills its stage, so the capture needs no viewport inset. */
const VIEWPORT_INSET = 0;

export interface McpBridgeContext {
  session: ModelSession;
  getRevision: () => number;
  commitMcpPatch: (ticket: string) => Promise<McpWriteSettlement>;
}

const rectOf = (element: Element | null): CaptureRect | null => {
  if (element === null) {
    return null;
  }

  const rect = element.getBoundingClientRect();

  return {
    x: rect.left,
    y: rect.top,
    width: rect.width,
    height: rect.height,
  };
};

const captureRect = ({
  targetNodeId,
}: {
  targetNodeId?: string;
}): CaptureRect | null => {
  const viewport = rectOf(
    document.querySelector('[data-region="canvas-viewport"]'),
  );

  if (viewport === null) {
    return null;
  }

  const target =
    targetNodeId === undefined
      ? null
      : rectOf(
          document.querySelector(
            `[data-node-id="${targetNodeId.replaceAll('"', '')}"]`,
          ),
        );

  return resolveCaptureRect({
    target,
    stage: rectOf(document.querySelector('[data-region="canvas-stage"]')),
    viewport,
    viewportInset: VIEWPORT_INSET,
  });
};

/** Measures the screenshot viewport and authorizes writes staged in the main process. */
export const useMcpBridge = (context: McpBridgeContext): void => {
  const latest = useRef(context);
  latest.current = context;

  useEffect(() => {
    const answer = async (
      request: McpRendererRequest,
    ): Promise<McpRendererResponse> => {
      const context = latest.current;
      const { requestId } = request;
      if (request.method === 'commit_model_patch') {
        if (typeof request.payload !== 'string')
          throw new Error('MCP 写入凭据无效。');
        const { transaction: _transaction, ...result } =
          await context.commitMcpPatch(request.payload);
        const revision = context.getRevision();
        const undoable =
          context.session.getPendingReview() !== null ||
          context.session.canUndo();
        const diagnostics = result.success
          ? context.session.validate().issues.map((issue) => ({
              severity: 'block',
              code: issue.code,
              message: `${issue.path}: ${issue.message}`,
            }))
          : [
              {
                severity: 'block',
                code: result.code ?? 'PATCH_REJECTED',
                message: result.error,
              },
            ];
        return {
          requestId,
          success: true,
          result: { ...result, revision, undoable, diagnostics },
        };
      }
      if (request.method !== 'get_capture_rect')
        throw new Error('未知的 MCP 方法。');
      return {
        requestId,
        success: true,
        result: captureRect(
          (request.payload ?? {}) as { targetNodeId?: string },
        ),
      };
    };

    return window.evidenceAPI.mcp.onRequest((request) => {
      void answer(request).then(
        (response) => window.evidenceAPI.mcp.respond(response),
        (error: unknown) =>
          window.evidenceAPI.mcp.respond({
            requestId: request.requestId,
            success: false,
            error: {
              code: 'INTERNAL_ERROR',
              message:
                error instanceof Error ? error.message : 'MCP 请求失败。',
            },
          }),
      );
    });
  }, []);

  useEffect(
    () =>
      window.evidenceAPI.mcp.onCaptureMode((active) => {
        document.body.dataset.evidenceCapture = active ? 'true' : 'false';
      }),
    [],
  );
};
