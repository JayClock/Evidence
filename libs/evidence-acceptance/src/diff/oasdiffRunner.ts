import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { canonicalJson } from '@evidence/api';
import oasdiff from '@oasdiff/oasdiff/package.json' with { type: 'json' };

const execute = promisify(execFile);
export const OASDIFF_VERSION = oasdiff.version;
const overrideHint = `Set EVIDENCE_OASDIFF_BIN to an executable oasdiff ${OASDIFF_VERSION}.`;

function installedBinary(): string {
  // Run the native child directly so the timeout terminates the comparator, not a JS launcher.
  const { platform, arch } = process;
  const target = platform === 'darwin' ? 'darwin' : `${platform}-${arch}`;
  const filename = platform === 'win32' ? 'oasdiff.exe' : 'oasdiff';
  try {
    const manifest = createRequire(import.meta.url).resolve(
      '@oasdiff/oasdiff/package.json',
    );
    return createRequire(manifest).resolve(
      `@oasdiff/oasdiff-${target}/bin/${filename}`,
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'MODULE_NOT_FOUND')
      throw error;
    throw new OasdiffError(
      `Missing native oasdiff for ${platform}-${arch}. Reinstall with optional dependencies enabled (without --omit=optional). ${overrideHint}`,
    );
  }
}

/** Native oasdiff severity: INFO=1, WARN=2, ERR=3. */
export interface OasdiffChange {
  id: string;
  text: string;
  level: 1 | 2 | 3;
  operation?: string;
  operationId?: string;
  path?: string;
  [key: string]: unknown;
}

export interface OasdiffComparison {
  changes: readonly OasdiffChange[];
  hasBreakingChanges: boolean;
  /** Native Markdown changelog. */
  changelog: string;
  /** Native full diff, including documentation and extension edits. */
  details: Record<string, unknown>;
}

export interface OasdiffOptions {
  /** Executable path, never a shell command. */
  binary?: string;
  timeoutMs?: number;
}

export class OasdiffError extends Error {
  constructor(
    message: string,
    readonly stdout = '',
    readonly stderr = '',
  ) {
    super(message);
    this.name = 'OasdiffError';
  }
}

const changesOf = (output: string): OasdiffChange[] => {
  const value: unknown = JSON.parse(output);
  if (
    !Array.isArray(value) ||
    value.some(
      (item) =>
        typeof item !== 'object' ||
        item === null ||
        typeof item.id !== 'string' ||
        typeof item.text !== 'string' ||
        ![1, 2, 3].includes(item.level) ||
        ['operation', 'operationId', 'path'].some(
          (key) => item[key] !== undefined && typeof item[key] !== 'string',
        ),
    )
  )
    throw new OasdiffError('oasdiff returned an invalid changelog.', output);
  return value;
};

/** Runs local contracts in a private directory without a shell. */
export class OasdiffRunner {
  private binary: string | undefined;
  private readonly timeout: number;

  constructor(options: OasdiffOptions = {}) {
    this.binary =
      options.binary ?? (process.env['EVIDENCE_OASDIFF_BIN'] || undefined);
    this.timeout = options.timeoutMs ?? 30_000;
  }

  private async run(args: string[], cwd: string): Promise<string> {
    this.binary ??= installedBinary();
    try {
      const { stdout } = await execute(this.binary, args, {
        cwd,
        timeout: this.timeout,
        maxBuffer: 16 * 1024 * 1024,
        env: { ...process.env, OASDIFF_CONFIG: path.join(cwd, 'config.yaml') },
        windowsHide: true,
      });
      return stdout;
    } catch (error) {
      const failure = error as NodeJS.ErrnoException & {
        stdout?: string;
        stderr?: string;
      };
      throw new OasdiffError(
        `oasdiff failed: ${failure.message}. ${overrideHint}`,
        failure.stdout ?? '',
        failure.stderr ?? '',
      );
    }
  }

  async compare(
    base: Record<string, unknown>,
    target: Record<string, unknown>,
  ): Promise<OasdiffComparison> {
    const directory = await mkdtemp(path.join(tmpdir(), 'evidence-oasdiff-'));
    try {
      await writeFile(path.join(directory, 'config.yaml'), '{}\n');
      const version = await this.run(['--version'], directory);
      if (version.trim() !== `oasdiff version ${OASDIFF_VERSION}`)
        throw new OasdiffError(
          `Expected oasdiff ${OASDIFF_VERSION}, received ${version.trim()}. ${overrideHint}`,
        );
      const before = 'base.json';
      const after = 'target.json';
      await writeFile(path.join(directory, before), canonicalJson(base));
      await writeFile(path.join(directory, after), canonicalJson(target));
      const args = [before, after, '--allow-external-refs=false'];
      // Sequential execution guarantees cleanup only after each process exits.
      const changes = changesOf(
        await this.run(['changelog', ...args, '--format', 'json'], directory),
      );
      const changelog = await this.run(
        ['changelog', ...args, '--format', 'markdown'],
        directory,
      );
      const output = await this.run(
        ['diff', ...args, '--format', 'json'],
        directory,
      );
      const details: unknown = JSON.parse(output.trim() || '{}');
      if (
        typeof details !== 'object' ||
        details === null ||
        Array.isArray(details)
      )
        throw new OasdiffError('oasdiff returned an invalid diff.', output);
      return {
        changes,
        hasBreakingChanges: changes.some((change) => change.level >= 2),
        changelog,
        details: details as Record<string, unknown>,
      };
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }
}
