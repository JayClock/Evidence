import { randomUUID } from 'node:crypto';
import { BrowserWindow, session } from 'electron';
import { offlineDocumentationPolicy } from '@evidence/desktop-native/projects';

const scheme = 'evidence';
const contentTypes: Record<string, string> = {
  'index.html': 'text/html; charset=utf-8',
  'reference.js': 'text/javascript; charset=utf-8',
  'scalar.js': 'text/javascript; charset=utf-8',
  'scalar.LICENSE.txt': 'text/plain; charset=utf-8',
};

const pages = new Map<string, ReadonlyMap<string, Buffer>>();

function resource(raw: string) {
  const url = new URL(raw);
  if (url.protocol !== `${scheme}:` || url.username || url.password) return;
  const name = url.pathname.slice(1);
  const type = contentTypes[name];
  if (typeof type !== 'string') return;
  const bytes = pages.get(url.host)?.get(name);
  return bytes ? { bytes, type } : undefined;
}

function documentationSession() {
  const isolated = session.fromPartition('offline-api-reference');
  if (isolated.protocol.isProtocolHandled(scheme)) return isolated;
  isolated.protocol.handle(scheme, (request) => {
    const asset = resource(request.url);
    if (!asset || request.method !== 'GET')
      return new Response(null, { status: 404 });
    return new Response(new Uint8Array(asset.bytes), {
      headers: {
        'Content-Type': asset.type,
        'Content-Security-Policy':
          offlineDocumentationPolicy + "; frame-ancestors 'none'",
        'X-Content-Type-Options': 'nosniff',
      },
    });
  });
  isolated.webRequest.onBeforeRequest(({ url, method }, done) =>
    done({ cancel: method !== 'GET' || !resource(url) }),
  );
  isolated.setPermissionCheckHandler(() => false);
  isolated.setPermissionRequestHandler((_contents, _permission, done) =>
    done(false),
  );
  isolated.on('will-download', (event) => event.preventDefault());
  return isolated;
}

export async function openDocumentationWindow({
  parent,
  files,
  operationId,
  matchesCurrentModel,
}: {
  parent: BrowserWindow;
  files: ReadonlyMap<string, Buffer>;
  operationId: string;
  matchesCurrentModel: boolean;
}) {
  const viewer = new BrowserWindow({
    parent,
    width: 1120,
    height: 820,
    show: false,
    autoHideMenuBar: true,
    title: matchesCurrentModel
      ? '已发布 API 文档'
      : '已发布 API 文档 · 与当前模型不同',
    webPreferences: {
      session: documentationSession(),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  const host = `docs-${randomUUID()}`;
  const entry = new URL(`${scheme}://${host}/index.html`);
  entry.searchParams.set('operation', operationId);
  if (!matchesCurrentModel) entry.searchParams.set('version', 'published');
  pages.set(host, files);
  viewer.once('closed', () => pages.delete(host));
  viewer.on('page-title-updated', (event) => event.preventDefault());
  viewer.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  viewer.webContents.on('will-navigate', (event) => event.preventDefault());
  viewer.webContents.on('will-redirect', (event) => event.preventDefault());
  viewer.webContents.on('will-attach-webview', (event) =>
    event.preventDefault(),
  );
  try {
    await viewer.loadURL(entry.href);
    if (!viewer.isDestroyed()) viewer.show();
  } catch (error) {
    if (!viewer.isDestroyed()) viewer.destroy();
    throw error;
  }
}
