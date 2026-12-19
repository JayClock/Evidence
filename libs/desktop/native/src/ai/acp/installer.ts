import path from 'node:path';
import {
  ManagedFiles,
  AcpInstallError,
  maxArchiveBytes,
  type Staging,
} from './localFiles.js';
import type { AcpInstallProgress } from '@evidence/desktop-contracts/aiConfig';
import { acpDownloadClient } from './downloadClient.js';
import {
  installedAgentsSchema,
  registryEntrySchema,
  registryAgentId,
  registryTarget,
  type InstalledAgents,
  type RegistryEntry,
} from './registrySchema.js';
import { createLocalConfig } from '../../config/index.js';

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

export class AcpInstallerService {
  private readonly files: ManagedFiles;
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
    this.files = new ManagedFiles(agentDir);
    this.manifest = createLocalConfig(
      path.join(this.files.root, 'installed.json'),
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

    return this.files.installedCommand(id, installed);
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

  private async download(agentId: string, archive: string, stage: Staging) {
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
    let receivedBytes = 0;
    let last = 0;
    const report = () =>
      this.progress(agentId, {
        phase: 'downloading',
        receivedBytes,
        totalBytes,
      });

    const digest = await stage.download(response.body, signal, (bytes) => {
      receivedBytes = bytes;
      if (Date.now() - last >= 100) {
        last = Date.now();
        report();
      }
    });
    report();
    return digest;
  }
  async install(input: RegistryEntry) {
    const entry = registryEntrySchema.parse(input);
    const { id, version } = entry;
    return this.exclusive(id, async () => {
      try {
        const distribution = managedDistribution(entry, this.target);
        if (!distribution)
          throw new AcpInstallError('当前平台没有可校验的托管安装包。');
        await this.files.stage(entry, async (stage) => {
          const digest = await this.download(id, distribution.archive, stage);
          this.progress(id, { phase: 'verifying' });
          if (digest !== distribution.sha256.toLowerCase())
            throw new AcpInstallError('安装包 SHA-256 校验失败。');
          this.progress(id, { phase: 'extracting' });

          await stage.extract(distribution.format, distribution.cmd);
          await this.serialize(async () => {
            const installed = await this.readInstalled();
            await stage.promote(installed[id], () => {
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
            });
          });
        });
        this.progress(id, { phase: 'done' });
      } catch (error) {
        const safe =
          error instanceof AcpInstallError
            ? error
            : new AcpInstallError('无法下载安装或解压 ACP 助手。');
        this.progress(id, { phase: 'error', error: safe.message });
        throw safe;
      }
    });
  }

  async uninstall(input: string) {
    const id = registryAgentId.parse(input);
    return this.exclusive(id, () =>
      this.serialize(async () => {
        const installed = await this.readInstalled();
        if (!Object.hasOwn(installed, id)) return;
        await this.files.remove(id, () => {
          delete installed[id];
          this.manifest.save(installed);
        });
      }),
    );
  }
}
