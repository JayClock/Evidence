import { useEffect } from 'react';

import type {
  McpRendererRequest,
  McpRendererResponse,
} from '@evidence/desktop-contracts/mcpIpc';

import { resolveCaptureRect, type CaptureRect } from './mcpCapture';

/** The canvas fills its stage, so the capture needs no viewport inset. */
const VIEWPORT_INSET = 0;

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

/** Expose only canvas geometry to the native screenshot service. */
export const useMcpBridge = (): void => {
  useEffect(() => {
    const answer = async (
      request: McpRendererRequest,
    ): Promise<McpRendererResponse> => {
      const { requestId } = request;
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
