import { createHash, randomUUID } from 'node:crypto';
import { constants, createWriteStream } from 'node:fs';
import {
  access,
  stat,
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
import {
  safeArchivePath,
  registryAgentId,
  registryEntrySchema,
  type RegistryEntry,
  type InstalledAgents,
} from './registrySchema.js';
export const ensureAgentDirectory = (agentDir: string) =>
  mkdir(agentDir, { recursive: true, mode: 0o700 });
export const readyFile = (file: string, executable = false) =>
  access(file, executable ? constants.X_OK : constants.R_OK)
    .then(() => stat(file))
    .then(
      (info) => info.isFile(),
      () => false,
    );
export const maxArchiveBytes = 512 * 1024 * 1024;
const maxExtractedBytes = 2 * 1024 * 1024 * 1024;
export class AcpInstallError extends Error {}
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

export type Staging = {
  download(
    body: NonNullable<Response['body']>,
    signal: AbortSignal,
    report: (bytes: number) => void,
  ): Promise<string>;
  extract(format: 'zip' | 'tar', cmd: string): Promise<void>;
  promote(
    previous: InstalledAgents[string] | undefined,
    commit: () => void,
  ): Promise<void>;
};
export class ManagedFiles {
  readonly root: string;
  constructor(agentDir: string) {
    this.root = path.resolve(agentDir, 'acp-agents');
  }
  async installedCommand(id: string, installed: InstalledAgents[string]) {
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

  async stage(entry: RegistryEntry, run: (stage: Staging) => Promise<void>) {
    const { id, version } = registryEntrySchema.parse(entry);
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    if (!(await lstat(this.root)).isDirectory())
      throw new Error('Invalid managed root');
    const file = path.join(this.root, `.tmp-${randomUUID()}`);
    const stage = path.join(this.root, `.stage-${randomUUID()}`);
    try {
      await run({
        download: async (body, signal, report) => {
          const hash = createHash('sha256');
          let receivedBytes = 0;
          await pipeline(
            body,
            async function* (chunks) {
              for await (const chunk of chunks) {
                receivedBytes += chunk.byteLength;
                if (receivedBytes > maxArchiveBytes)
                  throw new AcpInstallError('安装包超过 512 MB 限制。');
                hash.update(chunk);
                report(receivedBytes);
                yield chunk;
              }
            },
            createWriteStream(file, { mode: 0o600, flags: 'wx' }),
            { signal },
          );
          return hash.digest('hex');
        },
        extract: async (format, cmd) => {
          await mkdir(stage, { mode: 0o700 });
          const dir = await realpath(stage);
          await extract(file, dir, format);
          const command = await executable(dir, cmd);
          if (process.platform !== 'win32') await chmod(command, 0o755);
        },
        promote: async (previous, commit) => {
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
            commit();
          } catch (error) {
            if (promoted) await clean(next);
            if (backedUp) await rename(backup, next);
            throw error;
          }
          if (backedUp) await clean(backup);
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
        },
      });
    } finally {
      await Promise.all([clean(stage), clean(file)]);
    }
  }
  async remove(id: string, commit: () => void) {
    registryAgentId.parse(id);
    if (!(await lstat(this.root)).isDirectory())
      throw new Error('Invalid managed root');
    const directory = path.join(this.root, id);
    const trash = path.join(this.root, `.removed-${randomUUID()}`);
    const moved = await moveAside(directory, trash);
    try {
      commit();
    } catch (error) {
      if (moved) await rename(trash, directory);
      throw error;
    }
    if (moved) await clean(trash);
  }
}
