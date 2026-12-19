import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { initializeWorkspace, writeModelDirectory } from '@evidence/model-io';
import { createEmptyDomainModel } from '@evidence/schema';
import { resolveDiffTarget } from './resolveDiffTarget.js';

let temporaryDirectory: string;
let workspaceRoot: string;

beforeEach(async () => {
  temporaryDirectory = await mkdtemp(path.join(tmpdir(), 'diff-target-'));
  workspaceRoot = path.join(temporaryDirectory, 'workspace');
  await mkdir(workspaceRoot);
});

afterEach(async () => {
  await rm(temporaryDirectory, { recursive: true, force: true });
});

const initialize = () =>
  initializeWorkspace(workspaceRoot, createEmptyDomainModel({ id: 'source' }));

it('selects the model from an unpublished workspace or a model directory', async () => {
  const workspace = await initialize();
  const standalone = path.join(temporaryDirectory, 'model.json');
  await writeModelDirectory(
    standalone,
    createEmptyDomainModel({ id: 'standalone' }),
  );

  const expected = { kind: 'model', path: workspace.model, modelId: 'source' };
  expect(resolveDiffTarget(temporaryDirectory, 'workspace')).toEqual(expected);
  expect(resolveDiffTarget(temporaryDirectory, workspace.model)).toEqual(
    expected,
  );
  expect(resolveDiffTarget(temporaryDirectory, 'model.json')).toEqual({
    kind: 'model',
    path: standalone,
    modelId: 'standalone',
  });
});

it('prefers the published contract and its topology ID despite obsolete workspace config', async () => {
  const workspace = await initialize();
  const contract = path.join(workspace.release, 'openapi.json');
  const topology = path.join(workspace.release, 'topology.json');
  await mkdir(workspace.release, { recursive: true });
  await writeFile(contract, '{}');
  await writeFile(topology, '{"modelId":"published"}');
  await writeFile(workspace.config, '{"obsoleteOption":true}');

  const expected = {
    kind: 'openapi',
    path: contract,
    modelId: 'published',
    workspaceRoot: workspace.root,
  };
  expect(resolveDiffTarget(workspace.root, '.')).toEqual(expected);
  expect(
    resolveDiffTarget(workspace.root, path.relative(workspace.root, contract)),
  ).toEqual(expected);
  expect(resolveDiffTarget(workspace.root, contract)).toEqual(expected);

  await rm(topology);
  expect(resolveDiffTarget(workspace.root, '.')).toEqual({
    ...expected,
    modelId: 'source',
  });
  await rm(contract);
  expect(() => resolveDiffTarget(workspace.root, '.')).toThrow(
    'WORKSPACE_CONFIG_INVALID',
  );
});

it('recognizes explicit standalone JSON and leaves malformed model sources for the loader', async () => {
  const workspace = await initialize();
  const standalone = path.join(workspace.root, 'baseline.json');
  await writeFile(standalone, 'invalid JSON');
  await writeFile(workspace.manifest, 'invalid JSON');

  expect(resolveDiffTarget(workspace.root, 'baseline.json')).toEqual({
    kind: 'openapi',
    path: standalone,
  });
  expect(resolveDiffTarget(workspace.root, '.')).toEqual({
    kind: 'model',
    path: workspace.model,
    modelId: undefined,
  });
});

it('rejects a redirected release without falling back to the workspace model', async () => {
  const workspace = await initialize();
  await mkdir(workspace.delivery);
  await symlink(temporaryDirectory, workspace.release, 'junction');
  const contract = path.join(workspace.release, 'openapi.json');
  expect(() => resolveDiffTarget(workspace.root, '.')).toThrow(
    'WORKSPACE_UNSAFE_PATH',
  );
  expect(() => resolveDiffTarget(workspace.root, contract)).toThrow(
    'WORKSPACE_UNSAFE_PATH',
  );
});

it('reports an incomplete workspace operand inside an initialized parent', async () => {
  const workspace = await initialize();
  await mkdir(path.join(workspace.root, 'child', '.evidence'), {
    recursive: true,
  });
  expect(() => resolveDiffTarget(workspace.root, 'child')).toThrow(
    'WORKSPACE_NOT_INITIALIZED',
  );
});
