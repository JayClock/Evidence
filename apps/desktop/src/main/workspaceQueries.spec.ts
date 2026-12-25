import { createEmptyDomainModel } from '@evidence/schema';
import { mkdtempSync, rmSync } from 'node:fs';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { parseRequest, type Method } from '@evidence/protocol';
import { createRuntimeHost } from '@evidence/runtime';
import { copyPaymentWorkspace } from '../../tests/fixtures/paymentWorkspace';
import { agentClient } from '../preload/agent';
import { workspaceQueries } from '../preload/queries';
import { workspaceBridge } from '../workspaceBridge';
import { createCliSupervisor } from './cliSupervisor';

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((next, fail) => {
    resolve = next;
    reject = fail;
  });
  return { promise, resolve, reject };
};

it('projects the saved workspace, runs steps in a window-owned chain, and rejects stale reads and foreign resets', async () => {
  const directory = path.resolve(
    import.meta.dirname,
    '../../../../dist/cli-host',
  );
  const root = mkdtempSync(path.join(tmpdir(), 'query cli '));
  copyPaymentWorkspace(root);
  const host = createCliSupervisor({
    directory,
    executable: process.execPath,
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
    const input = { rootPath: root, revision: 0, flowId: 'payment' };
    const { flow, projection } = await story.read(input);
    expect(flow.steps.length).toBeGreaterThan(1);
    expect(projection.scenes[0]?.stepRef).toBe('payment#signed');
    expect(
      await story.step({
        rootPath: root,
        revision: 0,
        flowId: flow.flowId,
        stepRef: flow.steps[0]!.ref,
      }),
    ).toHaveProperty('preview');
    await expect(
      story.read({ ...input, rootPath: '/foreign' }),
    ).rejects.toThrow('INVALID_WORKSPACE_HANDLE');
    await expect(story.read({ ...input, flowId: ' ' })).rejects.toThrow();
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
    await expect(story.read(input)).rejects.toThrow('REVISION_CONFLICT');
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

it('carries prerequisite write protection from Desktop through the Runtime protocol', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'query chain '));
  copyPaymentWorkspace(root);
  const events = new Set<(event: unknown) => void>();
  const host = createRuntimeHost(({ params }) => {
    for (const listener of events) listener(params);
  });
  try {
    const opened = await host.handle(parseRequest('workspace.open', { root }));
    if (
      !opened ||
      typeof opened !== 'object' ||
      !('sessionId' in opened) ||
      typeof opened.sessionId !== 'string'
    )
      throw new Error('Expected an open workspace');
    const handle = opened.sessionId;
    const bridge = workspaceBridge(
      (_channel, sessionId, method, params) => {
        if (typeof method !== 'string') throw Error('INVALID_WORKSPACE_METHOD');
        return host.handle(
          parseRequest(method, { ...(params as object), sessionId }),
        );
      },
      (listener) => {
        events.add(listener);
        return () => events.delete(listener);
      },
    );
    const agent = agentClient(bridge);
    agent.bind(root, handle, 0);
    const { chainDebug } = workspaceQueries(agent, bridge);
    const id = crypto.randomUUID();
    const stepRef = 'payment#signed';
    await chainDebug.startSession({
      id,
      rootPath: root,
      flowId: 'payment',
      revision: 0,
      target: { mode: 'stub' },
    });
    const result = await chainDebug.invoke({ id, stepRef, prerequisite: true });
    expect(result.receipt.passed).toBe(true);
    expect(
      result.snapshot.steps.find(({ ref }) => ref === stepRef)?.writeAttempted,
    ).toBe(true);
    await expect(
      chainDebug.invoke({ id, stepRef, prerequisite: true }),
    ).rejects.toThrow('CHAIN_FAILED');
    const reset = await chainDebug.resetSession(id);
    expect(
      reset.steps.some(
        ({ receipt, writeAttempted }) => receipt || writeAttempted,
      ),
    ).toBe(false);
    expect((await chainDebug.invoke({ id, stepRef })).receipt.passed).toBe(
      true,
    );
    await chainDebug.stopSession(id);
  } finally {
    await host.shutdown(true);
    rmSync(root, { recursive: true, force: true });
  }
});

it('cancels a dispatched chain write through the CLI without erasing its K3 record', async () => {
  const directory = path.resolve(
    import.meta.dirname,
    '../../../../dist/cli-host',
  );
  const root = mkdtempSync(path.join(tmpdir(), 'query cancel '));
  copyPaymentWorkspace(root, true);
  const disconnected = vi.fn();
  let origin: string;
  const writes: string[] = [];
  const server = createServer((request, response) => {
    writes.push(`${request.method} ${request.url}`);
    response.once('close', disconnected);
  });
  const host = createCliSupervisor({
    directory,
    executable: process.execPath,
    drafts: root,
    async resolveProfiles(origins, roles) {
      expect(origins).toEqual([origin]);
      return JSON.stringify({
        primary: Object.fromEntries(
          roles.map((role) => [role, { actor: 'test-actor' }]),
        ),
      });
    },
  });
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string')
      throw Error('Missing loopback listener');
    origin = `http://127.0.0.1:${address.port}`;
    const notify = vi.fn();
    const { handle } = await host.attach(1, root, notify);
    const chainId = crypto.randomUUID();
    const target = {
      chainId,
      revision: 0,
      flowId: 'payment',
      target: { mode: 'backend', baseUrl: origin },
    };
    await host.invoke(1, handle, 'debug.start', target);
    const step = {
      chainId,
      revision: 0,
      stepRef: 'payment#signed',
      prerequisite: true,
    };
    await host.invoke(1, handle, 'debug.invoke', { ...step, taskId: 'first' });
    await vi.waitFor(() => expect(writes).toEqual(['POST /agreements']));
    await expect(
      host.invoke(1, handle, 'task.cancel', { taskId: 'first' }),
    ).resolves.toMatchObject({ accepted: true });
    await vi.waitFor(() => expect(disconnected).toHaveBeenCalledOnce());
    await vi.waitFor(() =>
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({ taskId: 'first', type: 'cancelled' }),
      ),
    );
    await expect(
      host.invoke(1, handle, 'debug.invoke', { ...step, taskId: 'second' }),
    ).resolves.toMatchObject({ accepted: true });
    await vi.waitFor(() =>
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({ taskId: 'second', type: 'failed' }),
      ),
    );
    expect(writes).toEqual(['POST /agreements']);
    await expect(host.invoke(1, handle, 'debug.start', target)).rejects.toThrow(
      'CHAIN_LIMIT',
    );
    await host.invoke(1, handle, 'debug.stop', { chainId });
  } finally {
    server.closeAllConnections();
    try {
      await host.shutdown();
    } finally {
      server.close();
      rmSync(root, { recursive: true, force: true });
    }
  }
}, 30_000);

function chainBridgeFixture() {
  const events = new Set<(event: unknown) => void>();
  const request = vi
    .fn<(channel: string, ...args: unknown[]) => Promise<unknown>>()
    .mockResolvedValue({ revision: 7, data: {} });
  const bridge = workspaceBridge(request, (listener) => {
    events.add(listener);
    return () => events.delete(listener);
  });
  const agent = agentClient(bridge);
  const { chainDebug } = workspaceQueries(agent, bridge);
  const start = {
    id: crypto.randomUUID(),
    rootPath: '/fixture',
    revision: 7,
    flowId: 'journey',
    target: { mode: 'stub' } as const,
  };
  const input = { id: start.id, stepRef: 'story#step' };
  agent.bind(start.rootPath, 'old-handle', start.revision);
  return {
    agent,
    chainDebug,
    start,
    input,
    events,
    request,
    emit(event: unknown) {
      for (const listener of events) listener(event);
    },
    lastTaskId() {
      const params = request.mock.lastCall?.[3];
      if (
        !params ||
        typeof params !== 'object' ||
        !('taskId' in params) ||
        typeof params.taskId !== 'string'
      )
        throw Error('Expected a chain invoke task ID');
      return params.taskId;
    },
    stops: () =>
      request.mock.calls.filter(([, , method]) => method === 'debug.stop'),
  };
}

it.each(['accepted', 'rejected'] as const)(
  'unsubscribes every pending invoke before stop is acknowledged and ignores a late %s invoke acknowledgement',
  async (acknowledgement) => {
    const {
      agent,
      chainDebug,
      start,
      input,
      events,
      request,
      emit,
      lastTaskId,
      stops,
    } = chainBridgeFixture();
    await chainDebug.startSession(start);
    request.mockResolvedValueOnce({ accepted: true });
    const first = expect(chainDebug.invoke(input)).rejects.toThrow(
      'CHAIN_EXPIRED',
    );
    const firstTask = lastTaskId();
    const late = deferred<unknown>();
    request.mockReturnValueOnce(late.promise);
    const second = expect(chainDebug.invoke(input)).rejects.toThrow(
      'CHAIN_EXPIRED',
    );
    const secondTask = lastTaskId();
    await Promise.resolve();
    expect(events.size).toBe(3);

    const release = deferred<unknown>();
    request.mockReturnValueOnce(release.promise);
    const stopping = chainDebug.stopSession(input.id);
    expect(events.size).toBe(1);
    await Promise.all([first, second]);
    await chainDebug.stopSession(input.id);
    expect(stops()).toEqual([
      ['workspace:invoke', 'old-handle', 'debug.stop', { chainId: input.id }],
    ]);

    agent.bind(start.rootPath, 'new-handle', start.revision);
    await chainDebug.startSession(start);
    const pending = chainDebug.invoke(input);
    const newTask = lastTaskId();
    if (acknowledgement === 'accepted') late.resolve({ accepted: true });
    else late.reject(Error('late invoke rejection'));
    release.resolve({});
    await stopping;
    const completion = {
      type: 'completed',
      revision: start.revision,
      data: { receipt: { passed: true }, snapshot: { steps: [] } },
    };
    emit({ ...completion, sessionId: 'old-handle', taskId: firstTask });
    emit({ type: 'cancelled', sessionId: 'old-handle', taskId: secondTask });
    emit({ ...completion, sessionId: 'new-handle', taskId: secondTask });
    emit({ ...completion, sessionId: 'old-handle', taskId: newTask });
    expect(events.size).toBe(2);
    emit({ ...completion, sessionId: 'new-handle', taskId: newTask });
    await expect(pending).resolves.toEqual(completion.data);
    expect(events.size).toBe(1);
    expect(stops()).toHaveLength(1);
  },
);

it('unsubscribes on disconnect and can reopen when the old handle has already been released', async () => {
  const { agent, chainDebug, start, input, events, request, emit, stops } =
    chainBridgeFixture();
  await chainDebug.startSession(start);
  const pending = [chainDebug.invoke(input), chainDebug.invoke(input)].map(
    (result) => expect(result).rejects.toThrow('CLI_DISCONNECTED'),
  );
  expect(events.size).toBe(3);
  emit({ type: 'disconnected', sessionId: 'other-handle' });
  expect(events.size).toBe(3);
  emit({ type: 'disconnected', sessionId: 'old-handle' });
  expect(events.size).toBe(1);
  await Promise.all(pending);

  agent.bind(start.rootPath, 'new-handle', start.revision);
  request.mockRejectedValueOnce(
    Error(
      "Error invoking remote method 'workspace:invoke': Error: INVALID_WORKSPACE_HANDLE",
    ),
  );
  await chainDebug.startSession(start);
  expect(stops()).toEqual([
    ['workspace:invoke', 'old-handle', 'debug.stop', { chainId: input.id }],
  ]);
  const refused = Error('invoke request rejected');
  request.mockRejectedValueOnce(refused);
  await expect(chainDebug.invoke(input)).rejects.toBe(refused);
  expect(events.size).toBe(1);
});

it('rejects a terminal receipt whose workspace handle is no longer current', async () => {
  const { agent, chainDebug, start, input, events, emit, lastTaskId } =
    chainBridgeFixture();
  await chainDebug.startSession(start);
  const pending = expect(chainDebug.invoke(input)).rejects.toThrow(
    'CHAIN_EXPIRED',
  );
  const taskId = lastTaskId();
  agent.bind(start.rootPath, 'new-handle', start.revision);
  emit({
    type: 'completed',
    sessionId: 'old-handle',
    revision: start.revision,
    taskId,
    data: {},
  });
  await pending;
  expect(events.size).toBe(1);
});

it('cancels the local invoke even when the runtime stop fails', async () => {
  const { chainDebug, start, input, events, request, stops } =
    chainBridgeFixture();
  await chainDebug.startSession(start);
  const pending = expect(chainDebug.invoke(input)).rejects.toThrow(
    'CHAIN_EXPIRED',
  );
  const releaseError = Error('runtime release failed');
  request.mockRejectedValueOnce(releaseError);
  await expect(chainDebug.stopSession(input.id)).rejects.toBe(releaseError);
  await pending;
  expect(events.size).toBe(1);
  await chainDebug.stopSession(input.id);
  expect(stops()).toHaveLength(1);
});

it('drops a late start response when the same chain ID has already been reused', async () => {
  const { chainDebug, start, request, stops } = chainBridgeFixture();
  const late = deferred<unknown>();
  request.mockReturnValueOnce(late.promise);
  const starting = expect(chainDebug.startSession(start)).rejects.toThrow(
    'CHAIN_EXPIRED',
  );
  await chainDebug.stopSession(start.id);
  const reopened = { steps: [] };
  request.mockResolvedValueOnce({ revision: start.revision, data: reopened });
  await expect(chainDebug.startSession(start)).resolves.toEqual(reopened);
  late.resolve({ revision: start.revision, data: {} });
  await starting;
  expect(stops()).toHaveLength(1);
  await expect(chainDebug.resetSession(start.id)).resolves.toEqual({});
});

it.each([
  { releaseCode: 'CHAIN_EXPIRED', alreadyReleased: true },
  { releaseCode: 'runtime release failed', alreadyReleased: false },
])(
  'cleans up a failed start once when release returns $releaseCode',
  async ({ releaseCode, alreadyReleased }) => {
    const { chainDebug, start, request, stops } = chainBridgeFixture();
    const startError = Error('runtime start failed');
    const releaseError = Error(releaseCode);
    request
      .mockRejectedValueOnce(startError)
      .mockRejectedValueOnce(releaseError);
    await expect(chainDebug.startSession(start)).rejects.toBe(
      alreadyReleased ? startError : releaseError,
    );
    await chainDebug.stopSession(start.id);
    expect(stops()).toHaveLength(1);
  },
);

it('lets independent story reads complete out of order within one bound revision', async () => {
  const slowData = deferred<unknown>();
  const result = (flowId: string) => ({
    revision: 7,
    data: {
      flow: { flowId },
      projection: { flowId, storyTitle: flowId },
    },
  });
  const bridge = workspaceBridge(
    async (_channel, _handle, method, params) => {
      if (method !== 'story.read') return { revision: 7, data: {} };
      const request = parseRequest(method, {
        ...(params as object),
        sessionId: 'window',
      });
      if (request.method !== 'story.read') throw Error('Unexpected request');
      return request.params.flowId === 'slow'
        ? slowData.promise
        : result('fast');
    },
    () => () => undefined,
  );
  const agent = agentClient(bridge);
  agent.bind('/fixture', 'window', 7);
  const { story } = workspaceQueries(agent, bridge);
  const input = { rootPath: '/fixture', revision: 7 };
  const slow = story.read({ ...input, flowId: 'slow' });
  await expect(story.read({ ...input, flowId: 'fast' })).resolves.toEqual(
    result('fast').data,
  );
  slowData.resolve(result('slow'));
  await expect(slow).resolves.toEqual(result('slow').data);
});

it('keeps counterexample persistence and replay on the selected workspace revision', async () => {
  const invoke = vi.fn().mockResolvedValue({ revision: 7, data: {} });
  const bridge = workspaceBridge(invoke, () => vi.fn());
  const agent = agentClient(bridge);
  const rootPath = '/fixture';
  agent.bind(rootPath, 'workspace', 7);
  const { story } = workspaceQueries(agent, bridge);
  const scope = { rootPath, revision: 7 };
  const example = {
    flowId: 'journey',
    stepRef: 'story#request',
    triggerId: 'timeout',
    name: '付款超时',
    expected: { kind: 'rule', ruleId: 'deadline', value: true } as const,
  };
  const extra = { input: { values: { amount: 999 } }, handle: 'foreign' };
  await story.saveCounterexample({ ...scope, ...example, ...extra });
  invoke.mockResolvedValueOnce({ revision: 7, data: { cases: [example] } });
  await expect(story.counterexamples(scope)).resolves.toEqual([example]);
  const result = {
    id: 'overdue',
    verdict: 'matched',
    actual: example.expected,
  };
  invoke.mockResolvedValueOnce({ revision: 7, data: { results: [result] } });
  await expect(story.runCounterexamples(scope)).resolves.toEqual([result]);
  expect(invoke.mock.calls.slice(1)).toEqual([
    [
      'workspace:invoke',
      'workspace',
      'story.saveCounterexample',
      { revision: 7, ...example },
    ],
    ['workspace:invoke', 'workspace', 'story.counterexamples', { revision: 7 }],
    [
      'workspace:invoke',
      'workspace',
      'story.runCounterexamples',
      { revision: 7, id: undefined },
    ],
  ]);
  invoke.mockResolvedValueOnce({ revision: 8, data: [] });
  await expect(story.runCounterexamples(scope)).rejects.toThrow(
    'STALE_RESPONSE',
  );
});

it('forwards only story locators and discards a receipt from a different revision or closed binding', async () => {
  const invoke = vi.fn().mockResolvedValue({ revision: 7, data: {} });
  const bridge = workspaceBridge(invoke, () => vi.fn());
  const agent = agentClient(bridge);
  const rootPath = '/fixture';
  agent.bind(rootPath, 'old-handle', 7);
  const { story, preview } = workspaceQueries(agent, bridge);
  const input = {
    rootPath,
    revision: 7,
    flowId: 'journey',
    stepRef: 'story#step',
  };
  const extra = {
    document: createEmptyDomainModel(),
    flow: {},
    step: {},
    handle: 'foreign',
  };
  await story.step({ ...input, ...extra });
  await story.simulate({ ...input, ...extra, triggerId: 'timeout' });
  await story.compare({
    ...input,
    ...extra,
    variantId: 'alternative',
    checkpointId: 'checkpoint',
  });
  await story.read({ ...input, ...extra });
  expect(invoke.mock.calls.slice(1)).toEqual([
    [
      'workspace:invoke',
      'old-handle',
      'story.step',
      { revision: 7, flowId: 'journey', stepRef: 'story#step' },
    ],
    [
      'workspace:invoke',
      'old-handle',
      'story.simulate',
      {
        revision: 7,
        flowId: 'journey',
        changes: { stepRef: 'story#step', triggerId: 'timeout' },
      },
    ],
    [
      'workspace:invoke',
      'old-handle',
      'story.compare',
      {
        revision: 7,
        flowId: 'journey',
        variantId: 'alternative',
        checkpointId: 'checkpoint',
      },
    ],
    [
      'workspace:invoke',
      'old-handle',
      'story.read',
      { revision: 7, flowId: 'journey' },
    ],
  ]);
  invoke.mockResolvedValueOnce({ revision: 8, data: {} });
  await expect(story.step(input)).rejects.toThrow('STALE_RESPONSE');
  const old = deferred<unknown>();
  invoke.mockReturnValueOnce(old.promise);
  const pending = preview(input);
  const oldStory = deferred<unknown>();
  invoke.mockReturnValueOnce(oldStory.promise);
  const pendingStory = story.read(input);
  agent.bind(rootPath, 'new-handle', 7);
  invoke.mockResolvedValueOnce({
    revision: 7,
    data: { revision: 7, modelDigest: 'new', storyReadiness: [] },
  });
  await expect(preview(input)).resolves.toMatchObject({
    success: true,
    analysis: { modelDigest: 'new' },
  });
  old.resolve({ revision: 7, data: { revision: 7, modelDigest: 'old' } });
  oldStory.resolve({
    revision: 7,
    data: { flow: { flowId: 'journey' }, projection: { flowId: 'journey' } },
  });
  await expect(pendingStory).rejects.toThrow('STALE_RESPONSE');
  await expect(pending).resolves.toMatchObject({
    success: false,
    error: expect.stringContaining('STALE_RESPONSE'),
  });
});

it('rejects explicit sensor checks for an old revision or reopened handle before IPC and drops late sensor replies', async () => {
  const report = { documentRevision: 7 };
  const invoke = vi.fn().mockResolvedValue({ revision: 7, data: { report } });
  const bridge = workspaceBridge(invoke, () => vi.fn());
  const agent = agentClient(bridge);
  const rootPath = '/fixture';
  const first = { rootPath, persistenceId: 'first' };
  agent.bind(rootPath, first.persistenceId, 7);
  invoke.mockClear();
  await expect(
    agent.api.triggerSensors({ ...first, revision: 6 }),
  ).rejects.toThrow('REVISION_CONFLICT');
  expect(invoke).not.toHaveBeenCalled();
  await expect(
    agent.api.triggerSensors({ ...first, revision: 7 }),
  ).resolves.toEqual(report);
  expect(invoke).toHaveBeenCalledExactlyOnceWith(
    'workspace:invoke',
    'first',
    'sensors.run',
    { revision: 7, scope: undefined },
  );

  const late = deferred<unknown>();
  invoke.mockReturnValueOnce(late.promise);
  const pending = agent.api.latestReport(first);
  agent.bind(rootPath, 'reopened', 7);
  late.resolve({ revision: 7, data: { report } });
  await expect(pending).rejects.toThrow('STALE_RESPONSE');
  invoke.mockClear();
  await expect(agent.api.latestReport(first)).rejects.toThrow(
    'INVALID_WORKSPACE_HANDLE',
  );
  await expect(
    agent.api.triggerSensors({ ...first, revision: 7 }),
  ).rejects.toThrow('INVALID_WORKSPACE_HANDLE');
  expect(invoke).not.toHaveBeenCalled();
  await expect(
    agent.api.latestReport({ rootPath, persistenceId: 'reopened' }),
  ).resolves.toEqual(report);
  expect(invoke).toHaveBeenCalledExactlyOnceWith(
    'workspace:invoke',
    'reopened',
    'sensors.latest',
    {},
  );
});

it('maps delivery preview results and retains the requested revision on failure', async () => {
  const invoke = vi.fn().mockResolvedValue({
    revision: 7,
    data: { revision: 7, storyReadiness: [] },
  });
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
    analysis: { revision: 7, storyReadiness: [] },
  });
  expect(invoke).toHaveBeenLastCalledWith(
    'workspace:invoke',
    'owner',
    'delivery.preview',
    { revision: 7 },
  );
  invoke.mockClear();
  expect(await preview({ ...input, revision: 6 })).toMatchObject({
    success: false,
    revision: 6,
    error: expect.stringContaining('REVISION_CONFLICT'),
  });
  expect(invoke).not.toHaveBeenCalled();
  invoke.mockRejectedValueOnce(Error('offline'));
  expect(await preview(input)).toMatchObject({
    success: false,
    revision: 7,
    error: expect.stringContaining('offline'),
  });
});
