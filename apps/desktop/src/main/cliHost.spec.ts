import { spawnSync } from 'node:child_process';
import { readModelDirectory, workspacePaths } from '@evidence/model-io';
import type { EditorSnapshot } from '@evidence/model-session';
import { remoteProjection } from '../renderer/state/remoteProjection';
import { workspaceBridge, type workspaceMethods } from '../workspaceBridge';
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { createCliSupervisor } from './cliSupervisor';
import { launchCli } from './cliHost';
const directory = path.resolve(
  import.meta.dirname,
  '../../../../dist/cli-host',
);
const executable = process.execPath;

it('creates a project from a new starter in the offline CLI host', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'starter workspace '));
  const supervisor = createCliSupervisor({
    directory,
    executable,
    drafts: root,
  });
  try {
    const host = await supervisor.start();
    const { sessionId } = await host.call('workspace.create', {
      root,
      name: '迭代交付项目',
      modelId: 'release-sprint',
      templateId: 'iterative-delivery',
    });
    await host.call('workspace.close', { sessionId });

    const { document, issues } = await readModelDirectory(
      workspacePaths(root).model,
    );
    expect(issues).toEqual([]);
    expect(document.manifest).toMatchObject({
      id: 'release-sprint',
      name: '迭代交付项目',
    });
    expect(document.entities).toContainEqual(
      expect.objectContaining({
        key: 'confirmation.sprint-review',
        kind: 'fulfillment_confirmation',
      }),
    );
    expect(document.stories.length).toBeGreaterThan(0);
  } finally {
    await supervisor.shutdown();
    rmSync(root, { recursive: true, force: true });
  }
});

it('requests subscription grants over the private host channel and fails closed after logout', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'subscription-host-'));
  const resolveSubscription = vi.fn(
    async (_providerId: string): Promise<never> => {
      throw Error('private provider response');
    },
  );
  const onEvent = vi.fn();
  const host = await launchCli({
    directory,
    executable,
    drafts: root,
    onEvent,
    resolveLaunchSpec: async (sessionDirectory) => ({
      agentDir: root,
      sessionDirectory,
      providerId: 'openai',
      modelId: 'gpt-4o-mini',
      subscription: true,
    }),
    resolveSubscription,
  });
  try {
    const { sessionId } = await host.call('workspace.create', {
      root,
      name: '订阅测试',
    });
    await host.call('agent.start', {
      sessionId,
      operationId: 'start',
      taskId: 'expired',
      expectedRevision: 0,
      prompt: '检查模型',
    });
    await vi.waitFor(
      () =>
        expect(onEvent).toHaveBeenCalledWith(
          expect.objectContaining({ taskId: 'expired', type: 'failed' }),
        ),
      { timeout: 5000 },
    );
    expect(resolveSubscription).toHaveBeenCalledWith('openai');
    expect(JSON.stringify(onEvent.mock.calls)).not.toContain(
      'private provider response',
    );
    await host.call('workspace.close', { sessionId });
  } finally {
    await host.shutdown();
    rmSync(root, { recursive: true, force: true });
  }
}, 10000);

it('rejects a different host build before opening a workspace', async () => {
  const drafts = mkdtempSync(path.join(tmpdir(), 'host handshake '));
  try {
    await expect(
      launchCli({ directory, executable, drafts, buildId: 'wrong' }),
    ).rejects.toThrow('BUILD_MISMATCH');
    expect(readdirSync(drafts)).toEqual([]);
  } finally {
    rmSync(drafts, { recursive: true, force: true });
  }
}, 25000);
it('rejects a bundled host manifest from protocol 2 before spawning its executable', async () => {
  const old = mkdtempSync(path.join(tmpdir(), 'old host '));
  try {
    mkdirSync(path.join(old, 'dist'));
    const metadata = { protocol: { major: 2, minor: 0 } };
    const buildId = createHash('sha256')
      .update(JSON.stringify(metadata))
      .digest('hex');
    writeFileSync(
      path.join(old, 'dist/host.json'),
      JSON.stringify({ ...metadata, buildId }),
    );
    writeFileSync(
      path.join(old, 'deployment.json'),
      JSON.stringify({
        buildId,
        platform: process.platform,
        arch: process.arch,
      }),
    );
    await expect(
      launchCli({
        directory: old,
        drafts: old,
        executable: path.join(old, 'must-not-spawn'),
      }),
    ).rejects.toThrow('PROTOCOL_VERSION_MISMATCH');
  } finally {
    rmSync(old, { recursive: true, force: true });
  }
});

it('supervises one host for two windows, invalidates old handles and never retries writes', async () => {
  const root = mkdtempSync(path.join(tmpdir(), '工作区 cli '));
  const supervisor = createCliSupervisor({
    directory,
    executable,
    drafts: root,
  });
  try {
    const first = await supervisor.start();
    expect(await supervisor.start()).toBe(first);
    const { sessionId } = await first.call('workspace.create', {
      root,
      name: '起点',
      templateId: 'subscription',
    });
    const notify = vi.fn();
    const a = await supervisor.attach(1, root, notify),
      b = await supervisor.attach(2, root, notify);
    await first.call('workspace.close', { sessionId });
    await expect(
      supervisor.invoke(2, a.handle, 'workspace.snapshot'),
    ).rejects.toThrow('INVALID_WORKSPACE_HANDLE');
    await expect(
      supervisor.invoke(1, a.handle, 'workspace.create'),
    ).rejects.toThrow('INVALID_WORKSPACE_METHOD');
    const edit = {
      expectedRevision: 0,
      operationId: 'rename',
      operator: 'update_model_manifest',
      input: { name: '已保存' },
    };
    await supervisor.invoke(1, a.handle, 'model.apply', edit);
    await expect(
      supervisor.invoke(2, b.handle, 'model.apply', {
        ...edit,
        operationId: 'stale',
      }),
    ).rejects.toThrow('REVISION_CONFLICT');
    await supervisor.invoke(1, a.handle, 'workspace.flush');
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: b.handle, type: 'persisted' }),
    );
    if (!first.pid) throw Error('No PID');
    process.kill(first.pid, 'SIGKILL');
    await vi.waitFor(() => {
      expect(notify).toHaveBeenCalledWith({
        type: 'disconnected',
        sessionId: a.handle,
      });
      expect(notify).toHaveBeenCalledWith({
        type: 'disconnected',
        sessionId: b.handle,
      });
    });
    await expect(
      supervisor.invoke(1, a.handle, 'workspace.snapshot'),
    ).rejects.toThrow('INVALID_WORKSPACE_HANDLE');
    const current = await supervisor.attach(1, root, notify);
    expect(current.handle).not.toBe(a.handle);
    await first.exit;
    expect(
      await supervisor.invoke(1, current.handle, 'model.inspect', {
        revision: 0,
      }),
    ).toMatchObject({ data: { modelName: '已保存' } });
    await supervisor.detach(1);
  } finally {
    await supervisor.shutdown();
    rmSync(root, { recursive: true, force: true });
  }
}, 45000);

it('restricts preload calls to workspace intents', async () => {
  const send = vi.fn(async () => undefined);
  const bridge = workspaceBridge(send, () => () => undefined);
  expect(() =>
    bridge.request('h', 'shutdown' as (typeof workspaceMethods)[number]),
  ).toThrow('INVALID_WORKSPACE_METHOD');
  await bridge.request('h', 'workspace.snapshot');
  expect(send).toHaveBeenCalledTimes(1);
});

it('uses acknowledged snapshots for consecutive edits, restores and local focus', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'view-'));
  const supervisor = createCliSupervisor({
    directory,
    executable,
    drafts: root,
  });
  try {
    const server = await supervisor.start();
    const { sessionId } = await server.call('workspace.create', {
      root,
      name: 'Test',
      templateId: 'procurement',
    });
    const { handle } = await supervisor.attach(1, root, () => undefined);
    await server.call('workspace.close', { sessionId });
    const snapshot = await supervisor.invoke(1, handle, 'workspace.snapshot');
    const request = vi.fn(supervisor.invoke.bind(supervisor, 1));
    const projection = remoteProjection(
      handle,
      snapshot.data as EditorSnapshot,
      { request },
    );
    const id = projection.view.getDocument().entities[0].id;
    projection.view.select(id);
    projection.view.clearSelection();
    expect(request).not.toHaveBeenCalled();
    const start = performance.now();
    await Promise.all(
      Array.from({ length: 10 }, (_, n) =>
        projection.submit({
          method: 'model.apply',
          command: {
            operator: 'update_model_manifest',
            input: { name: 'edit' + n },
          },
        }),
      ),
    );
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(10000);
    console.info('10 acknowledged changes (ms)', elapsed);
    expect(projection.view.getDocument().manifest.name).toBe('edit9');
    expect(projection.state().revision).toBe(10);
    await projection.submit({ method: 'model.undo' });
    expect(projection.view.getDocument().manifest.name).toBe('edit8');
    await projection.submit({ method: 'model.redo' });
    expect(projection.view.getDocument().manifest.name).toBe('edit9');
    projection.dispose();
    await supervisor.detach(1);
  } finally {
    await supervisor.shutdown();
    rmSync(root, { recursive: true, force: true });
  }
}, 45000);

it('serializes two windows and the MCP bridge while blocking standalone writers', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'owner test '));
  const supervisor = createCliSupervisor({
    directory,
    executable,
    drafts: root,
  });
  const compile = () =>
    spawnSync(executable, [path.join(directory, 'dist', 'cli.js'), 'compile'], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    });
  try {
    const host = await supervisor.start();
    const { sessionId } = await host.call('workspace.create', {
      root,
      name: 'baseline',
    });
    const first = await supervisor.attach(1, root, vi.fn()),
      second = await supervisor.attach(2, root, vi.fn());
    await host.call('workspace.close', { sessionId });
    const blocked = compile();
    expect(blocked.status).toBe(1);
    expect(blocked.stderr).toContain('WORKSPACE_BUSY');
    const baseline = (
      (await supervisor.invoke(1, first.handle, 'workspace.snapshot'))
        .data as EditorSnapshot
    ).document;
    const command = {
      operator: 'update_model_manifest',
      input: { name: 'bridge' },
    };
    const input = {
      expectedRevision: 0,
      operationId: 'bridge-write',
      request: {
        operator: command.operator,
        command,
        baseline,
        rationale: 'test',
      },
    };
    await expect(
      supervisor.invoke(1, first.handle, 'mcp.write', input),
    ).rejects.toThrow('INVALID_WORKSPACE_METHOD');
    const receipt = await supervisor.request(
      1,
      first.handle,
      'mcp.write',
      input,
    );
    expect(receipt).toMatchObject({ revision: 1, data: { success: true } });
    expect(
      await supervisor.request(1, first.handle, 'mcp.write', input),
    ).toEqual(receipt);
    await expect(
      supervisor.invoke(2, second.handle, 'model.apply', {
        ...command,
        expectedRevision: 0,
        operationId: 'stale',
      }),
    ).rejects.toThrow('REVISION_CONFLICT');
    expect(
      await supervisor.invoke(2, second.handle, 'model.undo', {
        expectedRevision: 1,
        operationId: 'undo',
      }),
    ).toMatchObject({ revision: 2 });
    await supervisor.detach(1);
    expect(compile().stderr).toContain('WORKSPACE_BUSY');
    await supervisor.detach(2);
    expect(compile().status).toBe(0);
  } finally {
    await supervisor.shutdown();
    rmSync(root, { recursive: true, force: true });
  }
}, 45000);

it('detaches a closing window only once, preserving another writer and resetting session handles on reopen', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'window lifecycle '));
  const supervisor = createCliSupervisor({
    directory,
    executable,
    drafts: root,
  });
  try {
    const host = await supervisor.start();
    const { sessionId } = await host.call('workspace.create', {
      root,
      name: 'base',
    });
    const a = await supervisor.attach(1, root, vi.fn());
    const b = await supervisor.attach(2, root, vi.fn());
    await host.call('workspace.close', { sessionId });
    await expect(
      supervisor.invoke(1, a.handle, 'workspace.detach'),
    ).rejects.toThrow('INVALID_WORKSPACE_METHOD');
    const rpc = host.call;
    const dispatched = Promise.withResolvers<void>();
    const gate = Promise.withResolvers<void>();
    let gated = false;
    const call = vi
      .spyOn(host, 'call')
      .mockImplementation(async (method, params, signal) => {
        if (method === 'model.apply' && !gated) {
          gated = true;
          dispatched.resolve();
          await gate.promise;
        }
        return rpc(method, params, signal);
      });
    const write = supervisor.invoke(1, a.handle, 'model.apply', {
      expectedRevision: 0,
      operationId: 'issued',
      operator: 'update_model_manifest',
      input: { name: 'issued before close' },
    });
    await dispatched.promise;
    const first = supervisor.close(1, a.handle, false, 'workspace.detach');
    const again = supervisor.close(1, a.handle, false, 'workspace.detach');
    await expect(
      supervisor.invoke(1, a.handle, 'workspace.snapshot'),
    ).rejects.toThrow('INVALID_WORKSPACE_HANDLE');
    expect(call).not.toHaveBeenCalledWith(
      'workspace.detach',
      expect.anything(),
    );
    gate.resolve();
    await expect(write).resolves.toMatchObject({ revision: 1 });
    await Promise.all([first, again]);
    expect(
      call.mock.calls.filter(([method]) => method === 'workspace.detach'),
    ).toHaveLength(1);
    call.mockRestore();
    await supervisor.invoke(2, b.handle, 'model.apply', {
      expectedRevision: 1,
      operationId: 'edit',
      operator: 'update_model_manifest',
      input: { name: 'changed' },
    });
    await supervisor.close(2, b.handle, false, 'workspace.detach');
    await expect(
      host.call('events.resume', { sessionId, after: 0 }),
    ).rejects.toThrow('SESSION_CLOSED');
    const reopened = await supervisor.attach(2, root, vi.fn());
    expect(reopened.handle).not.toBe(b.handle);
    await expect(
      supervisor.invoke(2, b.handle, 'workspace.snapshot'),
    ).rejects.toThrow('INVALID_WORKSPACE_HANDLE');
    expect(
      await supervisor.invoke(2, reopened.handle, 'model.inspect', {
        revision: 0,
      }),
    ).toMatchObject({ data: { modelName: 'changed' } });
    await supervisor.close(2, reopened.handle, false, 'workspace.detach');
  } finally {
    await supervisor.shutdown();
    rmSync(root, { recursive: true, force: true });
  }
}, 30000);
