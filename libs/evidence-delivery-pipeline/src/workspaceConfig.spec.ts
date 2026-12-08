import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  DEFAULT_WORKSPACE_CONFIG,
  readWorkspaceConfig,
  workspacePaths,
  writeWorkspaceConfig,
} from '@evidence-poc/evidence-model-io';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { renderGithubWorkflows } from './githubWorkflows.js';
import { suiteManifest } from '@evidence-poc/evidence-acceptance';
import {
  resolveEffectiveWorkspaceConfig,
  type ResolveEffectiveConfigOptions,
} from './workspaceConfig.js';

let workspace: ReturnType<typeof workspacePaths>;
beforeEach(async () => {
  workspace = workspacePaths(
    await mkdtemp(path.join(tmpdir(), 'evidence-effective-')),
  );
});
afterEach(async () => {
  await rm(workspace.root, { recursive: true, force: true });
});

const diskFallbacks = {
  githubWorkflowsFallback: 'infer-from-disk',
  inferBrunoFromDisk: true,
} as const;
const resolve = (options?: ResolveEffectiveConfigOptions) =>
  resolveEffectiveWorkspaceConfig(
    workspace,
    readWorkspaceConfig(workspace.root),
    options,
  );

it('prefers explicit overrides, then persisted settings, without probing overridden paths', async () => {
  // These entries would fail the workspace path checks if inference ran.
  await mkdir(path.join(workspace.release, 'openapi.json'), {
    recursive: true,
  });
  await mkdir(path.join(workspace.acceptance, suiteManifest), {
    recursive: true,
  });
  await mkdir(path.dirname(workspace.workflows));
  await writeFile(workspace.workflows, 'not a directory');
  const delivery = {
    hypermediaFormat: 'hal',
    bruno: false,
    agentsMd: true,
    githubWorkflows: true,
  } as const;
  await writeWorkspaceConfig(workspace.root, {
    version: 1,
    delivery,
    acceptance: { concurrency: 8 },
  });
  expect(resolve(diskFallbacks)).toEqual({
    version: 1,
    delivery,
    acceptance: { ...DEFAULT_WORKSPACE_CONFIG.acceptance, concurrency: 8 },
  });
  const overrides = {
    hypermediaFormat: 'hal-forms',
    bruno: true,
    agentsMd: false,
    githubWorkflows: false,
  } as const;
  expect(resolve({ ...diskFallbacks, overrides }).delivery).toEqual(overrides);
});

it('defaults to HAL and infers HAL-FORMS from the published contract', async () => {
  expect(resolve()).toEqual(DEFAULT_WORKSPACE_CONFIG);
  await mkdir(workspace.release, { recursive: true });
  await writeFile(
    path.join(workspace.release, 'openapi.json'),
    JSON.stringify({
      openapi: '3.1.0',
      components: { schemas: { HALFormsTemplates: {} } },
    }),
  );
  expect(resolve().delivery.hypermediaFormat).toBe('hal-forms');
});

it('infers Bruno only when requested, checking that probed paths are regular files', async () => {
  expect(resolve(diskFallbacks).delivery.bruno).toBe(true);
  await mkdir(workspace.acceptance, { recursive: true });
  await writeFile(path.join(workspace.acceptance, suiteManifest), '{}');
  expect(resolve(diskFallbacks).delivery.bruno).toBe(false);
  expect(resolve().delivery.bruno).toBe(true);
  await mkdir(path.join(workspace.acceptance, 'bruno.json'));
  expect(() => resolve(diskFallbacks)).toThrow('WORKSPACE_UNSAFE_PATH');
  await rm(path.join(workspace.acceptance, 'bruno.json'), { recursive: true });
  await writeFile(path.join(workspace.acceptance, 'bruno.json'), '{}');
  expect(resolve(diskFallbacks).delivery.bruno).toBe(true);
});

it('uses the GitHub default or infers from a previously generated workflow', async () => {
  expect(resolve(diskFallbacks).delivery.githubWorkflows).toBe(false);
  expect(
    resolve({ githubWorkflowsFallback: 'default' }).delivery.githubWorkflows,
  ).toBe(true);
  await mkdir(workspace.workflows, { recursive: true });
  await writeFile(
    path.join(workspace.workflows, 'release.yml'),
    'custom workflow',
  );
  expect(resolve(diskFallbacks).delivery.githubWorkflows).toBe(false);
  const [name, content] = Object.entries(renderGithubWorkflows())[0]!;
  await writeFile(path.join(workspace.workflows, name), content + '# stale\n');
  expect(resolve(diskFallbacks).delivery.githubWorkflows).toBe(true);
});
