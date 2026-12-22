import { createWorkspaceSettingsService } from '@evidence/runtime';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { EVIDENCE_IPC_CHANNELS as channels } from '@evidence/desktop-contracts/ipc';
import type { WorkspaceSettingsSnapshot } from '@evidence/desktop-contracts/settings';
import {
  initializeWorkspace,
  readWorkspaceConfig,
  writeWorkspaceConfig,
} from '@evidence/model-io';
import { createEmptyDomainModel } from '@evidence/schema';
import { createAppPreferences } from './appPreferences';
import { registerSettingsIpc } from './settingsIpc';

const handlers = vi.hoisted(
  () => new Map<string, (...args: unknown[]) => unknown>(),
);
vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, callback: (...args: unknown[]) => unknown) =>
      handlers.set(channel, callback),
  },
}));
vi.mock('update-electron-app', () => ({ updateElectronApp: vi.fn() }));

let directory: string;
let workspace: Awaited<ReturnType<typeof initializeWorkspace>>;
const owner = {};
const regenerate = vi.fn();
const publishPreferences = vi.fn();
const invoke = (channel: string, input?: unknown, sender = owner) =>
  handlers.get(channel)!({ sender }, input);
const snapshot = async () => {
  const result = await invoke(channels.workspaceSettingsGet, workspace.root);
  expect(result).toMatchObject({ success: true });
  return (result as { data: WorkspaceSettingsSnapshot }).data;
};

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'evidence-settings-'));
  workspace = await initializeWorkspace(directory, createEmptyDomainModel());
  regenerate.mockClear();
  publishPreferences.mockClear();
  const service = createWorkspaceSettingsService();
  registerSettingsIpc({
    ownsProject: (sender, root) => sender === owner && root === workspace.root,
    preferences: createAppPreferences(path.join(directory, 'local'), directory),
    async settings(sender, root, input) {
      if (!input) return service.readWorkspaceSettings(root, () => true);
      const value = await service.updateWorkspaceSettings(input, () => true);
      regenerate(sender, root);
      return value.snapshot;
    },
    publishPreferences,
  });
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(directory, { recursive: true, force: true });
});

it('guards workspace reads and writes and regenerates artifacts after saving resolved settings', async () => {
  const previous = await snapshot();
  expect(previous.config.delivery).toMatchObject({
    githubWorkflows: true,
  });
  const config = {
    ...previous.config,
    delivery: { ...previous.config.delivery, githubWorkflows: false },
  };
  const request = {
    rootPath: workspace.root,
    config,
    expectedRevision: previous.revision,
  };
  await expect(
    invoke(channels.workspaceSettingsGet, workspace.root, {}),
  ).resolves.toMatchObject({ success: false });
  await expect(
    invoke(channels.workspaceSettingsUpdate, request, {}),
  ).resolves.toMatchObject({ success: false });
  expect(readWorkspaceConfig(workspace.root)).toEqual({});
  const responses = await Promise.all([
    invoke(channels.workspaceSettingsUpdate, request),
    invoke(channels.workspaceSettingsUpdate, request),
  ]);
  expect(responses).toEqual([
    expect.objectContaining({
      success: true,
      data: expect.objectContaining({ config }),
    }),
    expect.objectContaining({
      success: false,
      error: expect.stringContaining('已变更'),
    }),
  ]);
  expect(readWorkspaceConfig(workspace.root)).toEqual(config);
  expect(regenerate).toHaveBeenCalledExactlyOnceWith(owner, workspace.root);
});

it('preserves CLI opt-outs and development products when saving other desktop settings', async () => {
  const development = {
    types: ['typescript'],
    mock: ['http', 'msw'],
  } satisfies WorkspaceSettingsSnapshot['config']['delivery']['development'];
  await writeWorkspaceConfig(workspace.root, {
    delivery: { agentsMd: false, development },
  });
  const previous = await snapshot();
  expect(previous.config.delivery.agentsMd).toBe(false);
  expect(previous.config.delivery.development).toEqual(development);
  await expect(
    invoke(channels.workspaceSettingsUpdate, {
      rootPath: workspace.root,
      expectedRevision: previous.revision,
      config: {
        ...previous.config,
        delivery: { ...previous.config.delivery, githubWorkflows: false },
      },
    }),
  ).resolves.toMatchObject({ success: true });
  expect(readWorkspaceConfig(workspace.root).delivery).toMatchObject({
    agentsMd: false,
    githubWorkflows: false,
    development,
  });
});

it('never overwrites malformed config from an external editor', async () => {
  const previous = await snapshot();
  const request = {
    rootPath: workspace.root,
    config: previous.config,
    expectedRevision: previous.revision,
  };
  await writeFile(workspace.config, '{');
  await expect(
    invoke(channels.workspaceSettingsUpdate, request),
  ).resolves.toMatchObject({
    success: false,
    error: expect.stringContaining('WORKSPACE_CONFIG_INVALID'),
  });
  expect(await readFile(workspace.config, 'utf8')).toBe('{');
});

it('publishes machine preferences with an environment override, independently of the workspace', async () => {
  vi.stubEnv('EVIDENCE_DISABLE_AUTO_UPDATE', '');
  await expect(
    invoke(channels.appPreferencesGet, 'engineering', {}),
  ).resolves.toMatchObject({
    success: true,
    data: {
      preferences: { canvasLens: 'engineering', autoUpdate: true },
      autoUpdateDisabledByEnvironment: true,
    },
  });
  await expect(
    invoke(channels.appPreferencesUpdate, { autoUpdate: false }),
  ).resolves.toMatchObject({ success: true });
  expect(publishPreferences).toHaveBeenCalledExactlyOnceWith({
    preferences: {
      canvasLens: 'engineering',
      autoUpdate: false,
      theme: 'light',
      defaultProjectsDir: path.join(directory, 'EvidenceProjects'),
      reopenLastProject: false,
      closeDashboardOnOpen: true,
    },
    homeDirectory: homedir(),
    autoUpdateDisabledByEnvironment: true,
  });
  expect(readWorkspaceConfig(workspace.root)).toEqual({});
});
