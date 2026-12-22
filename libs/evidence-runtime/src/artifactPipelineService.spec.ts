import {
  lstat,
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
  initializeWorkspace,
  readModelRoot,
  writeWorkspaceConfig,
} from '@evidence/model-io';
import { renderDeliverables } from '@evidence/delivery-pipeline';
import { createArtifactPipeline } from './artifactPipelineService.js';
import { createLivePersistence } from './livePersistence.js';
import { deliverWorkspace } from './delivery.js';
import { workspaceFingerprint, saveWorkspace } from './workspaces.js';
let root: string;
beforeEach(async () => {
  root = await realpath(
    await mkdtemp(path.join(tmpdir(), 'evidence-artifacts-')),
  );
});
afterEach(async () => rm(root, { recursive: true, force: true }));

const fixture = async (relative: string) =>
  (
    await readModelRoot(
      path.resolve(import.meta.dirname, '../../../', relative),
    )
  ).document;

it('writes API and acceptance outputs from the same persisted revision, blocks bad CEL and preserves prior products', async () => {
  const document = await fixture(
    'libs/evidence-model-core/tests/fixtures/models/shared-evidence-performance',
  );
  const workspace = await initializeWorkspace(root, document, {});
  await deliverWorkspace(root, { openapi: true, tests: false });
  const digest = (await workspaceFingerprint(root))!;
  const pipeline = createArtifactPipeline({
    fingerprint: workspaceFingerprint,
  });
  const status = vi.fn();
  let revision = 0;
  const editor = createLivePersistence({
    id: 'editor',
    rootPath: root,
    sourceDigest: digest,
    write: (model, base) =>
      saveWorkspace(root, model, base).then((result) => ({
        success: true as const,
        ...result,
      })),
    publish: vi.fn(),
    committed(snapshot) {
      revision = snapshot.revision;
      pipeline.schedule({
        snapshot,
        isCurrent: () => revision === snapshot.revision,
        publish: status,
      });
    },
  });
  const manifest = path.join(workspace.acceptance, 'evidence-acceptance.json');
  const aggregate = path.join(workspace.release, 'openapi.json');
  const baseline = await readFile(aggregate);
  const license = path.join(workspace.documentation, 'scalar.LICENSE.txt');
  const before = await readFile(license);
  await rm(license);
  editor.enqueue({ persistenceId: 'editor', revision: 1, document });
  expect(await readFile(aggregate)).toEqual(baseline);
  await expect(readFile(manifest)).rejects.toMatchObject({ code: 'ENOENT' });
  expect(status).not.toHaveBeenCalled();
  expect(await editor.flush()).toEqual({ success: true });
  await pipeline.drain();
  expect(status).toHaveBeenLastCalledWith(
    expect.objectContaining({
      sourceDigest: digest,
      revision: 1,
      delivery: expect.objectContaining({ kind: 'synced' }),
      acceptance: expect.objectContaining({ kind: 'synced' }),
      sensors: expect.objectContaining({ kind: 'checked' }),
    }),
  );
  const previous = await readFile(manifest);
  expect(await readFile(license)).toEqual(before);
  expect((await deliverWorkspace(root, { verify: true })).differences).toEqual(
    [],
  );
  expect(
    await readFile(path.join(workspace.acceptance, 'collection.bru'), 'utf8'),
  ).not.toBe('');
  const plan = JSON.parse(previous.toString('utf8'));
  expect(plan).toMatchObject({
    kind: 'AcceptancePlan',
    data: { responseSchemas: expect.any(Object) },
  });
  const implementation = JSON.parse(
    await readFile(
      path.join(workspace.delivery, 'implementation', 'manifest.json'),
      'utf8',
    ),
  );
  expect(implementation).toMatchObject({
    kind: 'ImplementationManifest',
    source: plan.source,
    data: { slices: expect.any(Array) },
  });
  expect(implementation.data.slices.length).toBeGreaterThan(0);
  await expect(
    lstat(path.join(workspace.acceptance, 'index')),
  ).rejects.toMatchObject({ code: 'ENOENT' });
  expect(
    JSON.parse(await readFile(aggregate, 'utf8')).components.schemas,
  ).toHaveProperty('HALLinks');
  const lastContract = await readFile(aggregate);
  const draft = structuredClone(document);
  const story = draft.stories[0]!;
  const subjectRef = story.steps[0]!.workObjectRef;
  draft.rules.push({
    type: 'rule',
    id: 'rule.signing-check',
    kind: 'precondition',
    contextRef: story.primaryContextRef,
    trigger: { event: 'before_emit', subjectRef },
    label: '签署前校验',
    description: '签署前校验',
    bindings: { agreement: { ref: subjectRef } },
    expression: 'true && (',
    resultType: 'bool',
  });
  editor.enqueue({ persistenceId: 'editor', revision: 2, document: draft });
  expect(await editor.flush()).toEqual({ success: true });
  await pipeline.drain();
  expect(status).toHaveBeenLastCalledWith(
    expect.objectContaining({
      revision: 2,
      acceptance: expect.objectContaining({ kind: 'blocked' }),
      sensors: expect.objectContaining({
        kind: 'checked',
        report: expect.objectContaining({ passed: false }),
      }),
    }),
  );
  expect(await readFile(manifest)).toEqual(previous);
  expect(await readFile(aggregate)).toEqual(lastContract);
  await expect(
    readFile(path.join(workspace.delivery, 'openapi.json')),
  ).rejects.toMatchObject({ code: 'ENOENT' });

  // A hand-edited plan must be identified and preserved before regeneration.
  const outdated = JSON.stringify({ ...plan, schemaVersion: 17 });
  await writeFile(manifest, outdated);
  editor.enqueue({ persistenceId: 'editor', revision: 3, document });
  expect(await editor.flush()).toEqual({ success: true });
  await pipeline.drain();
  expect(status).toHaveBeenLastCalledWith(
    expect.objectContaining({
      revision: 3,
      acceptance: expect.objectContaining({
        kind: 'failed',
        error: expect.stringContaining(path.basename(manifest)),
      }),
    }),
  );
  expect(await readFile(manifest, 'utf8')).toBe(outdated);
  await writeFile(manifest, previous);

  // A user-created file in the generated tree must never disappear during autosync.
  await writeFile(
    path.join(workspace.acceptance, 'notes.md'),
    'hand-maintained',
  );
  editor.enqueue({ persistenceId: 'editor', revision: 4, document });
  expect(await editor.flush()).toEqual({ success: true });
  await pipeline.drain();
  expect(status).toHaveBeenLastCalledWith(
    expect.objectContaining({
      revision: 4,
      acceptance: expect.objectContaining({ kind: 'failed' }),
    }),
  );
  expect(
    await readFile(path.join(workspace.acceptance, 'notes.md'), 'utf8'),
  ).toBe('hand-maintained');
}, 20000);

it('drops the outputs of a superseded pending plan even if it completes', async () => {
  const document = await fixture(
    'libs/evidence-api/tests/fixtures/full-lifecycle/fm',
  );
  await initializeWorkspace(root, document);
  const firstStarted = Promise.withResolvers<void>();
  const releaseFirst = Promise.withResolvers<void>();
  const render = vi
    .fn(renderDeliverables)
    .mockImplementationOnce(async (...args) => {
      firstStarted.resolve();
      await releaseFirst.promise;
      return renderDeliverables(...args);
    });
  const status = vi.fn();
  let current = 1;
  const pipeline = createArtifactPipeline({
    render,
  });
  const digest = await workspaceFingerprint(root);
  if (!digest) throw Error('missing source digest');
  const schedule = (revision: number) =>
    pipeline.schedule({
      snapshot: {
        persistenceId: 'editor',
        rootPath: root,
        revision,
        sourceDigest: digest,
        document,
      },
      isCurrent: () => current === revision,
      publish: status,
    });
  schedule(1);
  await firstStarted.promise;
  expect(render).toHaveBeenCalledOnce();
  current = 2;
  schedule(2);
  releaseFirst.resolve();
  await pipeline.drain();
  expect(render).toHaveBeenCalledTimes(2);
  expect(
    status.mock.calls.some(
      ([event]) => event.revision === 1 && event.delivery.kind === 'synced',
    ),
  ).toBe(false);
  expect(status).toHaveBeenLastCalledWith(
    expect.objectContaining({ revision: 2 }),
  );
});

it('reports only development products published by desktop sync and removes retired targets', async () => {
  const document = await fixture(
    'libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
  );
  const workspace = await initializeWorkspace(root, document, {
    delivery: { development: { types: ['typescript'], mock: ['http'] } },
  });
  const pipeline = createArtifactPipeline({
    fingerprint: workspaceFingerprint,
  });
  const snapshot = {
    persistenceId: 'editor',
    revision: 0,
    sourceDigest: (await workspaceFingerprint(root))!,
    rootPath: root,
    document,
  };
  const publish = vi.fn();
  pipeline.schedule({ snapshot, isCurrent: () => true, publish });
  await pipeline.drain();
  const development = path.join(workspace.delivery, 'development');
  const { data } = JSON.parse(
    await readFile(path.join(development, 'mock', 'scenarios.json'), 'utf8'),
  );
  expect(publish.mock.lastCall![0].delivery).toMatchObject({
    kind: 'synced',
    development: {
      types: ['typescript'],
      mock: ['http'],
      stale: false,
      flows: data.flows.map((flow: { flowId: string }) => flow.flowId),
      unsupported: data.unsupported.map(
        ({ origin: _origin, ...gap }: { origin: unknown }) => gap,
      ),
    },
  });
  await writeWorkspaceConfig(root, {});
  pipeline.schedule({ snapshot, isCurrent: () => true, publish });
  await pipeline.drain();
  expect(publish.mock.lastCall![0].delivery.kind).toBe('synced');
  expect(publish.mock.lastCall![0].delivery).not.toHaveProperty('development');
  await expect(
    lstat(path.join(development, 'manifest.json')),
  ).rejects.toMatchObject({ code: 'ENOENT' });
}, 20000);

it('syncs the single-file release and workflow defaults using the same settings as CLI exports', async () => {
  const document = await fixture(
    'libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
  );
  const workspace = await initializeWorkspace(root, document);
  const pipeline = createArtifactPipeline({
    fingerprint: workspaceFingerprint,
  });
  const snapshot = {
    persistenceId: 'editor',
    revision: 0,
    sourceDigest: (await workspaceFingerprint(root))!,
    rootPath: root,
    document,
  };
  const publish = vi.fn();
  const sync = async () => {
    pipeline.schedule({ snapshot, isCurrent: () => true, publish });
    await pipeline.drain();
  };
  const instructions = path.join(root, 'AGENTS.md');
  await writeFile(instructions, 'User instructions.\n');
  await sync();
  const managed = await readFile(instructions, 'utf8');
  expect(managed).toContain('User instructions.');
  expect(managed).toContain('<!-- EVIDENCE:START -->');
  const result = await deliverWorkspace(root, {
    openapi: true,
    tests: true,
    verify: true,
  });
  expect(result.differences).toEqual([]);
  await writeFile(instructions, 'Owner only.\n');
  const bruno = path.join(workspace.acceptance, 'collection.bru');
  const previousBruno = await readFile(bruno, 'utf8');
  const config = {
    delivery: {
      githubWorkflows: true,
      agentsMd: false,
    },
    acceptance: { concurrency: 9 },
  } as const;
  await writeWorkspaceConfig(root, config);
  await sync();
  expect(await readFile(instructions, 'utf8')).toBe('Owner only.\n');
  expect(publish).toHaveBeenLastCalledWith(
    expect.objectContaining({
      acceptance: expect.objectContaining({ kind: 'synced' }),
    }),
  );
  expect(
    JSON.parse(
      await readFile(
        path.join(workspace.acceptance, 'evidence-acceptance.json'),
        'utf8',
      ),
    ),
  ).toMatchObject({
    kind: 'AcceptancePlan',
    data: { flows: expect.any(Array) },
  });
  expect(
    JSON.parse(
      await readFile(path.join(workspace.release, 'openapi.json'), 'utf8'),
    ),
  ).toMatchObject({
    components: { schemas: { HALLinks: { type: 'object' } } },
  });
  expect(await readFile(bruno, 'utf8')).toBe(previousBruno);
  const gate = path.join(workspace.workflows, 'evidence-contract-gate.yml');
  const workflow = await readFile(gate, 'utf8');
  expect(workflow).toContain('evidence verify contract');
  expect((await deliverWorkspace(root, { verify: true })).differences).toEqual(
    [],
  );
  expect(
    await readFile(
      path.join(workspace.workflows, 'evidence-acceptance.yml'),
      'utf8',
    ),
  ).toContain('default: 9');
  await writeFile(bruno, 'owner edit');
  await writeWorkspaceConfig(root, {
    ...config,
    delivery: {
      ...config.delivery,
      githubWorkflows: false,
    },
  });
  await sync();
  expect(await readFile(bruno, 'utf8')).toBe('owner edit');
  expect(await readFile(gate, 'utf8')).toBe(workflow);
  expect(publish).toHaveBeenLastCalledWith(
    expect.objectContaining({
      acceptance: expect.objectContaining({ kind: 'failed' }),
    }),
  );
}, 20000);
