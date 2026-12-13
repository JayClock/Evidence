import { EventEmitter } from 'node:events';
import { contextBridge, ipcRenderer } from 'electron';
import { describe, expect, it, vi } from 'vitest';
import { EVIDENCE_AI_CONFIG_IPC_CHANNELS as AI } from '@evidence/desktop-contracts/aiConfig';
import {
  EVIDENCE_AGENT_IPC_CHANNELS as AGENT,
  EVIDENCE_IPC_CHANNELS as WORKSPACE,
  type EvidenceDesktopApi,
} from '@evidence/desktop-contracts/ipc';
import { EVIDENCE_MCP_IPC_CHANNELS as MCP } from '@evidence/desktop-contracts/mcpIpc';

vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: vi.fn() },
  ipcRenderer: new EventEmitter(),
  webUtils: {},
}));

vi.mock('@evidence/desktop-contracts/agentIpc', () => {
  throw new Error('Agent validation must stay outside the preload runtime');
});

await import('../src/preload/index.js');

const exposed = vi.mocked(contextBridge.exposeInMainWorld);
const api = exposed.mock.calls[0]?.[1] as EvidenceDesktopApi;

describe('sandboxed preload bridge', () => {
  it.each([
    [AI.installProgress, api.aiConfig.onInstallProgress],
    [AI.changed, api.aiConfig.onChanged],
    [WORKSPACE.appPreferencesChanged, api.settings.onAppPreferencesChanged],
    [WORKSPACE.persistenceStatus, api.projects.onPersistenceStatus],
    [WORKSPACE.artifactStatus, api.projects.onArtifactStatus],
    [AGENT.sessionStateChanged, api.agent.onSessionStateChanged],
    [AGENT.events, api.agent.onEvent],
    [AGENT.report, api.agent.onReport],
    [AGENT.patchCommitted, api.agent.onPatchCommitted],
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
      expect(ipcRenderer.emit(channel, event, next)).toBe(false);
    },
  );
});
