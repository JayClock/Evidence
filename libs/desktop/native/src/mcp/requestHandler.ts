import {
  EvidenceMcpError,
  type EvidenceMcpAppRequest,
  type EvidenceMcpAppResult,
  type McpPatchInput,
  type McpPatchResult,
  type McpScreenshot,
} from '@evidence/mcp/bridge';
import type { McpRendererMethod } from '@evidence/desktop-contracts/mcpIpc';

/** Only geometry crosses the renderer boundary. */
export type McpRendererChannel = (
  method: McpRendererMethod,
  payload: unknown,
) => Promise<unknown>;

type Rect = { x: number; y: number; width: number; height: number };
export type McpCaptureService = (
  rect: Rect,
) => Promise<{ data: string; width: number; height: number }>;

export interface McpRequestHandlerDeps {
  renderer: McpRendererChannel;
  readSession?: (
    request: EvidenceMcpAppRequest,
  ) => Promise<EvidenceMcpAppResult | undefined> | undefined;
  commitOperator: (
    request: McpPatchInput,
    operationId?: string,
    trackOperation?: true,
  ) => Promise<McpPatchResult>;
  capture: McpCaptureService;
  onCall?: (method: EvidenceMcpAppRequest['method']) => void;
}

export const createMcpRequestHandler =
  ({
    renderer,
    readSession,
    commitOperator,
    capture,
    onCall,
  }: McpRequestHandlerDeps) =>
  async (request: EvidenceMcpAppRequest): Promise<EvidenceMcpAppResult> => {
    onCall?.(request.method);
    switch (request.method) {
      case 'commit_model_operator':
        return request.trackOperation || request.operationId
          ? commitOperator(
              request.request,
              request.operationId,
              request.trackOperation,
            )
          : commitOperator(request.request);
      case 'get_canvas_screenshot':
        return captureCanvas(renderer, capture, request.targetNodeId);
      case 'get_app_state':
        return (
          (await readSession?.(request)) ?? {
            isRunning: true,
            activeProject: null,
            selection: null,
            sensorsSummary: null,
            mcp: { connections: 0, calls: 0 },
          }
        );
      default: {
        const result = await readSession?.(request);
        if (result === undefined)
          throw new EvidenceMcpError(
            'NO_ACTIVE_PROJECT',
            '桌面端还没有打开任何 .evidence/model 项目。',
          );
        return result;
      }
    }
  };

async function captureCanvas(
  renderer: McpRendererChannel,
  capture: McpCaptureService,
  targetNodeId?: string,
): Promise<McpScreenshot> {
  const rect = (await renderer('get_capture_rect', {
    targetNodeId,
  })) as Rect | null;
  if (!rect)
    throw new EvidenceMcpError(
      'SCREENSHOT_FAILED',
      '画布暂无可截取的区域；请先在桌面端打开一个模型窗口。',
    );
  return {
    nodeId: targetNodeId ?? null,
    mimeType: 'image/png',
    ...(await capture(rect)),
  };
}
