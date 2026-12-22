import {
  mkdtemp,
  readdir,
  readFile,
  rm,
  symlink,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createEmptyDomainModel } from '@evidence/schema';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { initializeWorkspace, openWorkspace } from './workspace.js';
import {
  DEFAULT_WORKSPACE_CONFIG,
  parseWorkspaceConfig,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  writeWorkspaceConfig,
} from './workspaceConfig.js';

let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'evidence-config-'));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

it('uses an empty object for new and missing config while resolving the defaults', async () => {
  const paths = await initializeWorkspace(root, createEmptyDomainModel());
  expect(readWorkspaceConfig(root)).toEqual({});
  await unlink(paths.config);
  expect(openWorkspace(root)).toEqual(paths);
  expect(resolveWorkspaceConfig(readWorkspaceConfig(root))).toEqual(
    DEFAULT_WORKSPACE_CONFIG,
  );
});

it('round trips development targets without enabling unselected products', async () => {
  await initializeWorkspace(root, createEmptyDomainModel());
  expect(resolveWorkspaceConfig({}).delivery).not.toHaveProperty('development');
  for (const development of [
    { types: ['typescript'] },
    { mock: ['http'] },
    { mock: ['msw'] },
    { types: ['typescript'], mock: ['msw', 'http'] },
    { mock: [], types: [] },
  ] satisfies NonNullable<
    typeof DEFAULT_WORKSPACE_CONFIG.delivery.development
  >[]) {
    const config = { delivery: { development } };
    await writeWorkspaceConfig(root, config);
    const saved = readWorkspaceConfig(root);
    expect(saved).toEqual(config);
    expect(resolveWorkspaceConfig(saved).delivery.development).toEqual(
      development,
    );
  }
});

it.each([
  { version: 2 },
  {
    delivery: { cache: { etag: 'none' } },
    acceptance: { verifyConditionalGet: true },
  },
  { delivery: { pagination: { maxPageSize: 15 } } },
  {
    delivery: { auth: { scheme: 'none' } },
    acceptance: { ownership: { mode: 'strict' } },
  },
  { acceptance: { singletonRaceConcurrency: 17 } },
  { acceptance: { targetHost: 'http://user@localhost' } },
  { other: true },
  { delivery: { bruno: false } },
  { delivery: { agentsMd: 'false' } },
  { delivery: { development: { types: ['typescript', 'typescript'] } } },
  { delivery: { development: { mock: ['msw', 'http', 'msw'] } } },
  { delivery: { development: { types: ['javascript'] } } },
  { delivery: { development: { mock: ['server'] } } },
  { delivery: { development: { mock: 'msw' } } },
  { delivery: { development: { mocks: ['http'] } } },
  { delivery: { unknownSetting: true } },
  { delivery: { hypermediaFormat: 'hal' } },
  { delivery: { hypermediaFormat: 'hal-forms' } },
  { delivery: [] },
  { acceptance: { timeoutMs: 499 } },
  { acceptance: { concurrency: 33 } },
  { acceptance: { concurrency: 1.5 } },
  { acceptance: { retries: 2 } },
])('rejects invalid config %j', (value) => {
  expect(() => parseWorkspaceConfig(value)).toThrow('WORKSPACE_CONFIG_INVALID');
});

it('replaces the file atomically, with no staging files left behind', async () => {
  const paths = await initializeWorkspace(root, createEmptyDomainModel());
  const original = await import('node:fs/promises').then(({ open }) =>
    open(paths.config),
  );
  const config = {
    delivery: { githubWorkflows: false, agentsMd: false },
    acceptance: { concurrency: 32 },
  } as const;
  try {
    await writeWorkspaceConfig(root, config);
    expect(await original.readFile('utf8')).toBe('{}\n');
    expect(readWorkspaceConfig(root)).toEqual(config);
    expect(await readdir(paths.evidence)).not.toContainEqual(
      expect.stringContaining('.tmp-'),
    );
    expect(openWorkspace(root)).toEqual(paths);
  } finally {
    await original.close();
  }
});

it('rejects symlinked config files for reading and writing', async () => {
  const paths = await initializeWorkspace(root, createEmptyDomainModel());
  const other = path.join(root, 'other.json');
  await writeFile(other, '{}');
  await unlink(paths.config);
  await symlink(other, paths.config);
  expect(() => readWorkspaceConfig(root)).toThrow('WORKSPACE_UNSAFE_PATH');
  await expect(writeWorkspaceConfig(root, {})).rejects.toThrow(
    'WORKSPACE_UNSAFE_PATH',
  );
  expect(await readFile(other, 'utf8')).toBe('{}');
});
