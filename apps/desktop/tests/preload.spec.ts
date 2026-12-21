import { runtimeChannels } from '../src/workspaceBridge';
import { EventEmitter } from 'node:events';
import { contextBridge, ipcRenderer } from 'electron';
import { describe, expect, it, vi } from 'vitest';
import { EVIDENCE_AI_CONFIG_IPC_CHANNELS as AI } from '@evidence/desktop-contracts/aiConfig';
import {
  EVIDENCE_IPC_CHANNELS as WORKSPACE,
  type EvidenceDesktopApi,
} from '@evidence/desktop-contracts/ipc';
import { EVIDENCE_MCP_IPC_CHANNELS as MCP } from '@evidence/desktop-contracts/mcpIpc';

vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: vi.fn() },
  ipcRenderer: Object.assign(new EventEmitter(), { invoke: vi.fn() }),
  webUtils: {},
}));

vi.mock('@evidence/desktop-contracts/agentIpc', () => {
  throw new Error('Agent validation must stay outside the preload runtime');
});

await import('../src/preload/index.js');

const exposed = vi.mocked(contextBridge.exposeInMainWorld);
const api = exposed.mock.calls[0]?.[1] as EvidenceDesktopApi;

describe('sandboxed preload bridge', () => {
  it('opens the published operation using the editor handle and revision', async () => {
    const input = {
      handle: 'editor-session',
      revision: 4,
      modelDigest: `sha256:${'a'.repeat(64)}`,
      openApiDigest: 'b'.repeat(64),
      operationId: 'read-order',
      method: 'GET',
      path: '/orders/{id}',
    };
    vi.mocked(ipcRenderer.invoke).mockResolvedValueOnce({ success: true });
    await expect(api.projects.openDocumentation(input)).resolves.toEqual({
      success: true,
    });
    expect(ipcRenderer.invoke).toHaveBeenCalledExactlyOnceWith(
      WORKSPACE.openDocumentation,
      input,
    );
  });

  it('does not expose managed installation or progress to the renderer', () => {
    expect(api.aiConfig).not.toHaveProperty('installAgent');
    expect(api.aiConfig).not.toHaveProperty('uninstallAgent');
    expect(api.aiConfig).not.toHaveProperty('onInstallProgress');
  });

  it.each([
    [AI.changed, api.aiConfig.onChanged],
    [WORKSPACE.appPreferencesChanged, api.settings.onAppPreferencesChanged],
    [WORKSPACE.persistenceStatus, api.projects.onPersistenceStatus],
    [WORKSPACE.artifactStatus, api.projects.onArtifactStatus],
    [runtimeChannels.event, api.projects.onRuntimeEvent],
    [MCP.status, api.mcp.onStatus],
    [MCP.request, api.mcp.onRequest],
    [MCP.captureMode, api.mcp.onCaptureMode],
  ] as const)(
    'disposes only its own subscription to %s',
    (channel, subscribe) => {
      expect(exposed).toHaveBeenCalledExactlyOnceWith('evidenceAPI', api);
      const first = vi.fn();
      const second = vi.fn();
      const stopFirst = subscribe(first);
      const stopSecond = subscribe(second);
      const event = { sender: ipcRenderer };
      const initial = { revision: 1 };
      const next = { revision: 2 };
      ipcRenderer.emit(channel, event, initial);
      expect(first).toHaveBeenCalledExactlyOnceWith(initial);
      expect(second).toHaveBeenCalledExactlyOnceWith(initial);

      expect(stopFirst()).toBeUndefined();
      expect(stopFirst()).toBeUndefined();
      ipcRenderer.emit(channel, event, next);
      expect(first).toHaveBeenCalledExactlyOnceWith(initial);
      expect(second.mock.calls).toEqual([[initial], [next]]);

      expect(stopSecond()).toBeUndefined();
      ipcRenderer.emit(channel, event, next);
      expect(second).toHaveBeenCalledTimes(2);
    },
  );
});
