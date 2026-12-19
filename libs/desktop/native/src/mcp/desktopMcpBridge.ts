import type { WebContents } from 'electron';
import type {
  EvidenceMcpAppRequest,
  EvidenceMcpAppResult,
} from '@evidence/mcp/bridge';
import {
  startMcpBridgeRuntime,
  type McpBridgeRuntimeOptions,
} from './bridgeRuntime.js';
import { createMcpRequestHandler } from './requestHandler.js';
import { registerMcpIpc } from './ipcHandlers.js';
import {
  mcpClientConfigs,
  restoreEvidenceMcpRegistration,
  synchronizeEvidenceMcpRegistration,
  type RegistrationPreview,
  type SynchronizeResult,
} from './clientRegistration.js';

type Authorize = (preview: RegistrationPreview) => Promise<boolean>;
export interface DesktopMcpBridgeOptions
  extends Pick<
    McpBridgeRuntimeOptions,
    | 'getActiveContents'
    | 'getSessionContents'
    | 'commitOperator'
    | 'publishStatus'
  > {
  ipcMain: Parameters<typeof registerMcpIpc>[0]['ipcMain'];
  readSession: (
    contents: WebContents,
    request: EvidenceMcpAppRequest,
  ) => Promise<EvidenceMcpAppResult | undefined>;
  authorize: Authorize;
  authorizeInitialRegistration?: Authorize;
  platform: NodeJS.Platform;
  executablePath: string;
  cliEntry: string;
  legacyEntry: string;
  backupDirectory: string;
}
export type RestoreResult = readonly {
  client: string;
  status: 'restored' | 'skipped' | 'failed';
}[];
export interface DesktopMcpBridge {
  register(): Promise<SynchronizeResult>;
  restore(): Promise<RestoreResult>;
  dispose(): Promise<void>;
}
export async function startDesktopMcpBridge(
  options: DesktopMcpBridgeOptions,
): Promise<DesktopMcpBridge> {
  const {
    ipcMain,
    readSession,
    authorize,
    authorizeInitialRegistration,
    platform,
    executablePath,
    cliEntry,
    legacyEntry,
    backupDirectory,
    ...ports
  } = options;
  const configs = mcpClientConfigs({ platform });
  const runtime = await startMcpBridgeRuntime({
    ...ports,
    createHandler: ({ contents, ...deps }) =>
      createMcpRequestHandler({
        ...deps,
        readSession: contents
          ? (request) => readSession(contents, request)
          : undefined,
      }),
  });
  let closing: Promise<void> | undefined;
  async function register(confirm: Authorize) {
    if (closing) throw Error('MCP bridge 已关闭。');
    const result = await synchronizeEvidenceMcpRegistration({
      endpoint: runtime.endpoint,
      token: runtime.token,
      configs,
      backupDirectory,
      executablePath,
      cliEntry,
      legacyEntry,
      authorize: confirm,
    });
    runtime.setRegisteredClients(result.updated);
    return result;
  }
  async function restore(): Promise<RestoreResult> {
    if (closing) throw Error('MCP bridge 已关闭。');
    const results: RestoreResult[number][] = [];
    const registered = new Set(runtime.status().registeredClients);
    for (const config of configs) {
      const { client } = config;
      try {
        const restored = await restoreEvidenceMcpRegistration(config, {
          backupDirectory,
          authorize,
        });
        if (restored) registered.delete(client);
        results.push({ client, status: restored ? 'restored' : 'skipped' });
      } catch {
        results.push({ client, status: 'failed' });
      }
    }
    runtime.setRegisteredClients([...registered]);
    return results;
  }
  try {
    if (authorizeInitialRegistration)
      await register(authorizeInitialRegistration);
    const ipc = registerMcpIpc({ runtime, ipcMain });
    async function close() {
      try {
        ipc.dispose();
      } finally {
        await runtime.dispose();
      }
    }
    return {
      register: () => register(authorize),
      restore,
      dispose: () => (closing ??= close()),
    };
  } catch (error) {
    await runtime.dispose();
    throw error;
  }
}
