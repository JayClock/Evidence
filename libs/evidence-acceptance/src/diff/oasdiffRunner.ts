import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { canonicalJson, type DeliveryFile } from '@evidence/api';

const execute = promisify(execFile);
export const OASDIFF_VERSION = '1.38.0';

const platform = `${process.platform}-${process.arch}`;
const filename = process.platform === 'win32' ? 'oasdiff.exe' : 'oasdiff';
const platformPackage = `@jayclock/evidence-cli-oasdiff-${platform}`;
const overrideHint = `Set EVIDENCE_OASDIFF_BIN to an executable oasdiff ${OASDIFF_VERSION}.`;

function packagedBinary(): string | undefined {
  if (!import.meta.url.startsWith('file:')) return;
  try {
    const manifest = createRequire(import.meta.url).resolve(
      `${platformPackage}/package.json`,
    );
    const binary = path.join(path.dirname(manifest), 'bin', filename);
    if (existsSync(binary)) return binary;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'MODULE_NOT_FOUND')
      throw error;
  }
  return undefined;
}

function defaultBinary(): { binary: string; hint: string } {
  const bundled = packagedBinary();
  if (bundled) return { binary: bundled, hint: overrideHint };
  const supported =
    ['darwin', 'linux', 'win32'].includes(process.platform) &&
    ['arm64', 'x64'].includes(process.arch);
  const hint = `${supported ? `Optional npm package ${platformPackage} is missing; reinstall the CLI without --omit=optional / --no-optional, or run pnpm api:setup in a source checkout.` : `No npm platform package is provided for ${platform}.`} ${overrideHint}`;
  // Resolve the tool's cache, not the caller's model directory.
  let directory = import.meta.url.startsWith('file:')
    ? path.dirname(fileURLToPath(import.meta.url))
    : process.cwd(); // DOM test/bundler URLs are not filesystem locations.
  for (;;) {
    const binary = path.join(
      directory,
      'node_modules/.cache/evidence/oasdiff',
      OASDIFF_VERSION,
      platform,
      filename,
    );
    if (existsSync(binary)) return { binary, hint };
    const parent = path.dirname(directory);
    if (parent === directory) return { binary: 'oasdiff', hint };
    directory = parent;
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
  private readonly binary: string;
  private readonly hint: string;
  private readonly timeout: number;

  constructor(options: OasdiffOptions = {}) {
    const override =
      options.binary ?? (process.env['EVIDENCE_OASDIFF_BIN'] || undefined);
    const { binary, hint } =
      override === undefined
        ? defaultBinary()
        : { binary: override, hint: overrideHint };
    this.binary = binary;
    this.hint = hint;
    this.timeout = options.timeoutMs ?? 30_000;
  }

  private async run(args: string[], cwd: string): Promise<string> {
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
        `oasdiff failed: ${failure.message}. ${failure.code === 'ENOENT' ? this.hint : overrideHint}`,
        failure.stdout ?? '',
        failure.stderr ?? '',
      );
    }
  }

  async compare(
    base: Record<string, unknown> | readonly DeliveryFile[],
    target: Record<string, unknown> | readonly DeliveryFile[],
  ): Promise<OasdiffComparison> {
    const directory = await mkdtemp(path.join(tmpdir(), 'evidence-oasdiff-'));
    try {
      await writeFile(path.join(directory, 'config.yaml'), '{}\n');
      const version = await this.run(['--version'], directory);
      if (version.trim() !== `oasdiff version ${OASDIFF_VERSION}`)
        throw new OasdiffError(
          `Expected oasdiff ${OASDIFF_VERSION}, received ${version.trim()}. ${this.hint}`,
        );
      async function stage(side: string, input: typeof base) {
        const files = Array.isArray(input)
          ? (input as readonly DeliveryFile[])
          : [{ path: 'openapi.json', content: canonicalJson(input) }];
        for (const file of files) {
          if (
            !/^(?:openapi\.json|(?:paths|components\/(?:schemas|examples))\/[a-z0-9_.-]+\.json)$/i.test(
              file.path,
            )
          )
            throw new OasdiffError('Unsafe OpenAPI unit path: ' + file.path);
          const dest = path.join(directory, side, file.path);
          await mkdir(path.dirname(dest), { recursive: true });
          await writeFile(dest, file.content);
        }
        return side + '/openapi.json';
      }
      const [before, after] = await Promise.all([
        stage('base', base),
        stage('target', target),
      ]);
      const args = [
        before,
        after,
        `--allow-external-refs=${Array.isArray(base) || Array.isArray(target)}`,
      ];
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
