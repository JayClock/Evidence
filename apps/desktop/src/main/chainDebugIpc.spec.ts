import { EventEmitter } from 'node:events';
import type { WebContents } from 'electron';
import { afterEach, expect, it, vi } from 'vitest';
import { createEmptyDomainModel } from '@evidence/schema';
import { CHAIN_DEBUG_IPC_CHANNELS as channels } from '@evidence/desktop-contracts/ipc';
import { registerChainDebugIpc } from './chainDebugIpc';

const mocks = vi.hoisted(() => ({
  handlers: new Map<string, (event: unknown, input: unknown) => unknown>(),
  start: vi.fn(),
}));
vi.mock('electron', () => ({
  ipcMain: {
    handle: (
      name: string,
      handler: (event: unknown, input: unknown) => unknown,
    ) => mocks.handlers.set(name, handler),
    removeHandler: (name: string) => mocks.handlers.delete(name),
  },
}));
vi.mock('@evidence/desktop-services', () => ({
  startChainDebug: mocks.start,
}));
const contents = () =>
  Object.assign(new EventEmitter(), { isDestroyed: () => false });
const request = (id: string) => ({
  id,
  rootPath: '/models/p',
  flowId: 'payment',
  target: { mode: 'stub' },
  document: createEmptyDomainModel(),
});
const send = async (
  channel: string,
  sender: ReturnType<typeof contents>,
  input: unknown,
) => mocks.handlers.get(channel)!({ sender }, input);
let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  vi.resetAllMocks();
});

it('registers only live session channels', () => {
  dispose = registerChainDebugIpc(() => true);
  expect([...mocks.handlers.keys()].sort()).toEqual(
    [
      channels.startSession,
      channels.invoke,
      channels.resetSession,
      channels.stopSession,
    ].sort(),
  );
});

const resetFixture = async () => {
  const owner = contents();
  const id = crypto.randomUUID();
  const snapshot = { flowId: 'payment', steps: [], caseReceipts: {} };
  const reset = vi.fn(async () => snapshot);
  const start = vi.fn(() => ({ ...snapshot, caseReceipts: { old: {} } }));
  let ownsProject = true;
  dispose = registerChainDebugIpc(() => ownsProject);
  mocks.start.mockResolvedValue({ close: vi.fn(), snapshot: start, reset });
  await send(channels.startSession, owner, request(id));
  return { owner, id, snapshot, reset, revoke: () => (ownsProject = false) };
};

it('resets the live session and returns its cleared snapshot', async () => {
  const { owner, id, snapshot, reset } = await resetFixture();
  await expect(send(channels.resetSession, owner, id)).resolves.toEqual(
    snapshot,
  );
  expect(reset).toHaveBeenCalledOnce();
  expect(mocks.start).toHaveBeenCalledOnce();
});

it('rejects reset from another window or a window that no longer owns the project', async () => {
  const { owner, id, reset, revoke } = await resetFixture();
  await expect(send(channels.resetSession, contents(), id)).rejects.toThrow(
    '已失效',
  );
  revoke();
  await expect(send(channels.resetSession, owner, id)).rejects.toThrow(
    '已失效',
  );
  expect(reset).not.toHaveBeenCalled();
});

it('validates the reset id and rejects an expired session', async () => {
  const { owner, id, reset } = await resetFixture();
  await expect(send(channels.resetSession, owner, 'invalid')).rejects.toThrow();
  await send(channels.stopSession, owner, id);
  await expect(send(channels.resetSession, owner, id)).rejects.toThrow(
    '已失效',
  );
  expect(reset).not.toHaveBeenCalled();
});

it('reclaims a pending session after the window exits and rejects other windows', async () => {
  const owner = contents();
  const stranger = contents();
  dispose = registerChainDebugIpc(
    (sender, root) =>
      sender === (owner as unknown as WebContents) && root === '/models/p',
  );
  const id = crypto.randomUUID();
  const input = request(id);
  await expect(send(channels.startSession, stranger, input)).rejects.toThrow(
    '未打开',
  );
  await expect(
    send(channels.startSession, owner, {
      ...input,
      target: { mode: 'stub', baseUrl: 'unexpected' },
    }),
  ).rejects.toThrow();
  let resolveStart: (session: unknown) => void = () => undefined;
  const late = new Promise<unknown>((resolve) => {
    resolveStart = resolve;
  });
  mocks.start.mockReturnValue(late);
  const pending = send(channels.startSession, owner, input);
  await vi.waitFor(() => expect(mocks.start).toHaveBeenCalledTimes(1));
  owner.emit('destroyed');
  expect(mocks.start.mock.calls[0]?.[1].aborted).toBe(true);
  const close = vi.fn();
  resolveStart({ close });
  await expect(pending).rejects.toThrow('已失效');
  expect(close).toHaveBeenCalledTimes(1);
});

it('cannot invoke or stop another window session and ignores cleanup for an older id', async () => {
  const owner = contents();
  const stranger = contents();
  dispose = registerChainDebugIpc(() => true);
  const first = crypto.randomUUID();
  const second = crypto.randomUUID();
  const old = { close: vi.fn(), snapshot: () => ({ flowId: 'old' }) };
  const live = {
    close: vi.fn(),
    snapshot: () => ({ flowId: 'live' }),
    invoke: vi.fn(),
  };
  mocks.start.mockResolvedValueOnce(old).mockResolvedValueOnce(live);
  await send(channels.startSession, owner, request(first));
  await expect(
    send(channels.startSession, owner, request(second)),
  ).resolves.toEqual({ flowId: 'live' });
  expect(old.close).toHaveBeenCalledTimes(1);
  await send(channels.stopSession, owner, first);
  await send(channels.stopSession, stranger, second);
  await expect(
    send(channels.invoke, stranger, { id: second, stepRef: 'payment#sign' }),
  ).rejects.toThrow('已失效');
  await send(channels.invoke, owner, { id: second, stepRef: 'payment#sign' });
  expect(live.invoke).toHaveBeenCalledWith({ stepRef: 'payment#sign' });
  expect(live.close).not.toHaveBeenCalled();
  owner.emit('render-process-gone');
  expect(live.close).toHaveBeenCalledTimes(1);
});
