import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { app, clipboard, dialog, shell, type BaseWindow } from 'electron';
import { z } from 'zod';

const productName = 'Evidence Modeling';
const releaseNotes = 'https://github.com/evidence-modeling/Evidence/releases';
const hostInfo = z.object({
  version: z.string().min(1),
  protocol: z.object({
    major: z.int().nonnegative(),
    minor: z.int().nonnegative(),
  }),
  buildId: z.string().regex(/^[a-f0-9]{64}$/),
});

async function readHostInfo(cliDirectory: string) {
  let manifest: unknown;
  try {
    manifest = JSON.parse(
      await readFile(path.join(cliDirectory, 'dist', 'host.json'), 'utf8'),
    );
  } catch {
    // About must still report the desktop version if the bundled host is damaged.
    return undefined;
  }
  return hostInfo.safeParse(manifest).data;
}

export async function showDesktopAbout(
  cliDirectory: string,
  window?: BaseWindow,
): Promise<void> {
  const host = await readHostInfo(cliDirectory);
  const unavailable = '不可用';
  const detail = [
    `桌面应用：${app.getVersion()}（${app.isPackaged ? '打包构建' : '本地开发构建'}）`,
    `内置 Evidence CLI：${host?.version ?? unavailable}`,
    `通信协议：${host ? `${host.protocol.major}.${host.protocol.minor}` : unavailable}`,
    `CLI 构建标识 (buildId)：${host?.buildId ?? unavailable}`,
    `平台：${process.platform} ${process.arch}`,
  ].join('\n');
  const options: Electron.MessageBoxOptions = {
    title: `关于 ${productName}`,
    message: productName,
    detail,
    buttons: ['关闭', '复制诊断信息', '在线发行说明'],
    defaultId: 0,
    cancelId: 0,
    noLink: true,
  };
  const { response } = await (window && !window.isDestroyed()
    ? dialog.showMessageBox(window, options)
    : dialog.showMessageBox(options));
  if (response === 1) clipboard.writeText(`${productName}\n${detail}`);
  if (response === 2) await shell.openExternal(releaseNotes);
}
