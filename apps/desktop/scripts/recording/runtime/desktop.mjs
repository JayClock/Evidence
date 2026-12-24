import { spawn } from 'node:child_process';
import { constants } from 'node:fs';
import { cp } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { chromium } from 'playwright-core';
import pkg from '../../../package.json' with { type: 'json' };
import { root, treeDigest, withRecordingTemp } from './workspace.mjs';

export const checkBuild =
  process.env.EVIDENCE_DEMO_CHECK_BUILD ||
  path.join(
    root,
    'apps/desktop/out/check',
    pkg.productName + '-' + process.platform + '-' + process.arch,
  );
const mac = process.platform === 'darwin';
const executable = mac
  ? path.join(
      pkg.productName + '.app',
      'Contents',
      'MacOS',
      'evidence-modeling',
    )
  : process.platform === 'win32'
    ? 'evidence-modeling.exe'
    : 'evidence-modeling';

export function isolatedEnvironment(temp, source = process.env) {
  const env = {
    HOME: temp,
    EVIDENCE_WORKSPACE_PARENT: temp,
    USERPROFILE: temp,
    APPDATA: temp,
    LOCALAPPDATA: temp,
    XDG_CONFIG_HOME: temp,
    EVIDENCE_DISABLE_AUTO_UPDATE: '1',
  };
  for (const key of [
    'PATH',
    'SystemRoot',
    'LANG',
    'DISPLAY',
    'WAYLAND_DISPLAY',
    'XDG_RUNTIME_DIR',
    'XAUTHORITY',
  ])
    if (source[key]) env[key] = source[key];
  if (process.platform !== 'win32') env.SHELL = '/bin/sh';
  return env;
}

async function deadline(promise, ms, message) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function ready(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
}

export async function openEditor(dashboard, workspace) {
  const [page] = await Promise.all([
    dashboard.context().waitForEvent('page', { timeout: 30000 }),
    dashboard
      .evaluate(
        (root) => window.evidenceAPI.projects.openEditorWindow(root),
        workspace,
      )
      .catch((error) => {
        // Opening an editor can close its launcher before the IPC promise resolves.
        if (!dashboard.isClosed()) throw error;
      }),
  ]);
  await page
    .getByRole('region', { name: '业务故事', exact: true })
    .waitFor({ timeout: 30000 });
  await ready(page);
  return page;
}

export function withDesktop(signal, run, signer, temp) {
  const launch = (directory) => runDesktop(signal, run, signer, directory);
  return temp ? launch(temp) : withRecordingTemp(launch);
}

async function runDesktop(signal, run, signer, temp) {
  signal.throwIfAborted();
  const bundle = path.join(temp, 'installed');
  let gui, closed, browser;
  const terminate = () => {
    if (gui && gui.exitCode === null && gui.signalCode === null)
      gui.kill('SIGKILL');
  };
  signal.addEventListener('abort', terminate, { once: true });
  try {
    await cp(checkBuild, bundle, {
      recursive: true,
      verbatimSymlinks: true,
      mode: constants.COPYFILE_FICLONE,
    });
    const appDigest = await treeDigest(bundle, signal);
    signal.throwIfAborted();
    const env = isolatedEnvironment(temp);
    if (signer) {
      env.EVIDENCE_ACCEPTANCE_AUTH_PROFILES = JSON.stringify(await signer());
      env.EVIDENCE_ACCEPTANCE_ALLOW_LOOPBACK = '1';
    }
    gui = spawn(
      path.join(bundle, executable),
      [
        '--remote-debugging-address=127.0.0.1',
        '--remote-debugging-port=0',
        ...(process.platform === 'linux' && process.env.CI
          ? ['--no-sandbox']
          : []),
        mac ? '--use-mock-keychain' : '--password-store=basic',
        '--user-data-dir=' + path.join(temp, 'profile'),
      ],
      {
        cwd: temp,
        env,
        stdio: ['ignore', 'ignore', 'pipe'],
      },
    );
    closed = new Promise((resolve) => gui.once('close', resolve));
    const listening = new Promise((resolve, reject) => {
      gui.once('error', reject);
      gui.once('exit', (code) =>
        reject(new Error('Check build exited before connection: ' + code)),
      );
      createInterface({ input: gui.stderr }).on('line', (line) => {
        const match = line.match(
          /DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/\S+)/,
        );
        if (match) resolve(match[1]);
      });
    });
    browser = await chromium.connectOverCDP(
      await deadline(listening, 30000, 'Check build startup timed out'),
    );
    const [context] = browser.contexts();
    context.setDefaultTimeout(10000);
    const dashboard =
      context.pages()[0] ?? (await context.waitForEvent('page'));
    await dashboard.waitForURL('evidence://app/index.html#/dashboard');
    await dashboard.getByText('v' + pkg.version + ' · 履约建模法').waitFor();
    await ready(dashboard);
    return await run({ dashboard, temp, appDigest, appVersion: pkg.version });
  } finally {
    signal.removeEventListener('abort', terminate);
    if (browser?.isConnected()) {
      await deadline(
        (async () => {
          const cdp = await browser.newBrowserCDPSession();
          await cdp.send('Browser.close');
          await closed;
        })(),
        5000,
        'Check build shutdown timed out',
      ).catch(terminate);
    }
    terminate();
    await closed;
  }
}
