import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { afterEach, assert, expect, it, vi } from 'vitest';
import * as core from '@evidence/model-core';
import * as api from '@evidence/api';
import * as compiler from '@evidence/acceptance-compiler';
import { writeWorkspaceConfig } from '@evidence/model-io';
import { parseRequest, state, type Method } from '@evidence/protocol';
import { createRuntimeHost } from './host.js';
import * as preview from './preview.js';
import { PreviewLane } from './previewLane.js';
import { StoryReader, storyReadinessFor } from './storyService.js';
import { createWorkspace, readWorkspaceSnapshot } from './workspaces.js';

const fixture = resolve(
  import.meta.dirname,
  '../../evidence-model-core/tests/fixtures/acceptance/procurement',
);
const subscription = resolve(
  import.meta.dirname,
  '../../evidence-model-core/tests/fixtures/regression/column-subscription',
);

afterEach(() => vi.restoreAllMocks());

it('reads A → B → A and exact step details without starting a delivery or a full check', async () => {
  const host = createRuntimeHost(() => undefined, { automated: true });
  const call = (method: Method, params: unknown) =>
    host.handle(parseRequest(method, params));
  try {
    const { sessionId, revision } = state.parse(
      await call('workspace.open', { root: subscription, readOnly: true }),
    );
    const query = { sessionId, revision };
    const createIndex = vi.spyOn(core, 'createStoryIndex');
    const build = vi.spyOn(api, 'buildDelivery');
    const compile = vi.spyOn(compiler, 'projectAcceptanceTests');
    const check = vi.spyOn(core, 'buildFmCheckReport');
    const snapshot = await call('workspace.snapshot', { sessionId });
    expect(snapshot).toMatchObject({
      data: {
        flows: expect.arrayContaining([
          expect.objectContaining({ flowId: 'subscribe-core' }),
        ]),
      },
    });
    const index = createIndex.mock.results[0].value as core.StoryIndex;
    const read = vi.spyOn(index, 'read');
    const step = vi.spyOn(index, 'step');
    const flowId = 'subscribe-core';
    const a = { ...query, flowId };
    const b = { ...query, flowId: 'journey-subscribe-prepaid' };
    const [first, other, again] = await Promise.all([
      call('story.read', a),
      call('story.read', b),
      call('story.read', a),
    ]);
    expect(first).toMatchObject({
      data: {
        projection: {
          flowId,
          scenes: expect.arrayContaining([
            expect.objectContaining({ stepIndex: 1 }),
          ]),
        },
      },
    });
    expect(first).not.toHaveProperty('data.flows');
    expect(other).toMatchObject({ data: { projection: { flowId: b.flowId } } });
    expect(again).toEqual(first);
    expect(read).toHaveBeenCalledTimes(2);
    const stepRef = index.flows.find((f) => f.flowId === flowId)?.steps[0].ref;
    assert(stepRef);
    const detail = await call('story.step', { ...a, stepRef });
    expect(detail).toHaveProperty('data.preview');
    expect(await call('story.step', { ...a, stepRef })).toEqual(detail);
    expect(step).toHaveBeenCalledTimes(1);
    await expect(
      call('story.read', { ...query, flowId: 'missing' }),
    ).rejects.toThrow('STORY_NOT_FOUND');
    await call('workspace.snapshot', { sessionId });
    expect(createIndex).toHaveBeenCalledOnce();
    expect(build).not.toHaveBeenCalled();
    expect(compile).not.toHaveBeenCalled();
    expect(check).not.toHaveBeenCalled();
    await call('workspace.close', { sessionId });
    const reopened = state.parse(
      await call('workspace.open', { root: subscription, readOnly: true }),
    );
    await call('story.read', { ...a, sessionId: reopened.sessionId });
    expect(createIndex).toHaveBeenCalledTimes(2);
  } finally {
    await host.shutdown(true);
  }
});

it('does not hold the workspace queue while a preview is stalled, including across edits', async () => {
  const root = mkdtempSync(resolve(tmpdir(), 'story-reads-'));
  const host = createRuntimeHost(() => undefined);
  const call = (method: Method, params: unknown) =>
    host.handle(parseRequest(method, params));
  const started = Promise.withResolvers<void>();
  const resume = Promise.withResolvers<void>();
  const run = preview.previewDelivery;
  const compute = vi
    .spyOn(preview, 'previewDelivery')
    .mockImplementationOnce(async (...args) => {
      started.resolve();
      await resume.promise;
      return run(...args);
    });
  try {
    await createWorkspace(
      root,
      (await readWorkspaceSnapshot(fixture)).document,
    );
    const { sessionId, revision } = state.parse(
      await call('workspace.open', { root }),
    );
    const query = { sessionId, revision };
    const pending = expect(call('delivery.preview', query)).rejects.toThrow(
      'REVISION_CONFLICT',
    );
    await started.promise;
    await expect(
      call('story.read', { ...query, flowId: 'payment' }),
    ).resolves.toMatchObject({ data: { projection: { flowId: 'payment' } } });
    await expect(call('check.run', query)).resolves.toHaveProperty(
      'data.valid',
    );
    await call('model.apply', {
      sessionId,
      expectedRevision: revision,
      operationId: 'rename',
      operator: 'update_model_manifest',
      input: { name: 'updated' },
    });
    await pending;
    await expect(
      call('story.read', { ...query, flowId: 'payment' }),
    ).rejects.toThrow('REVISION_CONFLICT');
    const update = call('delivery.preview', {
      sessionId,
      revision: revision + 1,
    });
    resume.resolve();
    await expect(update).resolves.toMatchObject({
      data: { openapi: { info: { title: 'updated' } } },
    });
    expect(compute).toHaveBeenCalledTimes(2);
  } finally {
    resume.resolve();
    await host.shutdown(true);
    rmSync(root, { recursive: true, force: true });
  }
});

it('only starts revisions 101 and 104, shares work and never publishes superseded results', async () => {
  const { document } = await readWorkspaceSnapshot(fixture);
  const { index } = new StoryReader(document);
  const lane = new PreviewLane();
  const request = (revision: number) =>
    lane.request(
      { document, baseDocument: document, rootPath: fixture, revision },
      index,
    );
  const started = Promise.withResolvers<void>();
  const resume = Promise.withResolvers<void>();
  const run = preview.previewDelivery;
  const calls = vi
    .spyOn(preview, 'previewDelivery')
    .mockImplementationOnce(async (input) => {
      started.resolve();
      await resume.promise;
      return run(input);
    });
  const old = expect(request(101)).rejects.toThrow('REVISION_CONFLICT');
  await started.promise;
  const second = expect(request(102)).rejects.toThrow('REVISION_CONFLICT');
  const third = expect(request(103)).rejects.toThrow('REVISION_CONFLICT');
  const current = request(104);
  const duplicate = request(104);
  resume.resolve();
  await Promise.all([old, second, third]);
  const result = await current;
  expect(result).toMatchObject({
    revision: 104,
    storyAnalysis: expect.arrayContaining([
      expect.objectContaining({ flowId: 'payment' }),
    ]),
  });
  expect(await duplicate).toBe(result);
  expect(await request(104)).toBe(result);
  expect(calls.mock.calls.map(([input]) => input.revision)).toEqual([101, 104]);
});

it('retries failed analysis and invalidates only the analysis when effective configuration changes', async () => {
  const rootPath = mkdtempSync(resolve(tmpdir(), 'story-config-'));
  try {
    const { document } = await readWorkspaceSnapshot(fixture);
    await createWorkspace(rootPath, document);
    await writeWorkspaceConfig(rootPath, {
      delivery: { auth: { scheme: 'none' } },
    });
    const reader = new StoryReader(document);
    const source = reader.read('payment');
    const lane = new PreviewLane();
    const input = { rootPath, document, baseDocument: document, revision: 1 };
    const analyze = preview.previewDelivery;
    const run = vi
      .spyOn(preview, 'previewDelivery')
      .mockRejectedValueOnce(Error('compiler unavailable'));
    await expect(lane.request(input, reader.index)).rejects.toThrow(
      'compiler unavailable',
    );
    const first = await lane.request(input, reader.index);
    const full = core.projectModelStories(document, {
      preferredFlowId: 'payment',
      readiness: storyReadinessFor(rootPath, document),
    }).selected;
    assert(full);
    expect(first).toMatchObject({
      storyAnalysis: expect.arrayContaining([
        expect.objectContaining({
          flowId: 'payment',
          prefixProgress: full.projection.prefixProgress,
          gapSlots: full.projection.gapSlots,
        }),
      ]),
    });
    const started = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    run.mockImplementationOnce(async (...args) => {
      const result = await analyze(...args);
      started.resolve();
      await release.promise;
      return result;
    });
    lane.invalidate();
    const obsolete = expect(lane.request(input, reader.index)).rejects.toThrow(
      'REVISION_CONFLICT',
    );
    await started.promise;
    await writeWorkspaceConfig(rootPath, {
      delivery: { auth: { scheme: 'bearer' } },
    });
    release.resolve();
    await obsolete;
    await expect(lane.request(input, reader.index)).resolves.toMatchObject({
      openapi: {
        components: { securitySchemes: { BearerAuth: { scheme: 'bearer' } } },
      },
    });
    expect(run).toHaveBeenCalledTimes(4);
    expect(reader.read('payment')).toBe(source);
  } finally {
    rmSync(rootPath, { recursive: true, force: true });
  }
});
