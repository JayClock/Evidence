import type { IpcMain } from 'electron';

import {
  EVIDENCE_MCP_IPC_CHANNELS,
  type McpRendererResponse,
} from '@evidence/desktop-contracts/mcpIpc';

import type { McpBridgeRuntime } from './bridgeRuntime.js';

/**
 * Wires the renderer side of the bridge.
 *
 * Only the renderer that answers `get_capture_rect` may also answer model calls,
 * so a screenshot cannot silently come from a different window than the model the
 * agent just read.
 *
 * `status` is both pushed (when a client connects) and pulled: a window that
 * opens later would otherwise show "未启动" until some other event fired.
 */
export const registerMcpIpc = ({
  runtime,
  ipcMain,
}: {
  ipcMain: Pick<IpcMain, 'on' | 'handle' | 'removeListener' | 'removeHandler'>;
  runtime: Pick<McpBridgeRuntime, 'status' | 'respond'>;
}): { dispose: () => void } => {
  const listener = (
    event: Electron.IpcMainEvent,
    response: McpRendererResponse,
  ): void => {
    runtime.respond(event.sender, response);
  };

  ipcMain.on(EVIDENCE_MCP_IPC_CHANNELS.response, listener);
  try {
    ipcMain.handle(EVIDENCE_MCP_IPC_CHANNELS.status, () => runtime.status());
  } catch (error) {
    ipcMain.removeListener(EVIDENCE_MCP_IPC_CHANNELS.response, listener);
    throw error;
  }
  return {
    dispose: () => {
      ipcMain.removeListener(EVIDENCE_MCP_IPC_CHANNELS.response, listener);
      ipcMain.removeHandler(EVIDENCE_MCP_IPC_CHANNELS.status);
    },
  };
};
