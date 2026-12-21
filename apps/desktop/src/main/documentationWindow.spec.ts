import { EventEmitter } from 'node:events';
import { BrowserWindow } from 'electron';
import { expect, it, vi } from 'vitest';
import { openDocumentationWindow } from './documentationWindow';

const controls = vi.hoisted(() => ({
  protocol:
    vi.fn<(scheme: string, handler: (request: Request) => Response) => void>(),
  intercept:
    vi.fn<
      (
        listener: (
          request: { url: string; method: string },
          done: (result: { cancel: boolean }) => void,
        ) => void,
      ) => void
    >(),
  load: vi.fn<(url: string) => Promise<void>>().mockResolvedValue(undefined),
  show: vi.fn(),
  openHandler: vi.fn<(handler: () => { action: string }) => void>(),
  windows: [] as { window: EventEmitter; options: Record<string, unknown> }[],
}));

vi.mock('electron', () => {
  const isolated = Object.assign(new EventEmitter(), {
    protocol: {
      isProtocolHandled: () => controls.protocol.mock.calls.length > 0,
      handle: controls.protocol,
    },
    webRequest: { onBeforeRequest: controls.intercept },
    setPermissionCheckHandler: vi.fn(),
    setPermissionRequestHandler: vi.fn(),
  });
  return {
    session: { fromPartition: () => isolated },
    BrowserWindow: class extends EventEmitter {
      constructor(options: Record<string, unknown>) {
        super();
        controls.windows.push({ window: this, options });
      }
      webContents = Object.assign(new EventEmitter(), {
        setWindowOpenHandler: controls.openHandler,
      });
      loadURL = controls.load;
      show = controls.show;
      isDestroyed = () => false;
    },
  };
});

it('serves just the captured publication in a separate sandbox and releases it on close', async () => {
  const parent = new BrowserWindow({});
  await openDocumentationWindow({
    parent,
    files: new Map([
      ['index.html', Buffer.from('<main>published</main>')],
      ['secret.html', Buffer.from('unexpected file')],
    ]),
    operationId: 'read-order',
    matchesCurrentModel: false,
  });
  const [entry] = controls.load.mock.calls[0]!;
  const { window, options } = controls.windows[1]!;
  expect(options.title).toContain('与当前模型不同');
  expect(options.webPreferences).toMatchObject({
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
  });
  expect(options.webPreferences).not.toHaveProperty('preload');
  expect(new URL(entry).searchParams.get('operation')).toBe('read-order');
  const [, serve] = controls.protocol.mock.calls[0]!;
  const response = serve(new Request(entry));
  expect(await response.text()).toBe('<main>published</main>');
  expect(response.headers.get('content-security-policy')).toContain(
    "connect-src 'none'",
  );
  expect(serve(new Request(new URL('secret.html', entry))).status).toBe(404);
  const [intercept] = controls.intercept.mock.calls[0]!;
  const done = vi.fn();
  intercept({ url: entry, method: 'GET' }, done);
  intercept({ url: entry, method: 'POST' }, done);
  intercept({ url: 'https://example.invalid/', method: 'GET' }, done);
  expect(done.mock.calls).toEqual([
    [{ cancel: false }],
    [{ cancel: true }],
    [{ cancel: true }],
  ]);
  expect(controls.openHandler.mock.calls[0]?.[0]()).toEqual({ action: 'deny' });
  window.emit('closed');
  expect(serve(new Request(entry)).status).toBe(404);
});
