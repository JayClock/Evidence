import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { showDesktopAbout } from './desktopAbout';

const electron = vi.hoisted(() => ({
  showMessageBox:
    vi.fn<
      (options: Electron.MessageBoxOptions) => Promise<{ response: number }>
    >(),
  writeText: vi.fn<(text: string) => void>(),
  openExternal: vi
    .fn<(url: string) => Promise<void>>()
    .mockResolvedValue(undefined),
}));
vi.mock('electron', () => ({
  app: { getVersion: () => '0.1.0-rc.3', isPackaged: false },
  clipboard: { writeText: electron.writeText },
  dialog: { showMessageBox: electron.showMessageBox },
  shell: { openExternal: electron.openExternal },
}));

const buildId = '0123456789abcdef'.repeat(4);
let directory: string;
beforeEach(async () => {
  vi.clearAllMocks();
  electron.showMessageBox.mockResolvedValue({ response: 0 });
  directory = await mkdtemp(path.join(tmpdir(), 'evidence-about-'));
});
afterEach(() => rm(directory, { recursive: true, force: true }));

async function writeHost(manifest: unknown) {
  await mkdir(path.join(directory, 'dist'));
  await writeFile(
    path.join(directory, 'dist', 'host.json'),
    JSON.stringify(manifest),
  );
}

it('shows and copies the bundled CLI identity independently of the desktop version', async () => {
  await writeHost({
    version: '0.1.0-rc.1',
    protocol: { major: 3, minor: 7 },
    files: { 'dist/cli.js': 'digest' },
    buildId,
  });
  electron.showMessageBox.mockResolvedValue({ response: 1 });

  await showDesktopAbout(directory);

  const { detail } = electron.showMessageBox.mock.calls[0]![0];
  expect(detail).toContain('桌面应用：0.1.0-rc.3（本地开发构建）');
  expect(detail).toContain('内置 Evidence CLI：0.1.0-rc.1');
  expect(detail).toContain('通信协议：3.7');
  expect(detail).toContain(`CLI 构建标识 (buildId)：${buildId}`);
  expect(electron.writeText).toHaveBeenCalledExactlyOnceWith(
    `Evidence Modeling\n${detail}`,
  );
  expect(electron.openExternal).not.toHaveBeenCalled();
});

it.each([
  ['missing', undefined],
  ['invalid', { version: 'untrustworthy', protocol: { major: 3 }, buildId }],
])(
  'keeps the desktop version useful when host metadata is %s',
  async (_case, manifest) => {
    if (manifest) await writeHost(manifest);
    await showDesktopAbout(directory);

    const { detail } = electron.showMessageBox.mock.calls[0]![0];
    expect(detail).toContain('桌面应用：0.1.0-rc.3');
    expect(detail).toContain('内置 Evidence CLI：不可用');
    expect(detail).toContain('通信协议：不可用');
    expect(detail).toContain('CLI 构建标识 (buildId)：不可用');
    expect(detail).not.toContain(directory);
    expect(electron.writeText).not.toHaveBeenCalled();
    expect(electron.openExternal).not.toHaveBeenCalled();
  },
);

it('opens the public release notes in the browser only on request', async () => {
  electron.showMessageBox.mockResolvedValue({ response: 2 });

  await showDesktopAbout(directory);

  expect(electron.openExternal).toHaveBeenCalledExactlyOnceWith(
    'https://github.com/evidence-modeling/Evidence/releases',
  );
  expect(electron.writeText).not.toHaveBeenCalled();
});
