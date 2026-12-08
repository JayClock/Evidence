import { createHash, randomUUID } from 'node:crypto';
import { constants, createWriteStream } from 'node:fs';
import {
  access,
  chmod,
  lstat,
  mkdir,
  realpath,
  rename,
  rm,
} from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import extractZip from 'extract-zip';
import { x as extractTar } from 'tar';
import { openPromise as openZip } from 'yauzl';
import type { AcpInstallProgress } from '@evidence-poc/desktop-contracts/aiConfig';
import { acpDownloadClient } from './acpDownloadClient';
import {
  installedAgentsSchema,
  registryEntrySchema,
  registryAgentId,
  registryTarget,
  safeArchivePath,
  type InstalledAgents,
  type RegistryEntry,
} from './acpRegistrySchema';
import { createLocalConfig } from '@evidence-poc/desktop-services';

const maxArchiveBytes = 512 * 1024 * 1024;
const maxExtractedBytes = 2 * 1024 * 1024 * 1024;
export class AcpInstallError extends Error {}

function archiveFormat(url: string): 'tar' | 'zip' | undefined {
  const pathname = new URL(url).pathname;
  if (/\.zip$/i.test(pathname)) return 'zip';
  if (/\.(?:tar\.gz|tgz)$/i.test(pathname)) return 'tar';
  return undefined;
}

export function managedDistribution(
  entry: RegistryEntry,
  target = registryTarget(),
) {
  const binary = target ? entry.distribution.binary?.[target] : undefined;
  const format = binary && archiveFormat(binary.archive);
  if (
    target &&
    format &&
    binary?.sha256 &&
    (target.startsWith('windows-') ? /\.(?:exe|com)$/i.test(binary.cmd) : true)
  ) {
    return { ...binary, sha256: binary.sha256, target, format };
  }
  return undefined;
}

const exists = (file: string) =>
  lstat(file).then(
    () => true,
    (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return false;
      throw error;
    },
  );
const clean = (file: string) =>
  rm(file, { recursive: true, force: true }).catch(() => {
    console.warn('[ACP Installer] 无法清理托管目录。');
  });
const moveAside = async (source: string, destination: string) => {
  if (!(await exists(source))) return false;
  await rename(source, destination);
  return true;
};

async function executable(dir: string, cmd: string) {
  const entry = path.join(dir, cmd);
  const relative = path.relative(dir, await realpath(entry));
  if (
    !relative ||
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative) ||
    !(await lstat(entry)).isFile()
  ) {
    throw new AcpInstallError('安装包不包含有效的启动文件。');
  }
  return entry;
}

async function extract(file: string, dir: string, format: 'tar' | 'zip') {
  let bytes = 0;
  let files = 0;
  const check = (name: string, size: number, regular: boolean) => {
    bytes += size;
    if (
      !regular ||
      !safeArchivePath(name) ||
      !Number.isSafeInteger(size) ||
      size < 0 ||
      bytes > maxExtractedBytes ||
      ++files > 50_000
    ) {
      throw new AcpInstallError('安装包包含不安全的路径、链接或过大的内容。');
    }
  };
  if (format === 'zip') {
    // extract-zip invokes its onEntry hook after creating the parent directory.
    // Check all names (including Windows aliases) and types before any writes.
    const zip = await openZip(file, { strictFileNames: true });
    try {
      for await (const entry of zip.eachEntry()) {
        const type = (entry.externalFileAttributes >>> 16) & 0o170000;
        check(
          entry.fileName,
          entry.uncompressedSize,
          [0, 0o100000, 0o040000].includes(type),
        );
      }
    } finally {
      zip.close();
    }
    await extractZip(file, { dir });
  } else {
    // Reject links and special files outright; never extract with preservePaths.
    let invalid: unknown;
    await extractTar({
      file,
      cwd: dir,
      preservePaths: false,
      strict: true,
      filter(name, entry) {
        try {
          check(
            name,
            entry.size,
            ['File', 'OldFile', 'Directory'].includes(entry.type),
          );
          return !invalid;
        } catch (error) {
          invalid = error;
          return false;
        }
      },
    });
    if (invalid) throw invalid;
  }
}

export class AcpInstallerService {
  private readonly root: string;
  private readonly manifest;
  private readonly inFlight = new Set<string>();
  private queue: Promise<unknown> = Promise.resolve();
  private readonly listeners = new Set<
    (progress: AcpInstallProgress) => void
  >();

  constructor(
    agentDir: string,
    private readonly fetcher = fetch,
    readonly target = registryTarget(),
  ) {
    this.root = path.resolve(agentDir, 'acp-agents');
    this.manifest = createLocalConfig(
      path.join(this.root, 'installed.json'),
      installedAgentsSchema,
      {},
    );
  }

  onProgress(listener: (progress: AcpInstallProgress) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private progress(
    agentId: string,
    update: Omit<AcpInstallProgress, 'agentId'>,
  ) {
    for (const listener of this.listeners) listener({ agentId, ...update });
  }

  async readInstalled(): Promise<InstalledAgents> {
    return this.manifest.read();
  }

  async installedCommand(id: string, installed: InstalledAgents[string]) {
    if (installed.target !== this.target) return undefined;
    try {
      const root = await realpath(this.root);
      const dir = path.join(root, id, installed.version);
      if ((await realpath(dir)) !== dir) return undefined;
      const command = await executable(dir, installed.cmd);
      await access(command, constants.X_OK);
      return command;
    } catch {
      return undefined;
    }
  }

  private async exclusive<T>(id: string, action: () => Promise<T>) {
    if (this.inFlight.has(id))
      throw new AcpInstallError('该助手已有安装或卸载操作正在进行。');
    this.inFlight.add(id);
    try {
      return await action();
    } finally {
      this.inFlight.delete(id);
    }
  }

  private serialize<T>(commit: () => Promise<T>) {
    const work = this.queue.then(commit);
    this.queue = work.catch(() => undefined);
    return work;
  }

  private async download(agentId: string, archive: string, file: string) {
    this.progress(agentId, { phase: 'downloading', receivedBytes: 0 });
    const signal = AbortSignal.timeout(120_000);
    const response = await acpDownloadClient(archive, {
      fetch: this.fetcher,
      signal,
    });
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new AcpInstallError('无法下载安装包，请检查网络。');
    }
    const length = Number(response.headers.get('content-length'));
    if (length > maxArchiveBytes) {
      await response.body.cancel();
      throw new AcpInstallError('安装包超过 512 MB 限制。');
    }
    const totalBytes =
      length > 0 && Number.isSafeInteger(length) ? length : undefined;
    const hash = createHash('sha256');
    let receivedBytes = 0;
    let last = 0;
    const report = () =>
      this.progress(agentId, {
        phase: 'downloading',
        receivedBytes,
        totalBytes,
      });
    await pipeline(
      response.body,
      async function* (chunks) {
        for await (const chunk of chunks) {
          receivedBytes += chunk.byteLength;
          if (receivedBytes > maxArchiveBytes)
            throw new AcpInstallError('安装包超过 512 MB 限制。');
          hash.update(chunk);
          if (Date.now() - last >= 100) {
            last = Date.now();
            report();
          }
          yield chunk;
        }
      },
      createWriteStream(file, { mode: 0o600, flags: 'wx' }),
      { signal },
    );
    report();
    return hash.digest('hex');
  }

  async install(input: RegistryEntry) {
    const entry = registryEntrySchema.parse(input);
    const { id, version } = entry;
    return this.exclusive(id, async () => {
      const file = path.join(this.root, `.tmp-${randomUUID()}`);
      const stage = path.join(this.root, `.stage-${randomUUID()}`);
      try {
        const distribution = managedDistribution(entry, this.target);
        if (!distribution)
          throw new AcpInstallError('当前平台没有可校验的托管安装包。');
        await mkdir(this.root, { recursive: true, mode: 0o700 });
        if (!(await lstat(this.root)).isDirectory())
          throw new Error('Invalid managed root');
        const digest = await this.download(id, distribution.archive, file);
        this.progress(id, { phase: 'verifying' });
        if (digest !== distribution.sha256.toLowerCase())
          throw new AcpInstallError('安装包 SHA-256 校验失败。');
        this.progress(id, { phase: 'extracting' });
        await mkdir(stage, { mode: 0o700 });
        const dir = await realpath(stage);
        await extract(file, dir, distribution.format);
        const command = await executable(dir, distribution.cmd);
        if (process.platform !== 'win32') await chmod(command, 0o755);
        await this.serialize(async () => {
          const installed = await this.readInstalled();
          const agentDir = path.join(this.root, id);
          const next = path.join(agentDir, version);
          const backup = path.join(this.root, `.backup-${randomUUID()}`);
          await mkdir(agentDir, { recursive: true, mode: 0o700 });
          if (!(await lstat(agentDir)).isDirectory())
            throw new Error('Invalid managed agent directory');
          const backedUp = await moveAside(next, backup);
          let promoted = false;
          try {
            await rename(stage, next);
            promoted = true;
            const { cmd, args, env, target } = distribution;
            this.manifest.save({
              ...installed,
              [id]: {
                cmd,
                args,
                env,
                version,
                target,
                installedAt: new Date().toISOString(),
              },
            });
          } catch (error) {
            if (promoted) await clean(next);
            if (backedUp) await rename(backup, next);
            throw error;
          }
          if (backedUp) await clean(backup);
          const previous = installed[id];
          if (previous && previous.version !== version) {
            const previousDir = path.join(agentDir, previous.version);
            // The old spelling can resolve to the newly installed version on
            // a case-insensitive filesystem. Never clean that directory.
            const [previousReal, nextReal] = await Promise.all([
              realpath(previousDir).catch(() => undefined),
              realpath(next).catch(() => undefined),
            ]);
            if (previousReal && nextReal && previousReal !== nextReal)
              await clean(previousDir);
          }
        });
        this.progress(id, { phase: 'done' });
      } catch (error) {
        const safe =
          error instanceof AcpInstallError
            ? error
            : new AcpInstallError('无法下载安装或解压 ACP 助手。');
        this.progress(id, { phase: 'error', error: safe.message });
        throw safe;
      } finally {
        await Promise.all([clean(stage), clean(file)]);
      }
    });
  }

  async uninstall(input: string) {
    const id = registryAgentId.parse(input);
    return this.exclusive(id, () =>
      this.serialize(async () => {
        const installed = await this.readInstalled();
        if (!Object.hasOwn(installed, id)) return;
        if (!(await lstat(this.root)).isDirectory())
          throw new Error('Invalid managed root');
        const directory = path.join(this.root, id);
        const trash = path.join(this.root, `.removed-${randomUUID()}`);
        const moved = await moveAside(directory, trash);
        try {
          delete installed[id];
          this.manifest.save(installed);
        } catch (error) {
          if (moved) await rename(trash, directory);
          throw error;
        }
        if (moved) await clean(trash);
      }),
    );
  }
}
