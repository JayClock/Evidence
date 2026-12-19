import { createEmptyDomainModel } from '@evidence/schema';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import type { Method } from '@evidence/protocol';
import { agentClient } from '../preload/agent';
import { workspaceQueries } from '../preload/queries';
import { workspaceBridge } from '../workspaceBridge';
import { createCliSupervisor } from './cliSupervisor';

it('projects the saved workspace, runs steps in a window-owned chain, and rejects stale reads and foreign resets', async () => {
  const directory = path.resolve(
    import.meta.dirname,
    '../../../../dist/cli-host',
  );
  const root = mkdtempSync(path.join(tmpdir(), 'query cli '));
  cpSync(
    path.resolve(
      import.meta.dirname,
      '../../../../libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence',
    ),
    path.join(root, '.evidence'),
    { recursive: true },
  );
  const host = createCliSupervisor({
    directory,
    executable: process.execPath,
    native: path.resolve(directory, '../oasdiff/oasdiff'),
    drafts: root,
  });
  try {
    const events = new Set<(event: unknown) => void>();
    const { handle } = await host.attach(1, root, (e) => {
      for (const listener of events) listener(e);
    });
    const other = await host.attach(2, root, vi.fn());
    const bridge = workspaceBridge(
      (_channel, h, method, params) =>
        host.invoke(
          1,
          String(h),
          method as Method,
          params as Record<string, unknown>,
        ),
      (cb) => {
        events.add(cb);
        return () => events.delete(cb);
      },
    );
    const agent = agentClient(bridge);
    agent.bind(root, handle, 0);
    const { story, chainDebug } = workspaceQueries(agent, bridge);
    const input = { rootPath: root, revision: 0, preferredFlowId: 'payment' };
    const saved = await story.load(input);
    const flow = saved.selected?.flow;
    if (!flow) throw Error('missing flow');
    expect(flow.steps.length).toBeGreaterThan(1);
    expect(saved.selected?.projection.scenes.length).toBeGreaterThan(0);
    expect(
      await story.step({ ...input, flow, step: flow.steps[0] }),
    ).toHaveProperty('preview');
    await expect(
      story.load({ ...input, rootPath: '/foreign' }),
    ).rejects.toThrow('INVALID_WORKSPACE_HANDLE');
    await expect(
      story.load({ ...input, preferredFlowId: ' ' }),
    ).rejects.toThrow();
    const impact = await host.invoke(1, handle, 'story.deleteImpact', {
      revision: 0,
      storyId: 'payment',
    });
    expect(impact).toMatchObject({
      revision: 0,
      data: { removedIds: expect.arrayContaining(['payment']) },
    });
    const credentials = crypto.randomUUID();
    await expect(
      host.invoke(1, handle, 'debug.start', {
        revision: 0,
        flowId: flow.flowId,
        chainId: crypto.randomUUID(),
        target: {
          mode: 'backend',
          baseUrl: 'http://localhost/?token=' + credentials,
        },
      }),
    ).rejects.toThrow();
    const id = crypto.randomUUID();
    const initial = await chainDebug.startSession({
      id,
      rootPath: root,
      flowId: flow.flowId,
      revision: 0,
      target: { mode: 'stub' },
    });
    await expect(
      host.invoke(2, other.handle, 'debug.reset', { revision: 0, chainId: id }),
    ).rejects.toThrow('CHAIN_EXPIRED');
    const entry = initial.steps.find((s) => s.url);
    if (!entry) throw Error('no callable step');
    const result = await chainDebug.invoke({ id, stepRef: entry.ref });
    expect(result.receipt.passed).toBe(true);
    expect(events.size).toBe(1);
    expect(
      (await chainDebug.resetSession(id)).steps.some((step) => step.receipt),
    ).toBe(false);
    await host.invoke(1, handle, 'model.apply', {
      expectedRevision: 0,
      operationId: 'rename',
      operator: 'update_model_manifest',
      input: { name: 'changed' },
    });
    await expect(story.load(input)).rejects.toThrow('REVISION_CONFLICT');
    await expect(chainDebug.resetSession(id)).rejects.toThrow(
      'REVISION_CONFLICT',
    );
    await chainDebug.stopSession(id);
    await expect(chainDebug.resetSession(id)).rejects.toThrow('CHAIN_EXPIRED');
    await host.detach(1);
    await host.detach(2);
  } finally {
    await host.shutdown();
    rmSync(root, { recursive: true, force: true });
  }
}, 30000);

it('drops late projections, never transmits a caller-supplied model and keeps each request scoped to the bound handle', async () => {
  let release: (data: unknown) => void = () => undefined;
  const request = vi.fn(async (_channel: string, ...args: unknown[]) => {
    if (
      args[1] === 'story.project' &&
      (args[2] as { flowId: string }).flowId === 'slow'
    )
      return new Promise((resolve) => {
        release = resolve;
      });
    return { revision: 7, data: { flows: [] } };
  });
  const bridge = workspaceBridge(request, () => () => undefined);
  const agent = agentClient(bridge);
  agent.bind('/fixture', 'window', 7);
  const { story } = workspaceQueries(agent, bridge);
  const input = { rootPath: '/fixture', revision: 7 };
  const slow = story.load({ ...input, preferredFlowId: 'slow' });
  await expect(story.load(input)).resolves.toMatchObject({ flows: [] });
  release({ revision: 7, data: { flows: [] } });
  await expect(slow).rejects.toThrow('STALE_RESPONSE');
  expect(request).toHaveBeenLastCalledWith(
    'workspace:invoke',
    'window',
    'story.project',
    { revision: 7, flowId: undefined },
  );
});

it('maps delivery preview results and retains the requested revision on failure', async () => {
  const invoke = vi
    .fn()
    .mockResolvedValue({ revision: 7, data: { revision: 7 } });
  const bridge = workspaceBridge(invoke, () => vi.fn());
  const agent = agentClient(bridge);
  agent.bind('/draft', 'owner', 7);
  const { preview } = workspaceQueries(agent, bridge);
  const document = createEmptyDomainModel();
  const input = {
    rootPath: '/draft',
    revision: 7,
    document,
    baseDocument: document,
  };
  expect(await preview(input)).toEqual({
    success: true,
    analysis: { revision: 7 },
  });
  expect(invoke).toHaveBeenLastCalledWith(
    'workspace:invoke',
    'owner',
    'delivery.preview',
    { revision: 7 },
  );
  expect(await preview({ ...input, revision: 6 })).toMatchObject({
    success: false,
    revision: 6,
    error: expect.stringContaining('REVISION_CONFLICT'),
  });
  invoke.mockRejectedValueOnce(Error('offline'));
  expect(await preview(input)).toMatchObject({
    success: false,
    revision: 7,
    error: expect.stringContaining('offline'),
  });
});
