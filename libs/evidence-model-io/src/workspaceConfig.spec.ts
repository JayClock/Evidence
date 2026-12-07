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
import { createEmptyDomainModel } from '@evidence-poc/evidence-schema';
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

it('preserves legacy and missing config while resolving the defaults', async () => {
  const paths = await initializeWorkspace(root, createEmptyDomainModel());
  expect(readWorkspaceConfig(root)).toEqual({ version: 1 });
  await unlink(paths.config);
  expect(openWorkspace(root)).toEqual(paths);
  expect(resolveWorkspaceConfig(readWorkspaceConfig(root))).toEqual(
    DEFAULT_WORKSPACE_CONFIG,
  );
});

it.each([
  { version: 2 },
  { version: 1, other: true },
  { version: 1, delivery: { bruno: 'false' } },
  { version: 1, delivery: { agentsMd: 'false' } },
  { version: 1, delivery: { unknownSetting: true } },
  { version: 1, delivery: [] },
  { version: 1, acceptance: { timeoutMs: 499 } },
  { version: 1, acceptance: { concurrency: 33 } },
  { version: 1, acceptance: { concurrency: 1.5 } },
  { version: 1, acceptance: { retries: 2 } },
])('rejects invalid config %j', (value) => {
  expect(() => parseWorkspaceConfig(value)).toThrow('WORKSPACE_CONFIG_INVALID');
});

it('replaces the file atomically, with no staging files left behind', async () => {
  const paths = await initializeWorkspace(root, createEmptyDomainModel());
  const original = await import('node:fs/promises').then(({ open }) =>
    open(paths.config),
  );
  const config = {
    version: 1,
    delivery: { bruno: false, agentsMd: false },
    acceptance: { concurrency: 32 },
  } as const;
  try {
    await writeWorkspaceConfig(root, config);
    expect(await original.readFile('utf8')).toBe('{"version":1}\n');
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
  await writeFile(other, '{"version":1}');
  await unlink(paths.config);
  await symlink(other, paths.config);
  expect(() => readWorkspaceConfig(root)).toThrow('WORKSPACE_UNSAFE_PATH');
  await expect(writeWorkspaceConfig(root, { version: 1 })).rejects.toThrow(
    'WORKSPACE_UNSAFE_PATH',
  );
  expect(await readFile(other, 'utf8')).toBe('{"version":1}');
});
