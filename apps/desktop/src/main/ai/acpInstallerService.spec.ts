import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { c as createTar } from 'tar';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AcpInstallerService } from './acpInstallerService';
import type { RegistryEntry } from './acpRegistrySchema';

const zip = Buffer.from(
  'UEsDBBQAAAAAAKS7h13uQOUFBwAAAAcAAAAFAAAAYWdlbnRmaXh0dXJlUEsBAhQDFAAAAAAApLuHXe5A5QUHAAAABwAAAAUAAAAAAAAAAAAAAIABAAAAAGFnZW50UEsFBgAAAAABAAEAMwAAACoAAAAAAA==',
  'base64',
);
const invalidZip = Buffer.from(
  'UEsDBBQAAAAAAKS7h13uQOUFBwAAAAcAAAAKAAAALi4vb3V0c2lkZWZpeHR1cmVQSwECFAMUAAAAAACku4dd7kDlBQcAAAAHAAAACgAAAAAAAAAAAAAAgAEAAAAALi4vb3V0c2lkZVBLBQYAAAAAAQABADgAAAAvAAAAAAA=',
  'base64',
);
const target = 'linux-x86_64';
const sha256 = (bytes: Buffer) =>
  createHash('sha256').update(bytes).digest('hex');
const fixture = (
  bytes: Buffer,
  version = '1.0.0',
  name = 'agent.zip',
): RegistryEntry => ({
  id: 'test-agent',
  name: 'Test Agent',
  version,
  distribution: {
    binary: {
      [target]: {
        archive: `https://releases.example.test/${name}`,
        sha256: sha256(bytes),
        cmd: './agent',
        args: ['--acp'],
      },
    },
  },
});
const response = (bytes: Buffer) =>
  new Response(new Uint8Array(bytes), {
    headers: { 'content-length': String(bytes.length) },
  });
let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'acp-install-'));
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe('ACP managed installer', () => {
  it('streams ZIP and tar.gz, publishes progress, upgrades and uninstalls', async () => {
    await writeFile(path.join(root, 'agent'), 'second version');
    const archive = path.join(root, 'fixture.tgz');
    await createTar({ file: archive, gzip: true, cwd: root }, ['agent']);
    const tar = await readFile(archive);
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response(zip))
      .mockResolvedValueOnce(response(tar));
    const installer = new AcpInstallerService(root, fetcher, target);
    const phases: string[] = [];
    installer.onProgress(({ phase }) => phases.push(phase));
    const entry = fixture(zip);
    await installer.install(entry);
    const first = (await installer.readInstalled())[entry.id];
    const firstCommand = await installer.installedCommand(entry.id, first);
    expect(await readFile(firstCommand!, 'utf8')).toBe('fixture');
    expect(phases).toEqual(
      expect.arrayContaining([
        'downloading',
        'verifying',
        'extracting',
        'done',
      ]),
    );
    await installer.install(fixture(tar, '2.0.0', 'agent.tgz'));
    const upgraded = (await installer.readInstalled())[entry.id];
    const command = await installer.installedCommand(entry.id, upgraded);
    expect(await readFile(command!, 'utf8')).toBe('second version');
    await expect(readFile(firstCommand!)).rejects.toMatchObject({
      code: 'ENOENT',
    });
    await installer.uninstall(entry.id);
    expect(await installer.readInstalled()).toEqual({});
    expect(await readdir(path.join(root, 'acp-agents'))).toEqual([
      'installed.json',
    ]);
  });

  it('rejects concurrent changes, invalid hashes and unsafe archive paths without replacing the installed version', async () => {
    let finish: (value: Response) => void = () => undefined;
    const pending = new Promise<Response>((resolve) => {
      finish = resolve;
    });
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(() => pending)
      .mockResolvedValueOnce(response(zip))
      .mockResolvedValueOnce(response(invalidZip));
    const installer = new AcpInstallerService(root, fetcher, target);
    const entry = fixture(zip);
    const install = installer.install(entry);
    await expect(installer.install(entry)).rejects.toThrow('正在进行');
    await expect(installer.uninstall(entry.id)).rejects.toThrow('正在进行');
    finish(response(zip));
    await install;
    await expect(
      installer.install(fixture(invalidZip, '2.0.0')),
    ).rejects.toThrow('SHA-256');
    await expect(
      installer.install(fixture(invalidZip, '2.0.0')),
    ).rejects.toThrow('解压');
    expect((await installer.readInstalled())[entry.id].version).toBe('1.0.0');
    expect(await readdir(path.join(root, 'acp-agents'))).toEqual([
      'installed.json',
      entry.id,
    ]);
  });

  it('never downloads an unverified binary or follows an HTTP release redirect', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: 'http://insecure.test/agent.zip' },
      }),
    );
    const installer = new AcpInstallerService(root, fetcher, target);
    const entry = fixture(zip);
    const { sha256: digest, ...unsigned } = entry.distribution.binary![target];
    expect(digest).toBeDefined();
    await expect(
      installer.install({
        ...entry,
        distribution: { binary: { [target]: unsigned } },
      }),
    ).rejects.toThrow('可校验');
    expect(fetcher).not.toHaveBeenCalled();
    await expect(installer.install(entry)).rejects.toThrow();
    expect(fetcher).toHaveBeenCalledOnce();
    expect(await installer.readInstalled()).toEqual({});
  });
});
