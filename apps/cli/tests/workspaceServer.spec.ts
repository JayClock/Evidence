import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { VERSION } from '@evidence/protocol';
import { cli, start } from './workspaceServer.js';
it('shares one writer at v7, reports a stale client, resumes notifications and releases on EOF', async () => {
  const root = mkdtempSync(resolve(tmpdir(), 'p6-rpc-'));
  const { call, events, close } = start();
  try {
    await call('initialize', { version: VERSION });
    const { sessionId } = await call('workspace.create', {
      root,
      name: 'Start',
    });
    expect((await call('workspace.open', { root })).sessionId).toBe(sessionId);
    const edit = (n: number) => ({
      sessionId,
      operationId: 'id' + n,
      expectedRevision: n,
      operator: 'update_model_manifest',
      input: { name: '采购' + n },
    });
    for (let n = 0; n < 7; n++) await call('model.apply', edit(n));
    const a = await call('model.apply', edit(7));
    expect(a.revision).toBe(8);
    await expect(
      call('model.apply', { ...edit(7), operationId: 'other' }),
    ).rejects.toMatchObject({ code: 'REVISION_CONFLICT', currentRevision: 8 });
    expect(await call('model.apply', edit(7))).toEqual(a);
    expect(
      (await call('workspace.flush', { sessionId })).persistedRevision,
    ).toBe(8);
    expect(events.filter((e) => e.params.type === 'applied')).toHaveLength(8);
    expect(
      (await call('events.resume', { sessionId, after: 1 })).events,
    ).toEqual(events.slice(1));
    const query = { sessionId, revision: 8 };
    const inspect = spawnSync(process.execPath, [cli, 'inspect', '--json'], {
      cwd: root,
      encoding: 'utf8',
    });
    expect((await call('model.inspect', query)).data).toEqual(
      JSON.parse(inspect.stdout),
    );
    const blocked = spawnSync(process.execPath, [cli, 'compile'], {
      cwd: root,
      encoding: 'utf8',
    });
    expect(blocked.status).toBe(1);
    expect(blocked.stderr).toContain('WORKSPACE_BUSY');
    await call('workspace.close', { sessionId });
    expect((await call('workspace.snapshot', { sessionId })).revision).toBe(8);
  } finally {
    await close();
    try {
      expect(
        spawnSync(process.execPath, [cli, 'compile'], { cwd: root }).status,
      ).toBe(0);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
}, 45000);
it('matches CLI checks and delivery for the same procurement fixture and blocks writes on a read-only handle', async () => {
  const root = mkdtempSync(resolve(tmpdir(), 'p6-parity-'));
  const { call, close } = start();
  try {
    cpSync(
      resolve(
        import.meta.dirname,
        '../../../libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
      ),
      resolve(root, '.evidence/model'),
      { recursive: true },
    );
    await call('initialize', { version: VERSION });
    const { sessionId } = await call('workspace.open', { root });
    const q = { sessionId, revision: 0 };
    const check = spawnSync(process.execPath, [cli, 'check', '--json'], {
      cwd: root,
      encoding: 'utf8',
    });
    expect((await call('check.run', q)).data).toEqual(JSON.parse(check.stdout));
    const story = (await call('story.read', { ...q, flowId: 'payment' })).data;
    expect(story).toEqual({
      flow: expect.objectContaining({ flowId: 'payment' }),
      projection: expect.objectContaining({
        flowId: 'payment',
        scenes: expect.arrayContaining([
          expect.objectContaining({ stepRef: 'payment#signed' }),
        ]),
      }),
    });
    await expect(
      call('story.read', { ...q, flowId: 'missing-payment' }),
    ).rejects.toMatchObject({ code: 'STORY_NOT_FOUND' });
    await call('delivery.export', {
      sessionId,
      expectedRevision: 0,
      operationId: 'publish',
    });
    expect((await call('delivery.verify', q)).data).toMatchObject({
      valid: true,
      differences: [],
    });
    const verify = spawnSync(process.execPath, [cli, 'export', '--verify'], {
      cwd: root,
      encoding: 'utf8',
    });
    expect(verify.status, verify.stderr).toBe(0);
    const sync = await call('story.syncReads', {
      sessionId,
      operationId: 'sync',
      expectedRevision: 0,
    });
    expect(
      (
        await call('story.syncReads', {
          sessionId,
          operationId: 'again',
          expectedRevision: sync.revision,
        })
      ).revision,
    ).toBe(sync.revision);
    await expect(
      call('delivery.export', {
        sessionId,
        operationId: 'sync',
        expectedRevision: sync.revision,
      }),
    ).rejects.toThrow('OPERATION_ID_REUSED');
    const ro = await call('workspace.open', { root, readOnly: true });
    await expect(
      call('model.undo', {
        sessionId: ro.sessionId,
        operationId: 'no',
        expectedRevision: 0,
      }),
    ).rejects.toThrow('READ_ONLY');
    await call('shutdown');
  } finally {
    await close();
    rmSync(root, { recursive: true, force: true });
  }
}, 45000);

it('promotes only managed drafts, reuses receipts, detects replay gaps and rejects old sessions after SIGKILL', async () => {
  const drafts = mkdtempSync(resolve(tmpdir(), 'p6-drafts-')),
    destination = mkdtempSync(resolve(tmpdir(), 'p6-target-'));
  const a = start(drafts);
  try {
    await a.call('initialize', { version: VERSION });
    const { sessionId } = await a.call('workspace.create', { name: '草稿' });
    const target = await a.call('workspace.create', {
      root: destination,
      name: '占用',
    });
    const save = {
      sessionId,
      operationId: 'save',
      destination,
      expectedRevision: 0,
    };
    await expect(a.call('workspace.saveDraft', save)).rejects.toThrow(
      'WORKSPACE_BUSY',
    );
    await a.call('workspace.close', { sessionId: target.sessionId });
    rmSync(resolve(destination, '.evidence'), { recursive: true });
    const saved = await a.call('workspace.saveDraft', save);
    expect(await a.call('workspace.saveDraft', save)).toEqual(saved);
    for (let i = 0; i < 130; i++)
      await a.call('model.apply', {
        sessionId,
        expectedRevision: i,
        operationId: String(i),
        operator: 'update_model_manifest',
        input: { name: '草稿' + i },
      });
    await a.call('workspace.flush', { sessionId });
    expect(
      await a.call('events.resume', { sessionId, after: 0 }),
    ).toMatchObject({ snapshotRequired: true, events: [] });
    const snapshot = await a.call('workspace.snapshot', { sessionId });
    await a.kill();
    const b = start();
    try {
      await b.call('initialize', { version: VERSION });
      await expect(b.call('workspace.snapshot', { sessionId })).rejects.toThrow(
        'SESSION_CLOSED',
      );
      const data = snapshot.data as { root: string };
      expect(
        (await b.call('workspace.open', { root: data.root })).sourceDigest,
      ).toEqual(snapshot.sourceDigest);
    } finally {
      await b.close();
    }
  } finally {
    await a.kill();
    for (const path of [drafts, destination])
      rmSync(path, { recursive: true, force: true });
  }
}, 45000);

it.skipIf(process.platform === 'win32')(
  'persists each authorized agent write before turn completion and restores one checkpoint',
  async () => {
    const root = mkdtempSync(resolve(tmpdir(), 'agent-writes-'));
    const { call, events, terminal, close } = start(
      undefined,
      resolve(import.meta.dirname, 'fixtures/offline.mjs'),
    );
    try {
      await call('initialize', { version: VERSION });
      const { sessionId } = await call('workspace.create', {
        root,
        name: 'Before',
      });
      await call('agent.start', {
        sessionId,
        operationId: 'start',
        taskId: 'rename',
        expectedRevision: 0,
        prompt: 'rename twice',
      });
      const done = await terminal('rename');
      expect(events.some((e) => e.params.type === 'approval')).toBe(false);
      expect(
        events
          .filter((e) => ['applied', 'persisted'].includes(e.params.type))
          .map(({ params }) => [params.type, params.revision]),
      ).toEqual([
        ['applied', 1],
        ['persisted', 1],
        ['applied', 2],
        ['persisted', 2],
      ]);
      expect(done).toMatchObject({
        type: 'completed',
        data: { revision: 2, checkpointId: 'rename' },
      });
      const inspect = async (revision: number) =>
        (await call('model.inspect', { sessionId, revision })).data;
      expect(await inspect(2)).toMatchObject({ modelName: 'Second' });
      const restored = await call('checkpoint.restore', {
        sessionId,
        operationId: 'restore',
        expectedRevision: 2,
        checkpointId: 'rename',
      });
      expect(restored.revision).toBe(3);
      expect(await inspect(3)).toMatchObject({ modelName: 'Before' });
    } finally {
      await close();
      rmSync(root, { recursive: true, force: true });
    }
  },
  30000,
);

it.skipIf(process.platform === 'win32')(
  'keeps a persisted edit undoable when the agent fails later in the turn',
  async () => {
    const root = mkdtempSync(resolve(tmpdir(), 'interrupted-writes-'));
    const { call, terminal, close } = start(
      undefined,
      resolve(import.meta.dirname, 'fixtures/offline.mjs'),
    );
    try {
      await call('initialize', { version: VERSION });
      const { sessionId } = await call('workspace.create', {
        root,
        name: 'Before',
      });
      await call('agent.start', {
        sessionId,
        operationId: 'start',
        taskId: 'interrupted',
        expectedRevision: 0,
        prompt: 'fail after rename',
      });
      expect((await terminal('interrupted')).type).toBe('failed');
      const inspect = async (revision: number) =>
        (await call('model.inspect', { sessionId, revision })).data;
      expect(await inspect(1)).toMatchObject({ modelName: 'First' });
      await call('model.undo', {
        sessionId,
        operationId: 'undo',
        expectedRevision: 1,
      });
      expect(await inspect(2)).toMatchObject({ modelName: 'Before' });
    } finally {
      await close();
      rmSync(root, { recursive: true, force: true });
    }
  },
  30000,
);

it.skipIf(process.platform === 'win32').each([0, 2])(
  'cancels an acknowledged ACP task only through its owning session after %i writes',
  async (writes) => {
    const a = mkdtempSync(resolve(tmpdir(), 'cancel-owner-'));
    const b = mkdtempSync(resolve(tmpdir(), 'cancel-other-'));
    const { call, events, terminal, close } = start(
      undefined,
      resolve(import.meta.dirname, 'fixtures/offline.mjs'),
    );
    try {
      await call('initialize', { version: VERSION });
      const owner = await call('workspace.create', { root: a, name: 'Owner' });
      const other = await call('workspace.create', { root: b, name: 'Other' });
      const taskId = 'cancel-turn';
      await call('agent.start', {
        sessionId: owner.sessionId,
        operationId: 'start',
        taskId,
        expectedRevision: 0,
        prompt: writes
          ? 'rename twice and wait for cancellation'
          : 'wait for cancellation',
      });
      await expect
        .poll(() =>
          events.some(
            ({ params }) =>
              params.taskId === taskId &&
              params.type === 'progress' &&
              !!params.data.event &&
              typeof params.data.event === 'object' &&
              'type' in params.data.event &&
              params.data.event.type === 'assistant-message',
          ),
        )
        .toBe(true);
      expect(
        await call('task.cancel', { sessionId: other.sessionId, taskId }),
      ).toMatchObject({ accepted: false });
      expect(
        await call('task.cancel', { sessionId: owner.sessionId, taskId }),
      ).toMatchObject({ accepted: true });
      expect(await terminal(taskId)).toMatchObject({
        sessionId: owner.sessionId,
        revision: 0,
        type: 'cancelled',
      });
      expect(
        await call('agent.cancel', { sessionId: owner.sessionId, taskId }),
      ).toMatchObject({ accepted: false });
      expect(
        await call('workspace.snapshot', { sessionId: owner.sessionId }),
      ).toMatchObject({
        revision: writes,
        data: { persistedRevision: writes },
      });
      expect(
        events.filter(
          ({ params }) =>
            params.sessionId === owner.sessionId && params.type === 'applied',
        ),
      ).toHaveLength(writes);
      expect(
        events.filter(
          ({ params }) =>
            params.taskId === taskId &&
            ['cancelled', 'failed', 'completed'].includes(params.type),
        ),
      ).toHaveLength(1);
      if (writes) {
        const restored = await call('checkpoint.restore', {
          sessionId: owner.sessionId,
          operationId: 'restore',
          expectedRevision: writes,
          checkpointId: taskId,
        });
        expect(restored.revision).toBe(writes + 1);
        expect(
          (
            await call('model.inspect', {
              sessionId: owner.sessionId,
              revision: writes + 1,
            })
          ).data,
        ).toMatchObject({ modelName: 'Owner' });
      }
    } finally {
      await close();
      rmSync(a, { recursive: true, force: true });
      rmSync(b, { recursive: true, force: true });
    }
  },
  15000,
);

it.skipIf(process.platform === 'win32')(
  'deduplicates offline ACP turns, replays progress and emits one terminal event per turn',
  async () => {
    const root = mkdtempSync(resolve(tmpdir(), 'p6-offline-'));
    const { call, events, close } = start(
      undefined,
      resolve(import.meta.dirname, 'fixtures/offline.mjs'),
    );
    try {
      await call('initialize', { version: VERSION });
      const { sessionId } = await call('workspace.create', {
        root,
        name: 'Offline',
      });
      for (const method of ['agent.start', 'agent.reply'] as const) {
        const args = {
          sessionId,
          operationId: method,
          taskId: method,
          expectedRevision: 0,
          ...(method === 'agent.start'
            ? { prompt: 'test' }
            : { message: 'again' }),
        };
        const first = await call(method, args);
        expect(await call(method, args)).toEqual(first);
        await expect
          .poll(
            async () => {
              await call('workspace.snapshot', { sessionId });
              return events
                .filter(
                  (e) =>
                    e.params.taskId === method &&
                    ['completed', 'failed', 'cancelled'].includes(
                      e.params.type,
                    ),
                )
                .map((e) => e.params.type);
            },
            { timeout: 8000 },
          )
          .toEqual(['completed']);
      }
      await call('agent.start', {
        sessionId,
        taskId: 'provider-stop',
        operationId: 'provider-stop',
        expectedRevision: 0,
        prompt: 'provider cancels',
      });
      await expect
        .poll(() =>
          events.flatMap(({ params }) =>
            params.taskId === 'provider-stop' && params.type !== 'progress'
              ? [params.type]
              : [],
          ),
        )
        .toEqual(['cancelled']);
      const replay = await call('events.resume', { sessionId, after: 0 });
      expect(replay.events).toEqual(events);
      expect(JSON.stringify(events)).toContain('本机离线测试');
    } finally {
      await close();
      rmSync(root, { recursive: true, force: true });
    }
  },
  30000,
);
