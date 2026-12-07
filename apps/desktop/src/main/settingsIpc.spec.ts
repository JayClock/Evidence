import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { EVIDENCE_IPC_CHANNELS as channels } from '@evidence-poc/desktop-contracts/ipc';
import type { WorkspaceSettingsSnapshot } from '@evidence-poc/desktop-contracts/settings';
import {
  initializeWorkspace,
  readWorkspaceConfig,
  writeWorkspaceConfig,
} from '@evidence-poc/evidence-model-io';
import { createEmptyDomainModel } from '@evidence-poc/evidence-schema';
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
  registerSettingsIpc({
    ownsProject: (sender, root) => sender === owner && root === workspace.root,
    preferences: createAppPreferences(path.join(directory, 'local')),
    regenerate,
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
    hypermediaFormat: 'hal',
    bruno: true,
    githubWorkflows: false,
  });
  const config = {
    ...previous.config,
    delivery: { ...previous.config.delivery, hypermediaFormat: 'hal-forms' },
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
  expect(readWorkspaceConfig(workspace.root)).toEqual({ version: 1 });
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

it('preserves the CLI agent entry opt-out when saving desktop settings', async () => {
  await writeWorkspaceConfig(workspace.root, {
    version: 1,
    delivery: { agentsMd: false },
  });
  const previous = await snapshot();
  expect(previous.config.delivery.agentsMd).toBe(false);
  await expect(
    invoke(channels.workspaceSettingsUpdate, {
      rootPath: workspace.root,
      expectedRevision: previous.revision,
      config: {
        ...previous.config,
        delivery: { ...previous.config.delivery, bruno: false },
      },
    }),
  ).resolves.toMatchObject({ success: true });
  expect(readWorkspaceConfig(workspace.root).delivery).toMatchObject({
    agentsMd: false,
    bruno: false,
  });
});

it('validates overlays and never overwrites malformed config from an external editor', async () => {
  const previous = await snapshot();
  const config = {
    ...previous.config,
    delivery: { ...previous.config.delivery, deploymentOverlay: true },
  };
  const request = {
    rootPath: workspace.root,
    config,
    expectedRevision: previous.revision,
  };
  await expect(
    invoke(channels.workspaceSettingsUpdate, request),
  ).resolves.toMatchObject({ success: false });
  await expect(
    invoke(channels.workspaceSettingsUpdate, {
      ...request,
      deploymentOverlay: { schemaVersion: '1.0', units: [] },
    }),
  ).resolves.toMatchObject({ success: false });
  const deploymentOverlay = {
    schemaVersion: '1.0',
    defaultUnit: 'orders',
    units: [{ id: 'orders' }],
  };
  await expect(
    invoke(channels.workspaceSettingsUpdate, { ...request, deploymentOverlay }),
  ).resolves.toMatchObject({
    success: true,
    data: { config, deploymentOverlay },
  });
  expect(
    JSON.parse(await readFile(workspace.deploymentOverlay, 'utf8')),
  ).toEqual(deploymentOverlay);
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
    },
    autoUpdateDisabledByEnvironment: true,
  });
  expect(readWorkspaceConfig(workspace.root)).toEqual({ version: 1 });
});
