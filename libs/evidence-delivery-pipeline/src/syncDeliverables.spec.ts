import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
  readModelRoot,
  workspacePaths,
  writeWorkspaceConfig,
} from '@evidence/model-io';
import { createEmptyDomainModel } from '@evidence/schema';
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

const readFixture = () =>
  readModelRoot(
    path.resolve(
      import.meta.dirname,
      '../../evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
    ),
  );

it('checks revision currency before writing any artifacts', async () => {
  const { document } = await readFixture();
  const plan = await planWorkspaceDeliverables(workspace, document, {
    openapi: true,
    tests: true,
  });
  const before = verifyWorkspaceDeliverables(workspace, plan);
  expect(before).toContainEqual({
    kind: 'missing',
    path: '.evidence/delivery/release/openapi.json',
  });
  const committed = await commitWorkspaceDeliverables(workspace, plan, {
    guardExternalEdits: true,
    beforeCommit: async () => false,
  });
  expect(committed).toBe(false);
  expect(verifyWorkspaceDeliverables(workspace, plan)).toEqual(before);

  expect(await commitWorkspaceDeliverables(workspace, plan)).toBe(true);
  expect(verifyWorkspaceDeliverables(workspace, plan)).toEqual([]);
});

it('publishes examples and Bruno only for the continuous prefix and clears obsolete suffix files', async () => {
  const { document } = await readFixture();
  const story = document.stories[0]!;
  const initial = await planWorkspaceDeliverables(workspace, document, {
    openapi: true,
    tests: true,
  });
  await commitWorkspaceDeliverables(workspace, initial);
  // The accepted contract can rely on the service stamping the signing time.
  delete story.steps[0]!.values.signed_at;
  delete story.steps[1]!.asOf;
  const partial = await planWorkspaceDeliverables(workspace, document, {
    openapi: true,
    tests: true,
  });
  const release = Object.values(partial.releaseFiles ?? {}).join('\n');
  expect(release).toContain('payment#signed');
  expect(release).toContain(`"signed_at": "${story.steps[0]!.asOf}"`);
  expect(release).not.toContain('payment#requested');
  expect(release).not.toContain('payment#confirmed');
  const acceptance = partial.acceptanceFiles!;
  expect(Object.values(acceptance).join('\n')).not.toContain(
    'payment#confirmed',
  );
  expect(Object.keys(acceptance).some((path) => path.endsWith('.bru'))).toBe(
    true,
  );
  expect(partial.warnings).toContainEqual(
    expect.objectContaining({ code: 'STORY_ACCEPTANCE_FRONTIER' }),
  );
  expect(
    await commitWorkspaceDeliverables(workspace, partial, {
      guardExternalEdits: true,
    }),
  ).toBe(true);
  expect(verifyWorkspaceDeliverables(workspace, partial)).toEqual([]);
  expect(verifyWorkspaceDeliverables(workspace, initial)).not.toEqual([]);
});

it('replaces a complete generated suite, but preserves edits and blocks the corresponding release', async () => {
  const { document } = await readFixture();
  const plan = () =>
    planWorkspaceDeliverables(workspace, document, {
      openapi: true,
      tests: true,
    });
  const initial = await plan();
  await commitWorkspaceDeliverables(workspace, initial);
  document.manifest.name = 'Updated procurement';
  const next = await plan();
  const hooks = { guardExternalEdits: true };
  for (const name of [
    'evidence-acceptance.json',
    'evidence.arazzo.json',
    'collection.bru',
    'index/manifest.json',
  ]) {
    const file = path.join(workspace.acceptance, name);
    const original = await readFile(file, 'utf8');
    await writeFile(file, 'local changes');
    await expect(
      commitWorkspaceDeliverables(workspace, next, hooks),
    ).rejects.toThrow('验收目录含外部修改');
    expect(await readFile(file, 'utf8')).toBe('local changes');
    await writeFile(file, original);
    expect(verifyWorkspaceDeliverables(workspace, initial)).toEqual([]);
  }
  expect(await commitWorkspaceDeliverables(workspace, next, hooks)).toBe(true);
  expect(verifyWorkspaceDeliverables(workspace, next)).toEqual([]);
  expect(verifyWorkspaceDeliverables(workspace, initial)).not.toEqual([]);

  const cleared = await planWorkspaceDeliverables(workspace, document, {
    openapi: false,
    tests: false,
    clearAcceptance: true,
  });
  expect(await commitWorkspaceDeliverables(workspace, cleared, hooks)).toBe(
    true,
  );
  expect(await readdir(workspace.acceptance)).toEqual([]);
});

it('bootstraps only missing workflows, preserving a file created after planning', async () => {
  await writeWorkspaceConfig(workspace.root, {
    version: 2,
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
