import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { startEvidenceMcpHttp } from '@evidence/mcp/bridge';
import {
  startDesktopMcpBridge,
  type DesktopMcpBridgeOptions,
} from './desktopMcpBridge.js';

let home: string;
vi.mock('node:os', async (original) => ({
  ...(await original<typeof import('node:os')>()),
  homedir: () => home,
}));
vi.mock('@evidence/mcp/bridge', async (original) => ({
  ...(await original<typeof import('@evidence/mcp/bridge')>()),
  startEvidenceMcpHttp: vi.fn(),
}));
const close = vi.fn(async () => undefined);
const ipc = {
  handle: vi.fn(),
  on: vi.fn(),
  removeHandler: vi.fn(),
  removeListener: vi.fn(),
};
const send = vi.fn();
const owner = { isDestroyed: () => false, send };
const publishStatus = vi.fn();
const authorize = vi.fn(async () => true);
const start = (options: Partial<DesktopMcpBridgeOptions> = {}) =>
  startDesktopMcpBridge({
    ipcMain: ipc as unknown as DesktopMcpBridgeOptions['ipcMain'],
    getActiveContents: () => owner as never,
    readSession: async () => undefined,
    commitOperator: async () => {
      throw Error('unexpected write');
    },
    publishStatus,
    authorize,
    platform: 'darwin',
    backupDirectory: path.join(home, 'backups'),
    cliEntry: 'cli.js',
    executablePath: 'electron',
    legacyEntry: 'legacy.js',
    ...options,
  });
beforeEach(async () => {
  vi.clearAllMocks();
  home = await mkdtemp(path.join(tmpdir(), 'bridge-'));
  vi.mocked(startEvidenceMcpHttp).mockResolvedValue({
    endpoint: 'http://127.0.0.1:1234/mcp',
    token: 'a'.repeat(43),
    close,
  });
});
afterEach(() => rm(home, { recursive: true, force: true }));
it('unwinds partial IPC setup and closes the listener when startup fails', async () => {
  ipc.handle.mockImplementationOnce(() => {
    throw Error('occupied');
  });
  await expect(start()).rejects.toThrow('occupied');
  expect(ipc.removeListener).toHaveBeenCalledOnce();
  expect(ipc.removeHandler).not.toHaveBeenCalled();
  expect(close).toHaveBeenCalledOnce();
});
it('closes HTTP if the initial status cannot be delivered', async () => {
  await expect(
    start({
      publishStatus: () => {
        throw Error('lost window');
      },
    }),
  ).rejects.toThrow('lost window');
  expect(close).toHaveBeenCalledOnce();
});
it('ignores a foreign reply and rejects a pending screenshot before releasing HTTP once', async () => {
  const bridge = await start();
  const [{ handleRequest }] = vi.mocked(startEvidenceMcpHttp).mock.calls[0]!;
  const pending = handleRequest({ method: 'get_canvas_screenshot' }, {});
  const [, request] = send.mock.calls[0]!;
  ipc.on.mock.calls[0]![1](
    { sender: {} },
    { requestId: request.requestId, success: true, result: null },
  );
  const rejected = expect(pending).rejects.toThrow('已关闭');
  await Promise.all([bridge.dispose(), bridge.dispose(), rejected]);
  expect(close).toHaveBeenCalledOnce();
  expect(ipc.removeHandler).toHaveBeenCalledOnce();
  expect(ipc.removeListener).toHaveBeenCalledBefore(close);
});
it('leaves clients untouched on ordinary startup and tracks partial registration and restore', async () => {
  const cursor = path.join(home, '.cursor', 'mcp.json');
  const claude = path.join(
    home,
    'Library',
    'Application Support',
    'Claude',
    'claude_desktop_config.json',
  );
  for (const file of [cursor, claude])
    await mkdir(path.dirname(file), { recursive: true });
  await writeFile(cursor, '{}');
  await writeFile(claude, '{');
  const bridge = await start();
  try {
    expect(authorize).not.toHaveBeenCalled();
    expect(await readFile(cursor, 'utf8')).toBe('{}');
    authorize.mockResolvedValueOnce(false);
    expect((await bridge.register()).skipped).toEqual(['Cursor']);
    expect(await bridge.register()).toMatchObject({
      updated: ['Cursor'],
      failed: [{ client: 'Claude Desktop' }],
    });
    expect(publishStatus).toHaveBeenLastCalledWith(
      expect.objectContaining({ registeredClients: ['Cursor'] }),
    );
    expect(await bridge.restore()).toEqual([
      { client: 'Cursor', status: 'restored' },
      { client: 'Claude Desktop', status: 'failed' },
    ]);
    expect(publishStatus).toHaveBeenLastCalledWith(
      expect.objectContaining({ registeredClients: [] }),
    );
    expect(await readFile(claude, 'utf8')).toBe('{');
  } finally {
    await bridge.dispose();
  }
});
it('uses isolated startup authorization only once and asks again for menu requests', async () => {
  await mkdir(path.join(home, '.cursor'));
  const initial = vi.fn(async () => false);
  const bridge = await start({ authorizeInitialRegistration: initial });
  try {
    await bridge.register();
    expect(initial).toHaveBeenCalledOnce();
    expect(authorize).toHaveBeenCalledOnce();
  } finally {
    await bridge.dispose();
  }
});
