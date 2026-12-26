import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createEmptyDomainModel } from '@evidence/schema';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
  findWorkspace,
  initializeWorkspace,
  openWorkspace,
} from './workspace.js';
import {
  checkWorkspacePath,
  readWorkspaceFile,
  resolveWorkspaceDirectory,
  verifyContainedPath,
  workspacePaths,
} from './workspaceFiles.js';

let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'evidence-workspace-'));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

it('canonicalizes a directory alias and requires a directory root', async () => {
  const actual = path.join(root, 'actual');
  const alias = path.join(root, 'alias');
  const file = path.join(root, 'file');
  await mkdir(actual);
  await symlink(actual, alias, 'junction');
  await writeFile(file, '{}');
  expect(resolveWorkspaceDirectory(alias)).toBe(
    resolveWorkspaceDirectory(actual),
  );
  expect(() => resolveWorkspaceDirectory(file)).toThrow(
    'WORKSPACE_NOT_DIRECTORY',
  );
});

it.each([0, 1, 2, 3])(
  'treats optional artifacts as absent after creating %i ancestor directories',
  async (count) => {
    const workspace = workspacePaths(path.join(root, 'preview-only'));
    for (const directory of [
      workspace.root,
      workspace.evidence,
      workspace.delivery,
    ].slice(0, count))
      await mkdir(directory);
    for (const file of [workspace.config])
      expect(readWorkspaceFile(workspace.root, file)).toBeUndefined();
  },
);

it('initializes a non-empty directory without touching its contents and discovers it from a child', async () => {
  const child = path.join(root, 'code');
  await mkdir(child);
  const sentinel = path.join(child, 'keep');
  await writeFile(sentinel, 'code');
  const paths = await initializeWorkspace(root, createEmptyDomainModel());
  expect(findWorkspace(child)).toEqual(openWorkspace(root));
  expect(await readFile(paths.config, 'utf8')).toBe('{}\n');
  expect(
    await readFile(path.join(paths.evidence, '.gitignore'), 'utf8'),
  ).toContain('/cache/');
  expect(await readFile(sentinel, 'utf8')).toBe('code');
});

it('does not fall back to a parent workspace or overwrite an incomplete child workspace', async () => {
  await initializeWorkspace(root, createEmptyDomainModel());
  const child = path.join(root, 'child');
  const evidence = workspacePaths(child).evidence;
  await mkdir(evidence, { recursive: true });
  const sentinel = path.join(evidence, 'notes.txt');
  await writeFile(sentinel, 'owner content');
  expect(() => findWorkspace(child)).toThrow('WORKSPACE_NOT_INITIALIZED');
  await expect(
    initializeWorkspace(child, createEmptyDomainModel()),
  ).rejects.toThrow('WORKSPACE_ALREADY_EXISTS');
  expect(await readFile(sentinel, 'utf8')).toBe('owner content');
});

it('rejects out-of-workspace and symbolic-link destinations', async () => {
  const paths = await initializeWorkspace(root, createEmptyDomainModel());
  const outside = path.join(root, 'src');
  await mkdir(outside);
  await symlink(outside, paths.delivery, 'junction');
  expect(() => checkWorkspacePath(paths.root, outside, 'directory')).toThrow(
    'WORKSPACE_UNSAFE_PATH',
  );
  expect(() =>
    verifyContainedPath(paths.evidence, outside, 'directory'),
  ).toThrow('is outside');
  expect(() =>
    checkWorkspacePath(paths.root, paths.release, 'directory'),
  ).toThrow('not a symlink');
  expect(workspacePaths(root).model).toBe(path.join(root, '.evidence/model'));
});

it('rejects reads through a redirected release directory or file', async () => {
  const paths = await initializeWorkspace(root, createEmptyDomainModel());
  const contract = path.join(paths.release, 'openapi.json');
  await mkdir(paths.delivery);
  await symlink(paths.model, paths.release, 'junction');
  expect(() => checkWorkspacePath(paths.root, contract, 'file')).toThrow(
    'not a symlink',
  );
  expect(() => readWorkspaceFile(paths.root, contract)).toThrow(
    'not a symlink',
  );
  await rm(paths.release);
  await mkdir(paths.release);
  await symlink(paths.manifest, contract, 'file');
  expect(() => verifyContainedPath(paths.root, contract, 'file')).toThrow(
    'not a symlink',
  );
});
