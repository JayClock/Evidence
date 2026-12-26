import { realpathSync } from 'node:fs';
import path from 'node:path';

import { app, BrowserWindow, type WebContents } from 'electron';
import type { ProjectSourceHandoff } from '@evidence/desktop-contracts/projects';

const isMac = process.platform === 'darwin';
const WINDOW_CASCADE_OFFSET = 24;
const DASHBOARD_SIZE = { width: 1024, height: 680 };
const EDITOR_SIZE = { width: 1440, height: 900 };

let dashboardWindow: BrowserWindow | null = null;
let editorWindowOpenCount = 0;
const editorWindows = new Map<string, BrowserWindow>();
const initialPrompts = new WeakMap<WebContents, ProjectSourceHandoff>();

const getPreloadPath = (): string => path.join(__dirname, 'preload.js');
const developmentIcon = (filename: 'icon.png' | 'icon.ico'): string =>
  path.join(app.getAppPath(), 'build-assets', filename);

export const setDevelopmentDockIcon = (): void => {
  if (!app.isPackaged) app.dock?.setIcon(developmentIcon('icon.png'));
};

const getWindowIcon = (): string | undefined => {
  if (process.platform === 'linux') {
    return app.isPackaged
      ? path.join(process.resourcesPath, 'icon.png')
      : developmentIcon('icon.png');
  }
  if (process.platform === 'win32' && !app.isPackaged)
    return developmentIcon('icon.ico');
  return undefined;
};

const loadRendererRoute = (window: BrowserWindow, hash: string) =>
  window.loadURL(
    `${MAIN_WINDOW_VITE_DEV_SERVER_URL || 'evidence://app/index.html'}#${hash}`,
  );

const baseWindowOptions = (): Electron.BrowserWindowConstructorOptions => ({
  frame: false,
  titleBarStyle: 'hidden',
  trafficLightPosition: isMac ? { x: 20, y: 16 } : undefined,
  autoHideMenuBar: true,
  icon: getWindowIcon(),
  backgroundColor: isMac ? '#00000000' : '#f6f7f9',
  ...(isMac
    ? {
        vibrancy: 'sidebar' as const,
        visualEffectState: 'active' as const,
        transparent: true,
      }
    : {}),
  webPreferences: {
    preload: getPreloadPath(),
    contextIsolation: true,
    nodeIntegration: false,
  },
});

export const openOrFocusDashboardWindow = (): BrowserWindow => {
  if (dashboardWindow && !dashboardWindow.isDestroyed()) {
    if (dashboardWindow.isMinimized()) dashboardWindow.restore();
    dashboardWindow.focus();
    return dashboardWindow;
  }
  const window = new BrowserWindow({
    ...DASHBOARD_SIZE,
    minWidth: 900,
    minHeight: 600,
    ...baseWindowOptions(),
  });

  dashboardWindow = window;
  window.once('closed', () => {
    if (dashboardWindow === window) dashboardWindow = null;
  });
  void loadRendererRoute(window, '/dashboard').catch((error: unknown) => {
    console.error('[dashboard]', error);
    if (!window.isDestroyed()) window.destroy();
  });

  return window;
};

export function isDashboard(sender: WebContents) {
  return (
    !!dashboardWindow &&
    !dashboardWindow.isDestroyed() &&
    dashboardWindow.webContents === sender
  );
}
export function closeDashboardFor(sender: WebContents) {
  const window = dashboardWindow;
  if (window && !window.isDestroyed() && window.webContents === sender)
    window.close();
}

/**
 * Opens the model workspace for one project root, focusing the existing editor
 * window instead of stacking duplicates for the same tree.
 */
export const openEditorWindow = async (
  rootPath: string,
  initialPrompt?: string,
  startAiDraft?: boolean,
  guidedModeling?: ProjectSourceHandoff['guidedModeling'],
): Promise<BrowserWindow> => {
  // A symlink and its target must never open independent writers.
  try {
    rootPath = realpathSync(rootPath);
  } catch {
    rootPath = path.resolve(rootPath);
  }
  const existing = editorWindows.get(rootPath);

  if (existing !== undefined && !existing.isDestroyed()) {
    if (initialPrompt !== undefined)
      throw new Error('此工作区已在打开的工作台中，请关闭该窗口后重试。');
    if (existing.isMinimized()) existing.restore();
    existing.focus();

    return existing;
  }

  const offset = (editorWindowOpenCount % 8) * WINDOW_CASCADE_OFFSET;
  const window = new BrowserWindow({
    ...EDITOR_SIZE,
    minWidth: 1180,
    minHeight: 760,
    ...baseWindowOptions(),
    ...(offset === 0 ? {} : { x: undefined, y: undefined }),
  });
  window.webContents.on('before-input-event', (_event, input) => {
    const mod = isMac ? input.meta : input.control;
    const key = input.key.toLowerCase();
    // Model recheck, history and canvas reset also match native menu accelerators.
    // Give the renderer the event so it can resolve the focused surface.
    window.webContents.setIgnoreMenuShortcuts(
      mod &&
        !input.alt &&
        (key === 'z' ||
          (input.shift ? key === 'r' : key === '0' || key === 'y')),
    );
  });

  editorWindowOpenCount += 1;
  editorWindows.set(rootPath, window);
  if (initialPrompt !== undefined)
    initialPrompts.set(window.webContents, {
      initialPrompt,
      ...(startAiDraft !== undefined && { startAiDraft }),
      ...(guidedModeling && { guidedModeling }),
    });
  window.on('closed', () => {
    if (editorWindows.get(rootPath) === window) {
      editorWindows.delete(rootPath);
    }
  });
  try {
    await loadRendererRoute(
      window,
      `/editor?rootPath=${encodeURIComponent(rootPath)}`,
    );
  } catch (error) {
    if (!window.isDestroyed()) window.destroy();
    throw error;
  }

  return window;
};

export const takeEditorInitialPrompt = (contents: WebContents) => {
  const prompt = initialPrompts.get(contents);
  initialPrompts.delete(contents);
  return prompt;
};

/** Only the main-process window registry grants authority to write delivery files. */
export function ownsEditorProject(
  sender: WebContents,
  rootPath: string,
): boolean {
  if (sender.isDestroyed()) return false;
  for (const [root, window] of editorWindows) {
    if (
      !window.isDestroyed() &&
      window.webContents === sender &&
      path.resolve(root) === path.resolve(rootPath)
    )
      return true;
  }
  return false;
}

export const listEditorWindows = (): readonly BrowserWindow[] => [
  ...editorWindows.values(),
];

export function viewMenu(
  reload: (contents: WebContents, ignoreCache: boolean) => void,
): Electron.MenuItemConstructorOptions {
  const refresh = (ignoreCache: boolean) => {
    const window = BrowserWindow.getFocusedWindow();
    if (window) reload(window.webContents, ignoreCache);
  };
  return {
    role: 'viewMenu',
    submenu: [
      {
        label: '重新载入',
        accelerator: 'CommandOrControl+R',
        click: () => refresh(false),
      },
      {
        label: '强制重新载入',
        accelerator: 'CommandOrControl+Shift+R',
        click: () => refresh(true),
      },
      { role: 'toggleDevTools' },
      { type: 'separator' },
      { role: 'resetZoom' },
      { role: 'zoomIn' },
      { role: 'zoomOut' },
      { type: 'separator' },
      { role: 'togglefullscreen' },
    ],
  };
}
