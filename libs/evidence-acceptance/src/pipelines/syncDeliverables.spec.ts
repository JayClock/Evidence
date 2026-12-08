import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  readModelRoot,
  workspacePaths,
  writeWorkspaceConfig,
} from '@evidence-poc/evidence-model-io';
import { createEmptyDomainModel } from '@evidence-poc/evidence-schema';
import {
  commitWorkspaceDeliverables,
  planWorkspaceDeliverables,
  verifyWorkspaceDeliverables,
} from './syncDeliverables.js';

let workspace: ReturnType<typeof workspacePaths>;
beforeEach(async () => {
  workspace = workspacePaths(
    await realpath(await mkdtemp(path.join(tmpdir(), 'evidence-sync-'))),
  );
});
afterEach(async () => rm(workspace.root, { recursive: true, force: true }));

it('checks revision currency after preparing acceptance and before writing any artifacts', async () => {
  const { document } = await readModelRoot(
    path.resolve(
      import.meta.dirname,
      '../../../evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
    ),
  );
  const plan = await planWorkspaceDeliverables(workspace, document, {
    openapi: true,
    tests: true,
  });
  const before = verifyWorkspaceDeliverables(workspace, plan);
  expect(before).toContainEqual({
    kind: 'missing',
    path: '.evidence/delivery/release/openapi.json',
  });
  let current = true;
  const publishAcceptance = vi.fn(async () => undefined);
  const committed = await commitWorkspaceDeliverables(workspace, plan, {
    async prepareAcceptance() {
      await Promise.resolve();
      current = false;
      return publishAcceptance;
    },
    beforeCommit: () => current,
  });
  expect(committed).toBe(false);
  expect(publishAcceptance).not.toHaveBeenCalled();
  expect(verifyWorkspaceDeliverables(workspace, plan)).toEqual(before);

  expect(await commitWorkspaceDeliverables(workspace, plan)).toBe(true);
  expect(verifyWorkspaceDeliverables(workspace, plan)).toEqual([]);
});

it('bootstraps only missing workflows, preserving a file created after planning', async () => {
  await writeWorkspaceConfig(workspace.root, {
    version: 1,
    delivery: { githubWorkflows: true },
  });
  const plan = await planWorkspaceDeliverables(
    workspace,
    createEmptyDomainModel(),
    {
      openapi: false,
      tests: false,
      workflows: 'missing-only',
    },
  );
  const gate = path.join(workspace.workflows, 'evidence-contract-gate.yml');
  await mkdir(workspace.workflows, { recursive: true });
  await writeFile(gate, 'user workflow');
  expect(await commitWorkspaceDeliverables(workspace, plan)).toBe(true);
  expect(await readFile(gate, 'utf8')).toBe('user workflow');
  expect(
    await readFile(
      path.join(workspace.workflows, 'evidence-acceptance.yml'),
      'utf8',
    ),
  ).toBe(plan.workflows?.['evidence-acceptance.yml']);
});
